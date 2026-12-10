/**
 * Project task and dependency model validation.
 */

export const DEPENDENCY_TYPES = new Set(["FS", "SS", "FF", "SF"]);

export class ProjectValidationError extends Error {
  constructor(message, details = {}) {
    super(message);
    this.name = "ProjectValidationError";
    this.details = details;
  }
}

export function isValidIsoDate(isoDate) {
  if (typeof isoDate !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) {
    return false;
  }
  const [y, m, d] = isoDate.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

export function normalizeCalendarConfig(rawCalendar) {
  if (rawCalendar === undefined || rawCalendar === null) {
    return { skipWeekends: false, holidays: [] };
  }
  if (typeof rawCalendar !== "object" || Array.isArray(rawCalendar)) {
    throw new ProjectValidationError("Project calendar must be an object.");
  }

  const skipWeekends =
    rawCalendar.skipWeekends === undefined ? false : rawCalendar.skipWeekends;
  if (typeof skipWeekends !== "boolean") {
    throw new ProjectValidationError("calendar.skipWeekends must be a boolean.");
  }

  const rawHolidays = rawCalendar.holidays === undefined ? [] : rawCalendar.holidays;
  if (!Array.isArray(rawHolidays)) {
    throw new ProjectValidationError("calendar.holidays must be an array of YYYY-MM-DD dates.");
  }

  const holidaySet = new Set();
  for (const h of rawHolidays) {
    if (!isValidIsoDate(h)) {
      throw new ProjectValidationError(`Invalid holiday date '${h}'; expected YYYY-MM-DD.`, {
        holiday: h,
      });
    }
    holidaySet.add(h);
  }

  return {
    skipWeekends,
    holidays: [...holidaySet].sort(),
  };
}

export function normalizeResourcesConfig(rawResources, rawCapacities) {
  const merged = {};
  for (const source of [rawResources, rawCapacities]) {
    if (source === undefined || source === null) continue;
    if (typeof source !== "object" || Array.isArray(source)) {
      throw new ProjectValidationError("Project resources capacity metadata must be an object.");
    }
    for (const [key, val] of Object.entries(source)) {
      const resourceName = String(key).trim();
      if (!resourceName) {
        throw new ProjectValidationError("Resource name in capacity map must be non-empty.");
      }
      const rawCap =
        val !== null && typeof val === "object" && !Array.isArray(val) ? val.capacity : val;
      if (typeof rawCap === "boolean" || rawCap === "" || rawCap === null || rawCap === undefined) {
        throw new ProjectValidationError(
          `Resource '${resourceName}' capacity must be a non-negative finite number; got ${rawCap}.`,
          { resource: resourceName }
        );
      }
      const capacity = Number(rawCap);
      if (!Number.isFinite(capacity) || capacity < 0) {
        throw new ProjectValidationError(
          `Resource '${resourceName}' capacity must be a non-negative finite number; got ${rawCap}.`,
          { resource: resourceName }
        );
      }
      merged[resourceName] = capacity;
    }
  }
  return merged;
}

export function validateProject(project) {
  if (!project || typeof project !== "object") {
    throw new ProjectValidationError("Project must be a JSON object.");
  }

  const startDate = project.startDate === undefined ? "2026-01-05" : project.startDate;
  if (!isValidIsoDate(startDate)) {
    throw new ProjectValidationError(`Invalid startDate '${startDate}'; expected YYYY-MM-DD.`);
  }

  const calendar = normalizeCalendarConfig(project.calendar);
  const resources = normalizeResourcesConfig(project.resources, project.resourceCapacities);

  if (!Array.isArray(project.tasks) || project.tasks.length === 0) {
    throw new ProjectValidationError("Project must include a non-empty tasks array.");
  }

  const seenIds = new Set();
  const normalizedTasks = project.tasks.map((raw, idx) => {
    if (!raw || typeof raw !== "object") {
      throw new ProjectValidationError(`Task at index ${idx} must be an object.`);
    }
    const id = String(raw.id || "").trim();
    if (!id) {
      throw new ProjectValidationError(`Task at index ${idx} is missing a non-empty id.`);
    }
    if (seenIds.has(id)) {
      throw new ProjectValidationError(`Duplicate task id '${id}'.`, { taskId: id });
    }
    seenIds.add(id);

    const name = String(raw.name || id).trim();
    const duration = Number(raw.duration);
    if (!Number.isInteger(duration) || duration < 0) {
      throw new ProjectValidationError(
        `Task '${id}' duration must be a non-negative integer; got ${raw.duration}.`,
        { taskId: id }
      );
    }

    const deps = Array.isArray(raw.dependencies) ? raw.dependencies : [];
    const normalizedDeps = deps.map((dep, depIdx) => {
      if (!dep || typeof dep !== "object") {
        throw new ProjectValidationError(
          `Dependency ${depIdx} on task '${id}' must be an object.`,
          { taskId: id }
        );
      }
      const predecessorId = String(dep.predecessorId || "").trim();
      const type = String(dep.type || "FS").toUpperCase();
      const lag = dep.lag === undefined ? 0 : Number(dep.lag);

      if (!predecessorId) {
        throw new ProjectValidationError(
          `Dependency ${depIdx} on task '${id}' is missing predecessorId.`,
          { taskId: id }
        );
      }
      if (!DEPENDENCY_TYPES.has(type)) {
        throw new ProjectValidationError(
          `Unsupported dependency type '${type}' on task '${id}'.`,
          { taskId: id, type }
        );
      }
      if (!Number.isInteger(lag)) {
        throw new ProjectValidationError(
          `Dependency lag on task '${id}' must be an integer; got ${dep.lag}.`,
          { taskId: id }
        );
      }
      return { predecessorId, type, lag };
    });

    const assignee = String(raw.assignee || "Unassigned").trim() || "Unassigned";
    const rawResource =
      raw.resource !== undefined && raw.resource !== null ? String(raw.resource).trim() : "";
    const resource = rawResource || assignee;

    let units = 1;
    if (raw.units !== undefined && raw.units !== null) {
      if (typeof raw.units === "boolean" || raw.units === "") {
        throw new ProjectValidationError(
          `Task '${id}' units must be a non-negative finite number; got ${raw.units}.`,
          { taskId: id }
        );
      }
      units = Number(raw.units);
      if (!Number.isFinite(units) || units < 0) {
        throw new ProjectValidationError(
          `Task '${id}' units must be a non-negative finite number; got ${raw.units}.`,
          { taskId: id }
        );
      }
    }

    let minStart;
    if (raw.minStart !== undefined && raw.minStart !== null) {
      if (typeof raw.minStart === "boolean" || raw.minStart === "") {
        throw new ProjectValidationError(
          `Task '${id}' minStart must be a non-negative integer; got ${raw.minStart}.`,
          { taskId: id }
        );
      }
      const parsedMinStart = Number(raw.minStart);
      if (!Number.isInteger(parsedMinStart) || parsedMinStart < 0) {
        throw new ProjectValidationError(
          `Task '${id}' minStart must be a non-negative integer; got ${raw.minStart}.`,
          { taskId: id }
        );
      }
      if (parsedMinStart > 0) {
        minStart = parsedMinStart;
      }
    }

    const normalizedTask = {
      id,
      name,
      duration,
      assignee,
      resource,
      units,
      category: String(raw.category || "General"),
      status: String(raw.status || "planned"),
      dependencies: normalizedDeps,
    };
    if (minStart !== undefined) {
      normalizedTask.minStart = minStart;
    }
    return normalizedTask;
  });

  for (const task of normalizedTasks) {
    for (const dep of task.dependencies) {
      if (!seenIds.has(dep.predecessorId)) {
        throw new ProjectValidationError(
          `Task '${task.id}' depends on unknown predecessor '${dep.predecessorId}'.`,
          { taskId: task.id, predecessorId: dep.predecessorId }
        );
      }
    }
  }

  return {
    name: String(project.name || "Untitled Project"),
    startDate,
    calendar,
    resources,
    tasks: normalizedTasks,
  };
}

export function serializeProject(project) {
  const normalized = validateProject(project);
  return JSON.stringify(normalized, null, 2);
}

export function parseProjectJson(jsonText) {
  if (typeof jsonText !== "string") {
    throw new ProjectValidationError("Project JSON input must be a string.");
  }
  let parsed;
  try {
    parsed = JSON.parse(jsonText);
  } catch (err) {
    throw new ProjectValidationError(`Invalid JSON: ${err.message}`);
  }
  return validateProject(parsed);
}
