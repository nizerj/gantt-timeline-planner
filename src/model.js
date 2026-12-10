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

export function validateProject(project) {
  if (!project || typeof project !== "object") {
    throw new ProjectValidationError("Project must be a JSON object.");
  }

  const startDate = typeof project.startDate === "string" ? project.startDate : "2026-01-05";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(startDate)) {
    throw new ProjectValidationError(`Invalid startDate '${startDate}'; expected YYYY-MM-DD.`);
  }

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

    return {
      id,
      name,
      duration,
      assignee: String(raw.assignee || "Unassigned"),
      category: String(raw.category || "General"),
      status: String(raw.status || "planned"),
      dependencies: normalizedDeps,
    };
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
    tasks: normalizedTasks,
  };
}
