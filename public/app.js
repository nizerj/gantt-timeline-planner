const HEADER_HEIGHT = 52;
const ROW_HEIGHT = 44;
const BOTTOM_PAD = 28;
const LEFT_PAD = 20;
const RIGHT_PAD = 150;
const MS_PER_DAY = 86_400_000;

const ZOOM_PRESETS = {
  day: 40,
  week: 16,
  month: 6,
};

const CATEGORY_COLORS = {
  Backend: "#0284c7",
  Frontend: "#7c3aed",
  QA: "#d97706",
  Docs: "#0d9488",
  Milestone: "#be123c",
  Admin: "#475569",
  Site: "#ea580c",
  Structure: "#2563eb",
  MEP: "#059669",
  Finish: "#9333ea",
  Electrical: "#0284c7",
  Mechanical: "#059669",
  Firmware: "#7c3aed",
  Manufacturing: "#ea580c",
  Compliance: "#b45309",
  General: "#0f766e",
};

const RESOURCE_CHART_HEIGHT = 116;
const RESOURCE_PALETTE = [
  "#0284c7",
  "#0f766e",
  "#7c3aed",
  "#d97706",
  "#2563eb",
  "#059669",
  "#9333ea",
  "#0891b2",
];

const KANBAN_STATUS_LABELS = {
  planned: "To Do",
  in_progress: "In Progress",
  done: "Done",
};

const MONTH_SHORT = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const MONTH_LONG = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];
const WEEKDAY_INITIAL = ["S", "M", "T", "W", "T", "F", "S"];
const WEEKDAY_SHORT = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

// DOM references
const fixtureSelect = document.getElementById("fixture-select");
const projectNamePill = document.getElementById("project-name-pill");
const summaryBadge = document.getElementById("summary-badge");
const criticalBadge = document.getElementById("critical-badge");
const resourceBadge = document.getElementById("resource-badge");
const zoomRange = document.getElementById("zoom-range");
const zoomButtons = Array.from(document.querySelectorAll(".zoom-btn"));
const startDateInput = document.getElementById("start-date-input");
const skipWeekendsToggle = document.getElementById("skip-weekends-toggle");
const holidayCountEl = document.getElementById("holiday-count");
const openCalendarBtn = document.getElementById("open-calendar-btn");
const openAddTaskBtn = document.getElementById("open-add-task-btn");
const openAddDepBtn = document.getElementById("open-add-dep-btn");
const resetFixtureBtn = document.getElementById("reset-fixture-btn");

const drawer = document.getElementById("studio-drawer");
const closeDrawerBtn = document.getElementById("close-drawer-btn");
const drawerTabs = Array.from(document.querySelectorAll(".drawer-tab"));
const drawerError = document.getElementById("drawer-error");
const drawerPanels = {
  "add-task": document.getElementById("panel-add-task"),
  "add-dep": document.getElementById("panel-add-dep"),
  calendar: document.getElementById("panel-calendar"),
  inspector: document.getElementById("panel-inspector"),
};

const addTaskForm = document.getElementById("add-task-form");
const newTaskIdInput = document.getElementById("new-task-id");
const newTaskNameInput = document.getElementById("new-task-name");
const newTaskResourceInput = document.getElementById("new-task-resource");
const newTaskDurationInput = document.getElementById("new-task-duration");
const newTaskUnitsInput = document.getElementById("new-task-units");
const newTaskCategorySelect = document.getElementById("new-task-category");
const newTaskPredSelect = document.getElementById("new-task-pred");
const newTaskDepTypeSelect = document.getElementById("new-task-dep-type");
const newTaskDepLagInput = document.getElementById("new-task-dep-lag");

const addDepForm = document.getElementById("add-dep-form");
const depPredSelect = document.getElementById("dep-pred-select");
const depTypeSelect = document.getElementById("dep-type-select");
const depLagInput = document.getElementById("dep-lag-input");
const depSuccSelect = document.getElementById("dep-succ-select");

const addHolidayForm = document.getElementById("add-holiday-form");
const holidayDateInput = document.getElementById("holiday-date-input");
const holidayChips = document.getElementById("holiday-chips");
const inspectorContent = document.getElementById("inspector-content");

const errorBanner = document.getElementById("error-banner");
const workspace = document.getElementById("workspace");
const tablePane = document.getElementById("table-pane");
const paneResizer = document.getElementById("pane-resizer");
const taskBody = document.querySelector("#task-table tbody");
const canvasPane = document.getElementById("canvas-pane");
const canvasHeaderWrap = document.getElementById("canvas-header-wrap");
const canvasScroll = document.getElementById("canvas-scroll");
const headerCanvas = document.getElementById("gantt-header-canvas");
const bodyCanvas = document.getElementById("gantt-canvas");
const tooltip = document.getElementById("tooltip");
const dragHud = document.getElementById("drag-hud");

const viewTabButtons = Array.from(document.querySelectorAll(".view-tab"));
const zoomControlGroup = document.getElementById("zoom-control-group");
const importJsonBtn = document.getElementById("import-json-btn");
const importJsonInput = document.getElementById("import-json-input");
const exportJsonBtn = document.getElementById("export-json-btn");
const clearHolidaysBtn = document.getElementById("clear-holidays-btn");
const calendarSpanNote = document.getElementById("calendar-span-note");

const resourcePanel = document.getElementById("resource-panel");
const resourceSummaryText = document.getElementById("resource-summary-text");
const resourceFilterSelect = document.getElementById("resource-filter-select");
const resourceLegend = document.getElementById("resource-legend");
const toggleResourcePanelBtn = document.getElementById("toggle-resource-panel-btn");
const resourceCanvasScroll = document.getElementById("resource-canvas-scroll");
const resourceCanvas = document.getElementById("resource-canvas");

const kanbanView = document.getElementById("kanban-view");
const kanbanResourceFilter = document.getElementById("kanban-resource-filter");
const kanbanCriticalOnly = document.getElementById("kanban-critical-only");
const kanbanColumns = Array.from(document.querySelectorAll(".kanban-column"));

// Studio state
let currentFixtureName = null;
let currentRawProject = null;
let currentSchedule = null;
let selectedTaskId = null;
let hoveredTaskId = null;
let activeDrawerTab = "add-task";
let taskIdManuallyEdited = false;
let dayWidth = ZOOM_PRESETS.day;
let zoomPreset = "day";
let barHitboxes = [];
let dragState = null;
let syncingScroll = false;
let reflowedIds = new Set();
let activeView = "gantt";
let resourceFilter = "__all__";
let resourcePanelCollapsed = false;
let resourceBarHitboxes = [];
let kanbanResourceFilterVal = "__all__";
let draggedKanbanTaskId = null;
let syncingHorizScroll = false;

// Cached hatch patterns
let weekendHatchPattern = null;
let holidayHatchPattern = null;

// ---------------------------------------------------------------------------
// Date & Calendar Utilities (UTC-safe, mirroring src/calendar.js)
// ---------------------------------------------------------------------------

function parseIsoDateUtc(isoDate) {
  const [y, m, d] = isoDate.split("-").map(Number);
  return Date.UTC(y, m - 1, d);
}

function addCalendarDays(isoDate, days) {
  const [y, m, d] = isoDate.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return dt.toISOString().slice(0, 10);
}

function diffCalendarDays(startIso, endIso) {
  return Math.round((parseIsoDateUtc(endIso) - parseIsoDateUtc(startIso)) / MS_PER_DAY);
}

function isWeekend(isoDate) {
  const dayOfWeek = new Date(parseIsoDateUtc(isoDate)).getUTCDay();
  return dayOfWeek === 0 || dayOfWeek === 6;
}

function formatShortDate(isoDate) {
  if (!isoDate) return "";
  const [, m, d] = isoDate.split("-").map(Number);
  return `${MONTH_SHORT[m - 1]} ${d}`;
}

function formatDateRange(startIso, endIso, duration) {
  if (duration === 0 || startIso === endIso) {
    return formatShortDate(startIso);
  }
  const inclusiveEnd = addCalendarDays(endIso, -1);
  if (inclusiveEnd <= startIso) {
    return formatShortDate(startIso);
  }
  return `${formatShortDate(startIso)} – ${formatShortDate(inclusiveEnd)}`;
}

function createWorkingCalendarClient({ startDate, skipWeekends = false, holidays = [] }) {
  const holidaySet = new Set(holidays);
  const workdayDates = [];

  function isWorkingDay(isoDate) {
    if (skipWeekends && isWeekend(isoDate)) return false;
    if (holidaySet.has(isoDate)) return false;
    return true;
  }

  function findNextWorkingDay(fromIso) {
    let cursor = fromIso;
    const maxSearch = 3660 + holidaySet.size;
    for (let step = 0; step <= maxSearch; step++) {
      if (isWorkingDay(cursor)) return cursor;
      cursor = addCalendarDays(cursor, 1);
    }
    return cursor;
  }

  function workdayToDate(workdayIndex) {
    if (workdayDates.length === 0) {
      workdayDates.push(findNextWorkingDay(startDate));
    }
    while (workdayDates.length <= workdayIndex) {
      const prev = workdayDates[workdayDates.length - 1];
      workdayDates.push(findNextWorkingDay(addCalendarDays(prev, 1)));
    }
    return workdayDates[workdayIndex];
  }

  function dateToNearestWorkday(targetIso) {
    const first = workdayToDate(0);
    if (targetIso <= first) return 0;
    const approx = Math.max(0, diffCalendarDays(first, targetIso));
    // Ensure workdayDates covers at least up to targetIso
    let idx = 0;
    while (workdayToDate(idx) < targetIso && idx <= approx + 500) {
      idx += 1;
    }
    if (idx === 0) return 0;
    const currDate = workdayToDate(idx);
    const prevDate = workdayToDate(idx - 1);
    const dCurr = Math.abs(diffCalendarDays(targetIso, currDate));
    const dPrev = Math.abs(diffCalendarDays(prevDate, targetIso));
    return dPrev <= dCurr ? idx - 1 : idx;
  }

  function formatInterval(startOffset, duration) {
    const start = workdayToDate(startOffset);
    if (duration === 0) {
      return { startDate: start, endDate: start };
    }
    const lastWorked = workdayToDate(startOffset + duration - 1);
    return { startDate: start, endDate: addCalendarDays(lastWorked, 1) };
  }

  function computeCalendarSpan(projectDuration, scheduledTasks = []) {
    const effectiveStartDate = workdayToDate(0);
    let endDate = effectiveStartDate;
    if (projectDuration > 0) {
      endDate = addCalendarDays(workdayToDate(projectDuration - 1), 1);
    }
    for (const task of scheduledTasks) {
      if (task.endDate && task.endDate > endDate) {
        endDate = task.endDate;
      }
    }
    const calendarDays = diffCalendarDays(effectiveStartDate, endDate);
    return {
      startDate,
      effectiveStartDate,
      endDate,
      calendarDays,
      workingDays: projectDuration,
      nonWorkingDays: Math.max(0, calendarDays - projectDuration),
    };
  }

  return {
    config: { skipWeekends, holidays: [...holidaySet].sort() },
    isWorkingDay,
    workdayToDate,
    dateToNearestWorkday,
    formatInterval,
    computeCalendarSpan,
  };
}

// ---------------------------------------------------------------------------
// Client-Side CPM Reflow Mirror (for 60fps drag preview)
// ---------------------------------------------------------------------------

function computeConstraintMinStart(predSchedule, succDuration, dep) {
  const { type, lag = 0 } = dep;
  switch (type) {
    case "FS":
      return predSchedule.earlyFinish + lag;
    case "SS":
      return predSchedule.earlyStart + lag;
    case "FF":
      return predSchedule.earlyFinish + lag - succDuration;
    case "SF":
      return predSchedule.earlyStart + lag - succDuration;
    default:
      return predSchedule.earlyFinish + lag;
  }
}

function computeConstraintMaxFinish(succSchedule, predDuration, dep) {
  const { type, lag = 0 } = dep;
  switch (type) {
    case "FS":
      return succSchedule.lateStart - lag;
    case "SS":
      return succSchedule.lateStart - lag + predDuration;
    case "FF":
      return succSchedule.lateFinish - lag;
    case "SF":
      return succSchedule.lateFinish - lag + predDuration;
    default:
      return succSchedule.lateStart - lag;
  }
}

function computeEdgeFreeFloat(predSchedule, succSchedule, dep) {
  const { type, lag = 0 } = dep;
  switch (type) {
    case "FS":
      return succSchedule.earlyStart - lag - predSchedule.earlyFinish;
    case "SS":
      return succSchedule.earlyStart - lag - predSchedule.earlyStart;
    case "FF":
      return succSchedule.earlyFinish - lag - predSchedule.earlyFinish;
    case "SF":
      return succSchedule.earlyFinish - lag - predSchedule.earlyStart;
    default:
      return succSchedule.earlyStart - lag - predSchedule.earlyFinish;
  }
}

function computeLocalResourceHistogram({ tasks, projectDuration, calendar, resources = {} }) {
  const EPS = 1e-9;
  const roundU = (v) => Math.round(v * 1e6) / 1e6;
  const capacities = {};
  for (const [k, v] of Object.entries(resources || {})) {
    capacities[k] = typeof v === "object" && v !== null ? Number(v.capacity) : Number(v);
  }
  for (const t of tasks) {
    const resName = t.resource || "Unassigned";
    if (!Object.prototype.hasOwnProperty.call(capacities, resName)) {
      capacities[resName] = resName === "Unassigned" ? null : 1;
    }
  }
  const days = [];
  const overallocations = [];
  const overallocatedSet = new Set();
  for (let day = 0; day < projectDuration; day++) {
    const date = calendar.workdayToDate(day);
    const accum = new Map();
    for (const t of tasks) {
      if (t.duration <= 0 || (t.units ?? 1) <= 0) continue;
      if (day >= t.earlyStart && day < t.earlyFinish) {
        const resName = t.resource || "Unassigned";
        if (!accum.has(resName)) accum.set(resName, { units: 0, taskIds: [] });
        const entry = accum.get(resName);
        entry.units += t.units ?? 1;
        entry.taskIds.push(t.id);
      }
    }
    const byResource = {};
    let totalUnits = 0;
    let hasDayOverallocation = false;
    for (const resName of [...accum.keys()].sort()) {
      const entry = accum.get(resName);
      const units = roundU(entry.units);
      const capacity = capacities[resName] ?? null;
      const overallocated = capacity !== null && units > capacity + EPS;
      const excess = overallocated ? roundU(units - capacity) : 0;
      totalUnits = roundU(totalUnits + units);
      if (overallocated) {
        hasDayOverallocation = true;
        overallocatedSet.add(resName);
        overallocations.push({ day, date, resource: resName, units, capacity, excess, taskIds: [...entry.taskIds] });
      }
      byResource[resName] = { units, capacity, overallocated, excess, taskIds: [...entry.taskIds] };
    }
    days.push({ day, date, byResource, totalUnits, hasOverallocation: hasDayOverallocation });
  }
  return {
    capacities,
    days,
    overallocations,
    hasOverallocations: overallocations.length > 0,
    overallocatedResources: [...overallocatedSet].sort(),
  };
}

function computeLocalSchedule(rawProject) {
  const tasks = rawProject.tasks || [];
  const inDegree = new Map();
  const adj = new Map();
  const taskById = new Map();
  const outgoing = new Map();

  for (const t of tasks) {
    taskById.set(t.id, t);
    inDegree.set(t.id, 0);
    adj.set(t.id, []);
    outgoing.set(t.id, []);
  }

  for (const t of tasks) {
    for (const dep of t.dependencies || []) {
      if (!taskById.has(dep.predecessorId)) continue;
      adj.get(dep.predecessorId).push(t.id);
      inDegree.set(t.id, inDegree.get(t.id) + 1);
      outgoing.get(dep.predecessorId).push({
        successorId: t.id,
        type: dep.type || "FS",
        lag: dep.lag ?? 0,
      });
    }
  }

  const queue = [];
  for (const t of tasks) {
    if (inDegree.get(t.id) === 0) queue.push(t.id);
  }
  const order = [];
  while (queue.length > 0) {
    const id = queue.shift();
    order.push(id);
    for (const succ of adj.get(id)) {
      const next = inDegree.get(succ) - 1;
      inDegree.set(succ, next);
      if (next === 0) queue.push(succ);
    }
  }

  const forward = new Map();
  for (const id of order) {
    const t = taskById.get(id);
    let earlyStart = t.minStart ?? 0;
    for (const dep of t.dependencies || []) {
      const pred = forward.get(dep.predecessorId);
      if (!pred) continue;
      const minStart = computeConstraintMinStart(pred, t.duration, dep);
      if (minStart > earlyStart) earlyStart = minStart;
    }
    forward.set(id, { earlyStart, earlyFinish: earlyStart + t.duration });
  }

  const projectDuration = tasks.reduce((max, t) => Math.max(max, forward.get(t.id).earlyFinish), 0);

  const backward = new Map();
  for (let i = order.length - 1; i >= 0; i--) {
    const id = order[i];
    const t = taskById.get(id);
    let lateFinish = projectDuration;
    for (const edge of outgoing.get(id)) {
      const succ = backward.get(edge.successorId);
      if (!succ) continue;
      const maxFinish = computeConstraintMaxFinish(succ, t.duration, edge);
      if (maxFinish < lateFinish) lateFinish = maxFinish;
    }
    backward.set(id, { lateStart: lateFinish - t.duration, lateFinish });
  }

  const startDate = rawProject.startDate || "2026-01-05";
  const calConfig = rawProject.calendar || { skipWeekends: false, holidays: [] };
  const calendar = createWorkingCalendarClient({
    startDate,
    skipWeekends: Boolean(calConfig.skipWeekends),
    holidays: Array.isArray(calConfig.holidays) ? calConfig.holidays : [],
  });

  const scheduledMap = new Map();
  for (const id of order) {
    const t = taskById.get(id);
    const fwd = forward.get(id);
    const bwd = backward.get(id);
    const totalFloat = bwd.lateStart - fwd.earlyStart;
    let freeFloat = projectDuration - fwd.earlyFinish;
    for (const edge of outgoing.get(id)) {
      const succFwd = forward.get(edge.successorId);
      const ef = computeEdgeFreeFloat(fwd, succFwd, edge);
      if (ef < freeFloat) freeFloat = ef;
    }
    const isCritical = totalFloat === 0;
    const earlyDates = calendar.formatInterval(fwd.earlyStart, t.duration);
    const lateDates = calendar.formatInterval(bwd.lateStart, t.duration);
    const assignee = t.assignee || "Unassigned";
    const resource = t.resource || assignee;

    scheduledMap.set(id, {
      ...t,
      assignee,
      resource,
      units: t.units ?? 1,
      category: t.category || "General",
      dependencies: t.dependencies || [],
      earlyStart: fwd.earlyStart,
      earlyFinish: fwd.earlyFinish,
      lateStart: bwd.lateStart,
      lateFinish: bwd.lateFinish,
      totalFloat,
      freeFloat,
      isCritical,
      startDate: earlyDates.startDate,
      endDate: earlyDates.endDate,
      lateStartDate: lateDates.startDate,
      lateFinishDate: lateDates.endDate,
    });
  }

  const tasksOut = tasks.map((t) => scheduledMap.get(t.id));
  const criticalPathIds = order.filter((id) => scheduledMap.get(id).isCritical);
  const calendarSpan = calendar.computeCalendarSpan(projectDuration, tasksOut);

  const resourceHistogram = computeLocalResourceHistogram({
    tasks: tasksOut,
    projectDuration,
    calendar,
    resources: rawProject.resources || {},
  });

  return {
    name: rawProject.name || "Untitled Project",
    startDate,
    endDate: calendarSpan.endDate,
    projectDuration,
    topologicalOrder: order,
    criticalPathIds,
    calendar: calendar.config,
    calendarSpan,
    resourceHistogram,
    tasks: tasksOut,
  };
}

function shiftTaskInProject(origRawProject, origSchedule, taskId, deltaWorkdays) {
  const nextRaw = structuredClone(origRawProject);
  const rawTask = nextRaw.tasks.find((t) => t.id === taskId);
  const origTask = origSchedule.tasks.find((t) => t.id === taskId);
  if (!rawTask || !origTask) return nextRaw;

  const targetStart = Math.max(0, origTask.earlyStart + deltaWorkdays);
  const deps = rawTask.dependencies || [];

  if (deps.length === 0) {
    if (targetStart > 0) {
      rawTask.minStart = targetStart;
    } else {
      delete rawTask.minStart;
    }
    return nextRaw;
  }

  const schedById = new Map(origSchedule.tasks.map((t) => [t.id, t]));
  const cMins = deps.map((dep) => {
    const pred = schedById.get(dep.predecessorId);
    return computeConstraintMinStart(pred, origTask.duration, dep);
  });
  const maxCMin = Math.max(...cMins);

  if (deltaWorkdays > 0) {
    if ((rawTask.minStart ?? 0) > maxCMin && targetStart > maxCMin) {
      rawTask.minStart = targetStart;
    } else {
      delete rawTask.minStart;
      deps.forEach((dep, idx) => {
        if (cMins[idx] === maxCMin) {
          dep.lag = (dep.lag ?? 0) + (targetStart - cMins[idx]);
        }
      });
    }
  } else if (deltaWorkdays < 0) {
    if (rawTask.minStart !== undefined) {
      if (targetStart > maxCMin) {
        rawTask.minStart = targetStart;
      } else {
        delete rawTask.minStart;
      }
    }
    deps.forEach((dep, idx) => {
      if (cMins[idx] > targetStart) {
        dep.lag = (dep.lag ?? 0) - (cMins[idx] - targetStart);
      }
    });
  }

  return nextRaw;
}

// ---------------------------------------------------------------------------
// UI Feedback & Drawer Helpers
// ---------------------------------------------------------------------------

function showError(msg) {
  if (!msg) {
    errorBanner.classList.add("hidden");
    errorBanner.textContent = "";
    return;
  }
  errorBanner.classList.remove("hidden");
  errorBanner.textContent = msg;
}

function showDrawerError(msg) {
  if (!msg) {
    drawerError.classList.add("hidden");
    drawerError.textContent = "";
    return;
  }
  drawerError.classList.remove("hidden");
  drawerError.textContent = msg;
}

function openDrawer(tabName) {
  activeDrawerTab = tabName;
  drawer.classList.remove("hidden");
  showDrawerError(null);
  for (const btn of drawerTabs) {
    btn.classList.toggle("active", btn.dataset.tab === tabName);
  }
  for (const [key, panel] of Object.entries(drawerPanels)) {
    panel.classList.toggle("hidden", key !== tabName);
  }
  if (tabName === "inspector") {
    renderInspector();
  }
  if (tabName === "calendar") {
    renderHolidayChips();
  }
  scheduleCanvasResizeAndDraw();
}

function closeDrawer() {
  drawer.classList.add("hidden");
  showDrawerError(null);
  scheduleCanvasResizeAndDraw();
}

function slugifyId(text) {
  return String(text || "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 28);
}

// ---------------------------------------------------------------------------
// Rendering: KPIs, Dropdowns, Holiday Chips, Task Grid, Inspector
// ---------------------------------------------------------------------------

function renderKpis(schedule) {
  projectNamePill.textContent = schedule.name;
  const critCount = schedule.criticalPathIds ? schedule.criticalPathIds.length : 0;
  const spanDays = schedule.calendarSpan?.calendarDays ?? schedule.projectDuration;
  summaryBadge.textContent =
    `${schedule.tasks.length} tasks • ${schedule.projectDuration} workdays (${spanDays} cal days) • ${schedule.startDate} → ${schedule.endDate}`;

  criticalBadge.textContent = `Critical Path: ${critCount} task${critCount === 1 ? "" : "s"}`;
  criticalBadge.classList.remove("hidden");

  const hist = schedule.resourceHistogram;
  if (hist && hist.hasOverallocations) {
    const names = (hist.overallocatedResources || []).join(", ");
    resourceBadge.textContent = `Conflict: ${names} (${hist.overallocations.length}d)`;
    resourceBadge.classList.remove("hidden");
  } else {
    resourceBadge.classList.add("hidden");
  }
}

function syncToolbarControls(schedule) {
  startDateInput.value = schedule.startDate || "";
  const cal = schedule.calendar || { skipWeekends: false, holidays: [] };
  skipWeekendsToggle.checked = Boolean(cal.skipWeekends);
  holidayCountEl.textContent = String((cal.holidays || []).length);
  if (!holidayDateInput.value) {
    holidayDateInput.value = schedule.startDate || "";
  }
}

function populateTaskSelects(schedule) {
  const tasks = schedule.tasks || [];
  const optionsHtml = tasks
    .map((t) => `<option value="${escapeHtml(t.id)}">${escapeHtml(t.id)} — ${escapeHtml(t.name)}</option>`)
    .join("");

  const prevNewPred = newTaskPredSelect.value;
  newTaskPredSelect.innerHTML = `<option value="">(None — root task)</option>${optionsHtml}`;
  if (tasks.some((t) => t.id === prevNewPred)) {
    newTaskPredSelect.value = prevNewPred;
  }

  const prevDepPred = depPredSelect.value;
  const prevDepSucc = depSuccSelect.value;
  depPredSelect.innerHTML = optionsHtml;
  depSuccSelect.innerHTML = optionsHtml;
  if (tasks.some((t) => t.id === prevDepPred)) {
    depPredSelect.value = prevDepPred;
  }
  if (tasks.some((t) => t.id === prevDepSucc)) {
    depSuccSelect.value = prevDepSucc;
  } else if (tasks.length >= 2) {
    depSuccSelect.value = tasks[1].id;
  }
}

function renderHolidayChips() {
  const holidays = currentSchedule?.calendar?.holidays || [];
  if (calendarSpanNote && currentSchedule?.calendarSpan) {
    const span = currentSchedule.calendarSpan;
    calendarSpanNote.textContent = `${span.workingDays} workdays • ${span.nonWorkingDays} non-working days`;
  }
  if (clearHolidaysBtn) {
    clearHolidaysBtn.disabled = holidays.length === 0;
  }
  if (holidays.length === 0) {
    holidayChips.innerHTML = `<span class="muted-note">No holidays configured.</span>`;
    return;
  }
  holidayChips.innerHTML = "";
  for (const h of holidays) {
    const chip = document.createElement("span");
    chip.className = "chip";
    chip.textContent = h;
    const btn = document.createElement("button");
    btn.type = "button";
    btn.title = `Remove holiday ${h}`;
    btn.textContent = "×";
    btn.addEventListener("click", () => removeHoliday(h));
    chip.appendChild(btn);
    holidayChips.appendChild(chip);
  }
}

function renderInspector() {
  if (!currentSchedule || !selectedTaskId) {
    inspectorContent.innerHTML = `<span class="muted-note">Click any task row or Gantt bar to inspect or remove its dependencies.</span>`;
    return;
  }
  const task = currentSchedule.tasks.find((t) => t.id === selectedTaskId);
  if (!task) {
    inspectorContent.innerHTML = `<span class="muted-note">Selected task not found.</span>`;
    return;
  }

  inspectorContent.innerHTML = "";

  const meta = document.createElement("div");
  meta.className = "inspector-meta";
  meta.innerHTML = `
    <strong>${escapeHtml(task.name)}</strong>
    <span class="id-pill">${escapeHtml(task.id)}</span>
    <span class="muted-note">Resource: ${escapeHtml(task.resource || task.assignee)} (${task.units}u)</span>
    <span class="muted-note">Early: D${task.earlyStart}–D${task.earlyFinish}</span>
    <span class="muted-note">Late: D${task.lateStart}–D${task.lateFinish}</span>
    <span class="float-pill ${task.totalFloat === 0 ? "float-zero" : "float-pos"}">Float: ${task.totalFloat}d</span>
  `;

  const depsWrap = document.createElement("div");
  depsWrap.className = "inspector-deps";
  const label = document.createElement("span");
  label.className = "muted-note";
  label.textContent = "Dependencies:";
  depsWrap.appendChild(label);

  if (task.dependencies.length === 0) {
    const none = document.createElement("span");
    none.className = "muted-note";
    none.textContent = "None (root)";
    depsWrap.appendChild(none);
  } else {
    task.dependencies.forEach((dep, idx) => {
      const chip = document.createElement("span");
      chip.className = "dep-chip";
      const lagText = dep.lag ? (dep.lag > 0 ? `+${dep.lag}` : String(dep.lag)) : "";
      chip.textContent = `${dep.predecessorId} (${dep.type}${lagText})`;
      const rmBtn = document.createElement("button");
      rmBtn.type = "button";
      rmBtn.title = "Remove dependency";
      rmBtn.textContent = "×";
      rmBtn.addEventListener("click", () => removeDependency(task.id, idx));
      chip.appendChild(rmBtn);
      depsWrap.appendChild(chip);
    });
  }

  const statusWrap = document.createElement("label");
  statusWrap.className = "inspector-meta";
  statusWrap.innerHTML = `<span class="muted-note">Status:</span>`;
  const statusSelect = document.createElement("select");
  statusSelect.className = "kanban-status-select";
  statusSelect.ariaLabel = `Status for ${task.name}`;
  for (const [val, text] of Object.entries(KANBAN_STATUS_LABELS)) {
    const opt = document.createElement("option");
    opt.value = val;
    opt.textContent = text;
    statusSelect.appendChild(opt);
  }
  statusSelect.value = normalizeKanbanStatus(task.status);
  statusSelect.addEventListener("change", () => updateTaskStatus(task.id, statusSelect.value));
  statusWrap.appendChild(statusSelect);

  const actions = document.createElement("div");
  actions.className = "field-actions";
  const linkBtn = document.createElement("button");
  linkBtn.type = "button";
  linkBtn.className = "btn btn-secondary";
  linkBtn.textContent = "+ Link Predecessor";
  linkBtn.addEventListener("click", () => {
    depSuccSelect.value = task.id;
    openDrawer("add-dep");
  });

  const delBtn = document.createElement("button");
  delBtn.type = "button";
  delBtn.className = "btn btn-danger";
  delBtn.textContent = "Delete Task";
  delBtn.disabled = currentSchedule.tasks.length <= 1;
  delBtn.addEventListener("click", () => deleteTask(task.id));

  actions.append(linkBtn, delBtn);
  inspectorContent.append(meta, statusWrap, depsWrap, actions);
}

function renderTaskTable(schedule) {
  const prevScrollTop = tablePane.scrollTop;
  const overallocatedSet = new Set(schedule.resourceHistogram?.overallocatedResources || []);
  taskBody.innerHTML = "";

  for (const task of schedule.tasks) {
    const tr = document.createElement("tr");
    tr.dataset.taskId = task.id;
    if (task.id === selectedTaskId) tr.classList.add("row-selected");
    if (task.id === hoveredTaskId) tr.classList.add("row-hovered");
    if (reflowedIds.has(task.id)) tr.classList.add("row-reflowed");

    // 1. ID
    const tdId = document.createElement("td");
    const idPill = document.createElement("span");
    idPill.className = "id-pill";
    idPill.textContent = task.id;
    tdId.appendChild(idPill);

    // 2. Name
    const tdName = document.createElement("td");
    const nameWrap = document.createElement("div");
    nameWrap.className = "task-name-cell";
    const dot = document.createElement("span");
    dot.className = "cat-dot";
    dot.style.background = task.isCritical
      ? "#dc2626"
      : CATEGORY_COLORS[task.category] || CATEGORY_COLORS.General;
    const nameSpan = document.createElement("span");
    nameSpan.className = "task-name-text";
    nameSpan.textContent = task.name;
    nameSpan.title = task.name;
    nameWrap.append(dot, nameSpan);
    tdName.appendChild(nameWrap);

    // 3. Resource
    const tdRes = document.createElement("td");
    const resName = task.resource || task.assignee || "Unassigned";
    const resSpan = document.createElement("span");
    const isOver = overallocatedSet.has(resName);
    resSpan.className = isOver ? "resource-pill overallocated" : "resource-pill";
    resSpan.textContent = isOver ? `⚠ ${resName}` : resName;
    if (isOver) {
      resSpan.title = `${resName} has resource overallocations`;
    }
    tdRes.appendChild(resSpan);

    // 4. Duration
    const tdDur = document.createElement("td");
    tdDur.className = "num";
    const durInput = document.createElement("input");
    durInput.type = "number";
    durInput.min = "0";
    durInput.step = "1";
    durInput.className = "dur-input";
    durInput.value = String(task.duration);
    durInput.ariaLabel = `Duration for ${task.name}`;
    durInput.addEventListener("click", (e) => e.stopPropagation());
    durInput.addEventListener("change", () => {
      if (durInput.value.trim() === "") {
        durInput.value = String(task.duration);
        return;
      }
      updateTaskDuration(task.id, Number(durInput.value));
    });
    tdDur.appendChild(durInput);

    // 5. Early Dates
    const tdEarly = document.createElement("td");
    tdEarly.innerHTML = `
      <div class="date-stack">
        <span class="date-main">${escapeHtml(formatDateRange(task.startDate, task.endDate, task.duration))}</span>
        <span class="date-sub">D${task.earlyStart} → D${task.earlyFinish}</span>
      </div>
    `;

    // 6. Late Dates
    const tdLate = document.createElement("td");
    tdLate.innerHTML = `
      <div class="date-stack">
        <span class="date-main">${escapeHtml(formatDateRange(task.lateStartDate, task.lateFinishDate, task.duration))}</span>
        <span class="date-sub">D${task.lateStart} → D${task.lateFinish}</span>
      </div>
    `;

    // 7. Total Float
    const tdFloat = document.createElement("td");
    tdFloat.className = "num";
    const floatPill = document.createElement("span");
    floatPill.className = `float-pill ${task.totalFloat === 0 ? "float-zero" : "float-pos"}`;
    floatPill.textContent = task.totalFloat > 0 ? `+${task.totalFloat}d` : "0d";
    tdFloat.appendChild(floatPill);

    // 8. Critical Badge
    const tdCrit = document.createElement("td");
    tdCrit.className = "center";
    const critPill = document.createElement("span");
    critPill.className = `crit-badge ${task.isCritical ? "is-crit" : "not-crit"}`;
    critPill.textContent = task.isCritical ? "CRIT" : "—";
    tdCrit.appendChild(critPill);

    tr.append(tdId, tdName, tdRes, tdDur, tdEarly, tdLate, tdFloat, tdCrit);

    tr.addEventListener("mouseenter", () => {
      if (dragState) return;
      if (hoveredTaskId !== task.id) {
        hoveredTaskId = task.id;
        syncRowHighlightClasses();
        if (currentSchedule) drawBodyCanvas(currentSchedule);
      }
    });
    tr.addEventListener("mouseleave", () => {
      if (dragState) return;
      if (hoveredTaskId === task.id) {
        hoveredTaskId = null;
        syncRowHighlightClasses();
        if (currentSchedule) drawBodyCanvas(currentSchedule);
      }
    });
    tr.addEventListener("click", () => {
      selectedTaskId = task.id;
      syncRowHighlightClasses();
      scrollCanvasToTask(task);
      if (currentSchedule) drawBodyCanvas(currentSchedule);
      if (!drawer.classList.contains("hidden") && activeDrawerTab === "inspector") {
        renderInspector();
      }
    });

    taskBody.appendChild(tr);
  }

  // Ensure matching bottom spacer row in tfoot
  let tfoot = document.querySelector("#task-table tfoot");
  if (!tfoot) {
    tfoot = document.createElement("tfoot");
    const spacerTr = document.createElement("tr");
    const spacerTd = document.createElement("td");
    spacerTd.colSpan = 8;
    spacerTr.appendChild(spacerTd);
    tfoot.appendChild(spacerTr);
    document.getElementById("task-table").appendChild(tfoot);
  }

  tablePane.scrollTop = prevScrollTop;
}

function syncRowHighlightClasses() {
  for (const tr of taskBody.children) {
    const id = tr.dataset.taskId;
    tr.classList.toggle("row-selected", id === selectedTaskId);
    tr.classList.toggle("row-hovered", id === hoveredTaskId);
    tr.classList.toggle("row-reflowed", reflowedIds.has(id));
  }
}

function scrollCanvasToTask(task) {
  if (!currentSchedule || !task) return;
  const originDate = currentSchedule.startDate;
  const calStart = diffCalendarDays(originDate, task.startDate);
  const xStart = LEFT_PAD + calStart * dayWidth;
  const viewLeft = canvasScroll.scrollLeft;
  const viewRight = viewLeft + canvasScroll.clientWidth;
  if (xStart < viewLeft + 24 || xStart > viewRight - 100) {
    canvasScroll.scrollTo({
      left: Math.max(0, xStart - 80),
      behavior: "smooth",
    });
  }
}

// ---------------------------------------------------------------------------
// High-DPI Canvas Rendering (Header + Body)
// ---------------------------------------------------------------------------

function getHatchPattern(ctx, color, bgAlphaColor) {
  const tile = document.createElement("canvas");
  tile.width = 8;
  tile.height = 8;
  const tctx = tile.getContext("2d");
  if (bgAlphaColor) {
    tctx.fillStyle = bgAlphaColor;
    tctx.fillRect(0, 0, 8, 8);
  }
  tctx.strokeStyle = color;
  tctx.lineWidth = 1;
  tctx.beginPath();
  tctx.moveTo(0, 8);
  tctx.lineTo(8, 0);
  tctx.moveTo(-2, 2);
  tctx.lineTo(2, -2);
  tctx.moveTo(6, 10);
  tctx.lineTo(10, 6);
  tctx.stroke();
  return ctx.createPattern(tile, "repeat");
}

function drawRoundedRectPath(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  if (typeof ctx.roundRect === "function") {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, radius);
    return;
  }
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function computeTimelineGeometry(schedule) {
  const originDate = schedule.startDate;
  const calSpanDays = Math.max(diffCalendarDays(originDate, schedule.endDate), schedule.projectDuration);
  const minSpan = calSpanDays + 6;
  const viewportWidth = Math.max(canvasScroll.clientWidth || 640, 320);
  const minDaysForViewport = Math.ceil((viewportWidth - LEFT_PAD - RIGHT_PAD) / dayWidth);
  const totalDays = Math.max(minSpan, minDaysForViewport, 14);
  const width = Math.max(viewportWidth, LEFT_PAD + totalDays * dayWidth + RIGHT_PAD);
  const viewportHeight = Math.max(canvasScroll.clientHeight || 360, 240);
  const contentHeight = schedule.tasks.length * ROW_HEIGHT + BOTTOM_PAD;
  const height = Math.max(viewportHeight, contentHeight);
  return { originDate, totalDays, width, height };
}

function drawHeaderCanvas(schedule, geom) {
  const dpr = window.devicePixelRatio || 1;
  const { originDate, totalDays, width } = geom;

  headerCanvas.width = Math.round(width * dpr);
  headerCanvas.height = Math.round(HEADER_HEIGHT * dpr);
  headerCanvas.style.width = `${width}px`;
  headerCanvas.style.height = `${HEADER_HEIGHT}px`;

  const ctx = headerCanvas.getContext("2d");
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, width, HEADER_HEIGHT);

  ctx.fillStyle = "#f8fafc";
  ctx.fillRect(0, 0, width, HEADER_HEIGHT);

  const holidaySet = new Set(schedule.calendar?.holidays || []);
  const skipWeekends = Boolean(schedule.calendar?.skipWeekends);

  // Horizontal divider between top tier (Month/Year) and bottom tier (Day/Week)
  ctx.strokeStyle = "#d8e0ea";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, 23);
  ctx.lineTo(width, 23);
  ctx.stroke();

  ctx.textBaseline = "middle";

  // Top tier: Month & Year groups (or Year in Month preset)
  let currentGroup = null;
  let groupStartX = LEFT_PAD;

  for (let c = 0; c <= totalDays; c++) {
    const x = LEFT_PAD + c * dayWidth;
    let groupKey = "";
    let groupLabel = "";
    if (c < totalDays) {
      const dateStr = addCalendarDays(originDate, c);
      const [y, m] = dateStr.split("-").map(Number);
      if (zoomPreset === "month" && dayWidth < 10) {
        groupKey = `${y}`;
        groupLabel = `${y}`;
      } else {
        groupKey = `${y}-${m}`;
        groupLabel = `${MONTH_LONG[m - 1]} ${y}`;
      }
    }

    if (groupKey !== currentGroup) {
      if (currentGroup !== null) {
        ctx.strokeStyle = "#cbd5e1";
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, 23);
        ctx.stroke();
      }
      if (c < totalDays) {
        ctx.fillStyle = "#334155";
        ctx.font = "600 11px -apple-system, BlinkMacSystemFont, sans-serif";
        ctx.fillText(groupLabel, x + 6, 12);
      }
      currentGroup = groupKey;
      groupStartX = x;
    }
  }
  void groupStartX;

  // Bottom tier: Day / Week / Month ticks
  for (let c = 0; c < totalDays; c++) {
    const dateStr = addCalendarDays(originDate, c);
    const x = LEFT_PAD + c * dayWidth;
    const dow = new Date(parseIsoDateUtc(dateStr)).getUTCDay();
    const [, m, d] = dateStr.split("-").map(Number);
    const isWknd = dow === 0 || dow === 6;
    const isHol = holidaySet.has(dateStr);

    // Header band background for holidays and weekends
    if (isHol) {
      ctx.fillStyle = "rgba(245, 158, 11, 0.22)";
      ctx.fillRect(x, 23, dayWidth, HEADER_HEIGHT - 23);
      ctx.fillStyle = "#d97706";
      ctx.fillRect(x, 23, dayWidth, 2.5);
    } else if (isWknd) {
      ctx.fillStyle = skipWeekends ? "rgba(148, 163, 184, 0.22)" : "rgba(148, 163, 184, 0.10)";
      ctx.fillRect(x, 23, dayWidth, HEADER_HEIGHT - 23);
    }

    if (dayWidth >= 24) {
      // Day zoom mode
      ctx.strokeStyle = "#e2e8f0";
      ctx.beginPath();
      ctx.moveTo(x, 23);
      ctx.lineTo(x, HEADER_HEIGHT);
      ctx.stroke();

      ctx.fillStyle = isHol ? "#b45309" : isWknd ? "#94a3b8" : "#334155";
      ctx.font = "600 10.5px -apple-system, BlinkMacSystemFont, sans-serif";
      const label = dayWidth >= 46 ? `${WEEKDAY_SHORT[dow]} ${d}` : `${WEEKDAY_INITIAL[dow]} ${d}`;
      ctx.fillText(label, x + 4, 38);
    } else if (dayWidth >= 11) {
      // Week zoom mode: show ticks on Mondays (dow === 1) or start
      if (dow === 1 || c === 0) {
        ctx.strokeStyle = "#cbd5e1";
        ctx.beginPath();
        ctx.moveTo(x, 23);
        ctx.lineTo(x, HEADER_HEIGHT);
        ctx.stroke();
        ctx.fillStyle = "#334155";
        ctx.font = "600 10.5px -apple-system, BlinkMacSystemFont, sans-serif";
        ctx.fillText(`${MONTH_SHORT[m - 1]} ${d}`, x + 4, 38);
      }
    } else {
      // Month zoom mode: show month start labels
      if (d === 1 || c === 0) {
        ctx.strokeStyle = "#cbd5e1";
        ctx.beginPath();
        ctx.moveTo(x, 23);
        ctx.lineTo(x, HEADER_HEIGHT);
        ctx.stroke();
        ctx.fillStyle = "#334155";
        ctx.font = "600 10.5px -apple-system, BlinkMacSystemFont, sans-serif";
        ctx.fillText(`${MONTH_SHORT[m - 1]}`, x + 4, 38);
      }
    }
  }
}

function drawDependencyArrow(ctx, predPos, succPos, dep, isCriticalEdge, isHighlighted) {
  const fromX = dep.type === "SS" || dep.type === "SF" ? predPos.xStart : predPos.xEnd;
  const toX = dep.type === "FF" || dep.type === "SF" ? succPos.xEnd : succPos.xStart;
  const fromY = predPos.yCenter;
  const toY = succPos.yCenter;
  const fromDir = dep.type === "SS" || dep.type === "SF" ? -1 : 1;
  const toDir = dep.type === "FF" || dep.type === "SF" ? 1 : -1;

  const strokeColor = isCriticalEdge ? "#dc2626" : isHighlighted ? "#0284c7" : "#64748b";
  ctx.save();
  ctx.strokeStyle = strokeColor;
  ctx.fillStyle = strokeColor;
  ctx.lineWidth = isCriticalEdge ? 2.0 : isHighlighted ? 1.9 : 1.35;

  const dx = toX - fromX;
  const dy = toY - fromY;
  let labelX = (fromX + toX) / 2;
  let labelY = (fromY + toY) / 2;

  ctx.beginPath();
  ctx.moveTo(fromX, fromY);

  if (fromDir === 1 && toDir === -1 && dx >= 14) {
    // Smooth forward S-curve (standard FS)
    const offset = Math.min(Math.max(dx * 0.48, 16), 48);
    ctx.bezierCurveTo(fromX + offset, fromY, toX - offset, toY, toX, toY);
  } else if (fromDir === toDir) {
    // Same-side C-curve (SS or FF)
    const outset = fromDir === -1 ? Math.min(fromX, toX) - 18 : Math.max(fromX, toX) + 18;
    ctx.bezierCurveTo(outset, fromY, outset, toY, toX, toY);
    labelX = outset + (fromDir === -1 ? -4 : 4);
  } else {
    // Backtracking or SF wrap-around curve routing cleanly between rows
    const stepOut = 14;
    const midY = fromY + (dy >= 0 ? Math.min(ROW_HEIGHT * 0.52, dy * 0.5) : Math.max(-ROW_HEIGHT * 0.52, dy * 0.5));
    const exitX = fromX + fromDir * stepOut;
    const enterX = toX + toDir * stepOut;
    ctx.bezierCurveTo(exitX, fromY, exitX, midY, (exitX + enterX) / 2, midY);
    ctx.bezierCurveTo(enterX, midY, enterX, toY, toX, toY);
    labelX = (exitX + enterX) / 2;
    labelY = midY;
  }
  ctx.stroke();

  // Directional arrowhead pointing into target anchor
  const arrowSize = 5.5;
  const dir = toDir === -1 ? 1 : -1; // entering from left => points right (+1); from right => points left (-1)
  ctx.beginPath();
  ctx.moveTo(toX, toY);
  ctx.lineTo(toX - dir * arrowSize, toY - arrowSize * 0.68);
  ctx.lineTo(toX - dir * arrowSize, toY + arrowSize * 0.68);
  ctx.closePath();
  ctx.fill();

  // Dependency type / lag badge on non-FS or non-zero lag or highlighted edges
  if (isHighlighted || dep.type !== "FS" || (dep.lag && dep.lag !== 0)) {
    const lagStr = dep.lag ? (dep.lag > 0 ? `+${dep.lag}` : String(dep.lag)) : "";
    const tag = `${dep.type}${lagStr}`;
    ctx.font = "600 9.5px ui-monospace, SFMono-Regular, Menlo, monospace";
    const tw = ctx.measureText(tag).width + 8;
    const th = 14;
    ctx.fillStyle = isCriticalEdge ? "#fef2f2" : "#ffffff";
    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = 1;
    drawRoundedRectPath(ctx, labelX - tw / 2, labelY - th / 2, tw, th, 4);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = strokeColor;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(tag, labelX, labelY + 0.5);
  }

  ctx.restore();
}

function drawBodyCanvas(schedule, geom = computeTimelineGeometry(schedule)) {
  const dpr = window.devicePixelRatio || 1;
  const { originDate, totalDays, width, height } = geom;

  bodyCanvas.width = Math.round(width * dpr);
  bodyCanvas.height = Math.round(height * dpr);
  bodyCanvas.style.width = `${width}px`;
  bodyCanvas.style.height = `${height}px`;

  const ctx = bodyCanvas.getContext("2d");
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, width, height);

  if (!weekendHatchPattern) {
    weekendHatchPattern = getHatchPattern(ctx, "rgba(100, 116, 139, 0.14)", "rgba(148, 163, 184, 0.12)");
  }
  if (!holidayHatchPattern) {
    holidayHatchPattern = getHatchPattern(ctx, "rgba(217, 119, 6, 0.24)", "rgba(245, 158, 11, 0.14)");
  }

  const holidaySet = new Set(schedule.calendar?.holidays || []);
  const skipWeekends = Boolean(schedule.calendar?.skipWeekends);

  // 1. Row backgrounds (zebra + selection/hover/reflow highlights)
  schedule.tasks.forEach((task, idx) => {
    const y = idx * ROW_HEIGHT;
    if (task.id === selectedTaskId) {
      ctx.fillStyle = "#eff6ff";
    } else if (reflowedIds.has(task.id)) {
      ctx.fillStyle = "#fffbeb";
    } else if (task.id === hoveredTaskId) {
      ctx.fillStyle = "#f1f5f9";
    } else {
      ctx.fillStyle = idx % 2 === 1 ? "#fafcfe" : "#ffffff";
    }
    ctx.fillRect(0, y, width, ROW_HEIGHT);
  });

  // 2. Weekend & Holiday shaded vertical bands + vertical gridlines
  for (let c = 0; c < totalDays; c++) {
    const dateStr = addCalendarDays(originDate, c);
    const x = LEFT_PAD + c * dayWidth;
    const dow = new Date(parseIsoDateUtc(dateStr)).getUTCDay();
    const [, , d] = dateStr.split("-").map(Number);
    const isWknd = dow === 0 || dow === 6;
    const isHol = holidaySet.has(dateStr);

    if (isHol) {
      ctx.fillStyle = holidayHatchPattern || "rgba(245, 158, 11, 0.16)";
      ctx.fillRect(x, 0, dayWidth, height);
    } else if (isWknd) {
      ctx.fillStyle = skipWeekends
        ? weekendHatchPattern || "rgba(148, 163, 184, 0.15)"
        : "rgba(148, 163, 184, 0.08)";
      ctx.fillRect(x, 0, dayWidth, height);
    }

    // Vertical gridlines matching zoom preset
    if (dayWidth >= 24) {
      ctx.strokeStyle = dow === 1 ? "#dbe3ed" : "#eef2f6";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, height);
      ctx.stroke();
    } else if (dayWidth >= 11) {
      if (dow === 1 || c === 0) {
        ctx.strokeStyle = "#e2e8f0";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, height);
        ctx.stroke();
      }
    } else if (d === 1 || c === 0) {
      ctx.strokeStyle = "#e2e8f0";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, height);
      ctx.stroke();
    }
  }

  // 3. Horizontal row lines
  ctx.strokeStyle = "#eef2f6";
  ctx.lineWidth = 1;
  for (let idx = 0; idx < schedule.tasks.length; idx++) {
    const yBottom = (idx + 1) * ROW_HEIGHT;
    ctx.beginPath();
    ctx.moveTo(0, yBottom);
    ctx.lineTo(width, yBottom);
    ctx.stroke();
  }

  // Project Start & End marker lines
  const startCal = diffCalendarDays(originDate, schedule.calendarSpan?.effectiveStartDate || originDate);
  const endCal = diffCalendarDays(originDate, schedule.endDate);
  const xProjStart = LEFT_PAD + startCal * dayWidth;
  const xProjEnd = LEFT_PAD + endCal * dayWidth;

  ctx.save();
  ctx.strokeStyle = "rgba(15, 118, 110, 0.45)";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(xProjStart, 0);
  ctx.lineTo(xProjStart, height);
  ctx.stroke();

  ctx.strokeStyle = "rgba(220, 38, 38, 0.45)";
  ctx.setLineDash([5, 4]);
  ctx.beginPath();
  ctx.moveTo(xProjEnd, 0);
  ctx.lineTo(xProjEnd, height);
  ctx.stroke();
  ctx.restore();

  // Compute task bar positions
  const rowMap = new Map();
  barHitboxes = [];

  schedule.tasks.forEach((task, idx) => {
    const yCenter = idx * ROW_HEIGHT + ROW_HEIGHT / 2;
    const calStart = diffCalendarDays(originDate, task.startDate);
    const calEnd = diffCalendarDays(originDate, task.endDate);
    const xStart = LEFT_PAD + calStart * dayWidth;
    const xEnd = task.duration === 0 ? xStart : Math.max(LEFT_PAD + calEnd * dayWidth, xStart + 6);

    const lateEndIso = task.duration === 0 ? task.lateStartDate : task.lateFinishDate;
    const calLateEnd = diffCalendarDays(originDate, lateEndIso);
    const xLateEnd = LEFT_PAD + calLateEnd * dayWidth;

    rowMap.set(task.id, { task, idx, yCenter, xStart, xEnd, xLateEnd });
  });

  // 4. Dashed Total-Float Whiskers
  for (const task of schedule.tasks) {
    if (task.totalFloat <= 0) continue;
    const pos = rowMap.get(task.id);
    if (!pos || pos.xLateEnd <= pos.xEnd + 2) continue;

    ctx.save();
    ctx.strokeStyle = "#64748b";
    ctx.lineWidth = 1.6;
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    ctx.moveTo(pos.xEnd, pos.yCenter);
    ctx.lineTo(pos.xLateEnd, pos.yCenter);
    ctx.stroke();

    ctx.setLineDash([]);
    ctx.beginPath();
    ctx.moveTo(pos.xLateEnd, pos.yCenter - 6);
    ctx.lineTo(pos.xLateEnd, pos.yCenter + 6);
    ctx.stroke();

    ctx.fillStyle = "#475569";
    ctx.font = "600 10px ui-monospace, SFMono-Regular, Menlo, monospace";
    ctx.textBaseline = "middle";
    ctx.fillText(`+${task.totalFloat}f`, pos.xLateEnd + 4, pos.yCenter);
    ctx.restore();
  }

  // 5. Curved Bézier Dependency Arrows (FS/SS/FF/SF)
  for (const task of schedule.tasks) {
    const succPos = rowMap.get(task.id);
    for (const dep of task.dependencies) {
      const predPos = rowMap.get(dep.predecessorId);
      if (!predPos || !succPos) continue;
      const isCriticalEdge =
        predPos.task.isCritical &&
        succPos.task.isCritical &&
        computeEdgeFreeFloat(predPos.task, succPos.task, dep) === 0;
      const isHighlighted =
        hoveredTaskId === predPos.task.id ||
        hoveredTaskId === succPos.task.id ||
        selectedTaskId === predPos.task.id ||
        selectedTaskId === succPos.task.id;

      drawDependencyArrow(ctx, predPos, succPos, dep, isCriticalEdge, isHighlighted);
    }
  }

  // 6. Task Bars & Milestones
  ctx.textBaseline = "middle";
  for (const task of schedule.tasks) {
    const pos = rowMap.get(task.id);
    const baseColor = CATEGORY_COLORS[task.category] || CATEGORY_COLORS.General;
    const barColor = task.isCritical ? "#dc2626" : baseColor;
    const isActive = task.id === selectedTaskId || task.id === hoveredTaskId || dragState?.taskId === task.id;
    const hasWhisker = task.totalFloat > 0 && pos.xLateEnd > pos.xEnd + 2;
    const afterWhiskerX = hasWhisker ? pos.xLateEnd + 30 : pos.xEnd + 8;

    if (task.duration === 0) {
      const size = 9;
      ctx.save();
      ctx.fillStyle = barColor;
      ctx.strokeStyle = task.isCritical ? "#7f1d1d" : "#0f172a";
      ctx.lineWidth = isActive ? 2.2 : 1.4;
      ctx.beginPath();
      ctx.moveTo(pos.xStart, pos.yCenter - size);
      ctx.lineTo(pos.xStart + size, pos.yCenter);
      ctx.lineTo(pos.xStart, pos.yCenter + size);
      ctx.lineTo(pos.xStart - size, pos.yCenter);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      if (isActive) {
        ctx.strokeStyle = "#2563eb";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(pos.xStart, pos.yCenter, size + 4, 0, Math.PI * 2);
        ctx.stroke();
      }

      ctx.fillStyle = "#0f172a";
      ctx.font = "600 11.5px -apple-system, BlinkMacSystemFont, sans-serif";
      const labelX = Math.max(pos.xStart + 14, hasWhisker ? afterWhiskerX : pos.xStart + 14);
      ctx.fillText(task.name, labelX, pos.yCenter);
      ctx.restore();

      barHitboxes.push({
        x: pos.xStart - 12,
        y: pos.yCenter - 12,
        w: 24,
        h: 24,
        task,
      });
    } else {
      const barH = 24;
      const barY = pos.yCenter - barH / 2;
      const barW = Math.max(pos.xEnd - pos.xStart, 8);

      ctx.save();
      if (task.isCritical) {
        ctx.shadowColor = "rgba(220, 38, 38, 0.28)";
        ctx.shadowBlur = 6;
        ctx.shadowOffsetY = 1;
      } else {
        ctx.shadowColor = "rgba(15, 23, 42, 0.12)";
        ctx.shadowBlur = 4;
        ctx.shadowOffsetY = 1;
      }

      ctx.fillStyle = barColor;
      drawRoundedRectPath(ctx, pos.xStart, barY, barW, barH, 6);
      ctx.fill();
      ctx.restore();

      // Crisp border + critical outline or active selection ring
      ctx.save();
      drawRoundedRectPath(ctx, pos.xStart, barY, barW, barH, 6);
      ctx.strokeStyle = isActive ? "#1d4ed8" : task.isCritical ? "#991b1b" : "rgba(15, 23, 42, 0.22)";
      ctx.lineWidth = isActive ? 2.2 : task.isCritical ? 1.5 : 1;
      ctx.stroke();

      // Subtle top sheen
      ctx.fillStyle = "rgba(255, 255, 255, 0.16)";
      drawRoundedRectPath(ctx, pos.xStart + 1, barY + 1, Math.max(0, barW - 2), 6, 4);
      ctx.fill();

      // Label inside wide bars
      if (barW >= 62) {
        ctx.save();
        drawRoundedRectPath(ctx, pos.xStart + 4, barY, barW - 8, barH, 4);
        ctx.clip();
        ctx.fillStyle = "#ffffff";
        ctx.font = "600 11px -apple-system, BlinkMacSystemFont, sans-serif";
        ctx.fillText(task.name, pos.xStart + 8, pos.yCenter + 0.5);
        ctx.restore();
      }

      // External label after bar & float whisker
      ctx.fillStyle = "#1e293b";
      ctx.font = "500 11px -apple-system, BlinkMacSystemFont, sans-serif";
      const outsideText = barW >= 62 ? `${task.duration}d` : `${task.name} (${task.duration}d)`;
      ctx.fillText(outsideText, afterWhiskerX, pos.yCenter + 0.5);
      ctx.restore();

      barHitboxes.push({
        x: pos.xStart,
        y: barY - 2,
        w: Math.max(barW, 14),
        h: barH + 4,
        task,
      });
    }
  }
}

function drawGantt(schedule) {
  const geom = computeTimelineGeometry(schedule);
  drawHeaderCanvas(schedule, geom);
  drawBodyCanvas(schedule, geom);
  drawResourceChart(schedule, geom);
}

let resizeRaf = null;
function scheduleCanvasResizeAndDraw() {
  if (!currentSchedule) return;
  if (resizeRaf) cancelAnimationFrame(resizeRaf);
  resizeRaf = requestAnimationFrame(() => {
    resizeRaf = null;
    if (currentSchedule) drawGantt(currentSchedule);
  });
}

function renderSchedule(schedule, { isLivePreview = false } = {}) {
  currentSchedule = schedule;
  renderKpis(schedule);
  syncToolbarControls(schedule);
  if (!isLivePreview) {
    populateTaskSelects(schedule);
    populateResourceFilters(schedule);
  }
  renderTaskTable(schedule);
  if (activeView === "gantt") {
    drawGantt(schedule);
  }
  if (!isLivePreview) {
    renderKanbanBoard(schedule);
    if (!drawer.classList.contains("hidden")) {
      if (activeDrawerTab === "calendar") renderHolidayChips();
      if (activeDrawerTab === "inspector") renderInspector();
    }
  }
}

// ---------------------------------------------------------------------------
// Server API Mutations
// ---------------------------------------------------------------------------

async function postScheduleUpdate(updatedProject, { target = "banner" } = {}) {
  try {
    const res = await fetch("/api/schedule", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(updatedProject),
    });
    const data = await res.json();
    if (!res.ok) {
      const errMsg = data.error || "Failed to reschedule project.";
      if (target === "drawer") showDrawerError(errMsg);
      else showError(errMsg);
      return false;
    }
    showError(null);
    showDrawerError(null);
    currentRawProject = data.raw || updatedProject;
    renderSchedule(data.schedule);
    return true;
  } catch (err) {
    const msg = err.message || "Network error updating schedule.";
    if (target === "drawer") showDrawerError(msg);
    else showError(msg);
    return false;
  }
}

async function loadFixture(fixtureName) {
  currentFixtureName = fixtureName;
  const res = await fetch(`/api/schedule?fixture=${encodeURIComponent(fixtureName)}`);
  const data = await res.json();
  if (!res.ok) {
    showError(data.error || "Failed to load fixture.");
    return;
  }
  showError(null);
  showDrawerError(null);
  reflowedIds.clear();
  currentRawProject = data.raw;
  selectedTaskId = data.schedule.tasks[0]?.id || null;
  renderSchedule(data.schedule);
}

async function updateTaskDuration(taskId, newDuration) {
  if (!currentRawProject) return;
  if (!Number.isInteger(newDuration) || newDuration < 0) {
    showError("Task duration must be a non-negative integer.");
    renderTaskTable(currentSchedule);
    return;
  }
  const updated = structuredClone(currentRawProject);
  const target = updated.tasks.find((t) => t.id === taskId);
  if (!target) return;
  target.duration = newDuration;
  const ok = await postScheduleUpdate(updated);
  if (!ok && currentSchedule) {
    renderTaskTable(currentSchedule);
  }
}

async function removeDependency(taskId, depIndex) {
  if (!currentRawProject) return;
  const updated = structuredClone(currentRawProject);
  const target = updated.tasks.find((t) => t.id === taskId);
  if (!target || !Array.isArray(target.dependencies)) return;
  target.dependencies.splice(depIndex, 1);
  await postScheduleUpdate(updated, { target: "drawer" });
}

async function deleteTask(taskId) {
  if (!currentRawProject || currentRawProject.tasks.length <= 1) return;
  const updated = structuredClone(currentRawProject);
  updated.tasks = updated.tasks
    .filter((t) => t.id !== taskId)
    .map((t) => ({
      ...t,
      dependencies: (t.dependencies || []).filter((d) => d.predecessorId !== taskId),
    }));
  if (selectedTaskId === taskId) {
    selectedTaskId = updated.tasks[0]?.id || null;
  }
  await postScheduleUpdate(updated, { target: "drawer" });
}

async function removeHoliday(holidayIso) {
  if (!currentRawProject) return;
  const updated = structuredClone(currentRawProject);
  updated.calendar = updated.calendar || { skipWeekends: false, holidays: [] };
  updated.calendar.holidays = (updated.calendar.holidays || []).filter((h) => h !== holidayIso);
  await postScheduleUpdate(updated, { target: "drawer" });
}

// ---------------------------------------------------------------------------
// Canvas Mouse Interaction: Tooltip, Selection & Drag-to-Shift Live Reflow
// ---------------------------------------------------------------------------

function hitTestBar(clientX, clientY) {
  const rect = bodyCanvas.getBoundingClientRect();
  const x = clientX - rect.left;
  const y = clientY - rect.top;
  return barHitboxes.find((b) => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) || null;
}

function updateTooltipForHit(hit, evt) {
  if (!hit || dragState) {
    tooltip.classList.add("hidden");
    return;
  }
  const t = hit.task;
  const depsText =
    t.dependencies.length > 0
      ? t.dependencies
          .map((d) => `${d.predecessorId}:${d.type}${d.lag ? (d.lag > 0 ? `+${d.lag}` : d.lag) : ""}`)
          .join(", ")
      : "None";
  tooltip.innerHTML = `
    <div class="tooltip-title">
      <span>${escapeHtml(t.name)}</span>
      ${t.isCritical ? `<span class="tooltip-crit">Critical</span>` : ""}
    </div>
    <div>Resource: ${escapeHtml(t.resource || t.assignee)} (${t.units}u)</div>
    <div>Early: D${t.earlyStart}–D${t.earlyFinish} (${t.startDate} → ${t.endDate})</div>
    <div>Late: D${t.lateStart}–D${t.lateFinish} (${t.lateStartDate} → ${t.lateFinishDate})</div>
    <div>Float: ${t.totalFloat}d total / ${t.freeFloat}d free</div>
    <div>Deps: ${escapeHtml(depsText)}</div>
    <div style="color:#94a3b8;margin-top:3px;">Drag bar horizontally to shift &amp; reflow</div>
  `;

  const paneRect = canvasPane.getBoundingClientRect();
  const relX = evt.clientX - paneRect.left;
  const relY = evt.clientY - paneRect.top;
  tooltip.style.left = `${Math.min(Math.max(relX + 14, 8), Math.max(8, canvasPane.clientWidth - 290))}px`;
  tooltip.style.top = `${Math.min(Math.max(relY + 14, HEADER_HEIGHT + 4), Math.max(HEADER_HEIGHT + 4, canvasPane.clientHeight - 130))}px`;
  tooltip.classList.remove("hidden");
}

bodyCanvas.addEventListener("mousemove", (evt) => {
  if (dragState) return;
  const hit = hitTestBar(evt.clientX, evt.clientY);
  bodyCanvas.style.cursor = hit ? "grab" : "default";
  const nextHoverId = hit ? hit.task.id : null;
  if (nextHoverId !== hoveredTaskId) {
    hoveredTaskId = nextHoverId;
    syncRowHighlightClasses();
    if (currentSchedule) drawBodyCanvas(currentSchedule);
  }
  updateTooltipForHit(hit, evt);
});

bodyCanvas.addEventListener("mouseleave", () => {
  if (dragState) return;
  tooltip.classList.add("hidden");
  if (hoveredTaskId !== null) {
    hoveredTaskId = null;
    syncRowHighlightClasses();
    if (currentSchedule) drawBodyCanvas(currentSchedule);
  }
});

bodyCanvas.addEventListener("mousedown", (evt) => {
  if (evt.button !== 0 || !currentSchedule || !currentRawProject) return;
  const hit = hitTestBar(evt.clientX, evt.clientY);
  if (!hit) return;

  evt.preventDefault();
  tooltip.classList.add("hidden");
  bodyCanvas.style.cursor = "grabbing";
  document.body.style.userSelect = "none";

  const originDate = currentSchedule.startDate;
  const origCalStart = diffCalendarDays(originDate, hit.task.startDate);

  dragState = {
    taskId: hit.task.id,
    startClientX: evt.clientX,
    hasMoved: false,
    origRawProject: structuredClone(currentRawProject),
    origSchedule: currentSchedule,
    origTask: hit.task,
    origCalStart,
    lastDeltaWorkdays: 0,
    previewRawProject: currentRawProject,
    previewSchedule: currentSchedule,
  };
});

window.addEventListener("mousemove", (evt) => {
  if (!dragState) return;
  const dx = evt.clientX - dragState.startClientX;
  if (!dragState.hasMoved && Math.abs(dx) <= 3) return;

  dragState.hasMoved = true;
  const targetCalStart = Math.max(0, dragState.origCalStart + Math.round(dx / dayWidth));
  const calCfg = dragState.origSchedule.calendar || { skipWeekends: false, holidays: [] };
  const cal = createWorkingCalendarClient({
    startDate: dragState.origSchedule.startDate,
    skipWeekends: Boolean(calCfg.skipWeekends),
    holidays: calCfg.holidays || [],
  });
  const targetIso = addCalendarDays(dragState.origSchedule.startDate, targetCalStart);
  const targetWorkday = cal.dateToNearestWorkday(targetIso);
  const deltaWorkdays = targetWorkday - dragState.origTask.earlyStart;

  if (deltaWorkdays !== dragState.lastDeltaWorkdays) {
    dragState.lastDeltaWorkdays = deltaWorkdays;
    const nextRaw = shiftTaskInProject(
      dragState.origRawProject,
      dragState.origSchedule,
      dragState.taskId,
      deltaWorkdays
    );
    const nextSchedule = computeLocalSchedule(nextRaw);
    dragState.previewRawProject = nextRaw;
    dragState.previewSchedule = nextSchedule;

    const origMap = new Map(dragState.origSchedule.tasks.map((t) => [t.id, t]));
    reflowedIds = new Set();
    for (const t of nextSchedule.tasks) {
      const prev = origMap.get(t.id);
      if (prev && (prev.earlyStart !== t.earlyStart || prev.earlyFinish !== t.earlyFinish)) {
        reflowedIds.add(t.id);
      }
    }

    const movedTask = nextSchedule.tasks.find((t) => t.id === dragState.taskId);
    const sign = deltaWorkdays >= 0 ? "+" : "";
    const downstreamCount = Math.max(0, reflowedIds.size - (reflowedIds.has(dragState.taskId) ? 1 : 0));
    dragHud.textContent =
      `Moving "${dragState.origTask.name}": D${dragState.origTask.earlyStart} → D${movedTask.earlyStart} (${sign}${deltaWorkdays}d)` +
      ` • ${downstreamCount} downstream reflowed • Makespan ${nextSchedule.projectDuration}d`;
    dragHud.classList.remove("hidden");

    renderSchedule(nextSchedule, { isLivePreview: true });
  }
});

window.addEventListener("mouseup", async () => {
  if (!dragState) return;
  const finished = dragState;
  dragState = null;
  document.body.style.userSelect = "";
  bodyCanvas.style.cursor = "default";
  dragHud.classList.add("hidden");

  if (!finished.hasMoved) {
    selectedTaskId = finished.taskId;
    syncRowHighlightClasses();
    drawBodyCanvas(currentSchedule);
    if (!drawer.classList.contains("hidden") && activeDrawerTab === "inspector") {
      renderInspector();
    }
    return;
  }

  selectedTaskId = finished.taskId;
  reflowedIds.clear();

  if (finished.lastDeltaWorkdays === 0) {
    currentRawProject = finished.origRawProject;
    renderSchedule(finished.origSchedule);
    return;
  }

  const ok = await postScheduleUpdate(finished.previewRawProject);
  if (!ok) {
    currentRawProject = finished.origRawProject;
    renderSchedule(finished.origSchedule);
  }
});

// ---------------------------------------------------------------------------
// Synchronized Scrolling & Split-Pane Resizing
// ---------------------------------------------------------------------------

tablePane.addEventListener("scroll", () => {
  if (syncingScroll) return;
  syncingScroll = true;
  canvasScroll.scrollTop = tablePane.scrollTop;
  syncingScroll = false;
});

canvasScroll.addEventListener("scroll", () => {
  if (!syncingHorizScroll) {
    syncingHorizScroll = true;
    canvasHeaderWrap.scrollLeft = canvasScroll.scrollLeft;
    if (resourceCanvasScroll) resourceCanvasScroll.scrollLeft = canvasScroll.scrollLeft;
    syncingHorizScroll = false;
  }
  if (syncingScroll) return;
  syncingScroll = true;
  tablePane.scrollTop = canvasScroll.scrollTop;
  syncingScroll = false;
});

if (resourceCanvasScroll) {
  resourceCanvasScroll.addEventListener("scroll", () => {
    if (syncingHorizScroll) return;
    syncingHorizScroll = true;
    canvasScroll.scrollLeft = resourceCanvasScroll.scrollLeft;
    canvasHeaderWrap.scrollLeft = resourceCanvasScroll.scrollLeft;
    syncingHorizScroll = false;
  });
}

let paneResizeActive = false;
paneResizer.addEventListener("mousedown", (evt) => {
  evt.preventDefault();
  paneResizeActive = true;
  paneResizer.classList.add("dragging");
  document.body.style.cursor = "col-resize";
  document.body.style.userSelect = "none";
});

window.addEventListener("mousemove", (evt) => {
  if (!paneResizeActive) return;
  const wsRect = workspace.getBoundingClientRect();
  const nextW = Math.min(Math.max(evt.clientX - wsRect.left - 14, 340), wsRect.width * 0.72);
  document.documentElement.style.setProperty("--left-pane-w", `${Math.round(nextW)}px`);
  scheduleCanvasResizeAndDraw();
});

window.addEventListener("mouseup", () => {
  if (!paneResizeActive) return;
  paneResizeActive = false;
  paneResizer.classList.remove("dragging");
  document.body.style.cursor = "";
  document.body.style.userSelect = "";
  scheduleCanvasResizeAndDraw();
});

if (typeof ResizeObserver === "function") {
  const observer = new ResizeObserver(() => scheduleCanvasResizeAndDraw());
  observer.observe(canvasScroll);
} else {
  window.addEventListener("resize", scheduleCanvasResizeAndDraw);
}

// ---------------------------------------------------------------------------
// Toolbar, Zoom Presets, Drawer & Form Event Bindings
// ---------------------------------------------------------------------------

function applyZoomPreset(preset) {
  zoomPreset = preset;
  dayWidth = ZOOM_PRESETS[preset];
  zoomRange.value = String(dayWidth);
  for (const btn of zoomButtons) {
    btn.classList.toggle("active", btn.dataset.zoom === preset);
  }
  if (currentSchedule) drawGantt(currentSchedule);
}

for (const btn of zoomButtons) {
  btn.addEventListener("click", () => applyZoomPreset(btn.dataset.zoom));
}

zoomRange.addEventListener("input", () => {
  dayWidth = Number(zoomRange.value);
  if (dayWidth >= 24) zoomPreset = "day";
  else if (dayWidth >= 11) zoomPreset = "week";
  else zoomPreset = "month";
  for (const btn of zoomButtons) {
    btn.classList.toggle("active", btn.dataset.zoom === zoomPreset);
  }
  if (currentSchedule) drawGantt(currentSchedule);
});

fixtureSelect.addEventListener("change", () => loadFixture(fixtureSelect.value));
resetFixtureBtn.addEventListener("click", () => {
  if (currentFixtureName) loadFixture(currentFixtureName);
});

startDateInput.addEventListener("change", async () => {
  if (!currentRawProject || !startDateInput.value) return;
  const updated = structuredClone(currentRawProject);
  updated.startDate = startDateInput.value;
  await postScheduleUpdate(updated);
});

skipWeekendsToggle.addEventListener("change", async () => {
  if (!currentRawProject) return;
  const updated = structuredClone(currentRawProject);
  updated.calendar = updated.calendar || { skipWeekends: false, holidays: [] };
  updated.calendar.skipWeekends = skipWeekendsToggle.checked;
  await postScheduleUpdate(updated);
});

openAddTaskBtn.addEventListener("click", () => openDrawer("add-task"));
openAddDepBtn.addEventListener("click", () => openDrawer("add-dep"));
openCalendarBtn.addEventListener("click", () => openDrawer("calendar"));
closeDrawerBtn.addEventListener("click", closeDrawer);

for (const tab of drawerTabs) {
  tab.addEventListener("click", () => openDrawer(tab.dataset.tab));
}

newTaskIdInput.addEventListener("input", () => {
  taskIdManuallyEdited = newTaskIdInput.value.trim().length > 0;
});

newTaskNameInput.addEventListener("input", () => {
  if (!taskIdManuallyEdited) {
    newTaskIdInput.value = slugifyId(newTaskNameInput.value);
  }
});

addTaskForm.addEventListener("submit", async (evt) => {
  evt.preventDefault();
  if (!currentRawProject) return;

  const id = newTaskIdInput.value.trim();
  const name = newTaskNameInput.value.trim();
  const duration = Number(newTaskDurationInput.value);
  const units = Number(newTaskUnitsInput.value || 1);
  const resource = newTaskResourceInput.value.trim() || "Unassigned";
  const category = newTaskCategorySelect.value || "General";
  const predId = newTaskPredSelect.value;
  const depType = newTaskDepTypeSelect.value;
  const depLag = Number(newTaskDepLagInput.value || 0);

  if (!id || !name) {
    showDrawerError("Task ID and Task Name are required.");
    return;
  }

  const dependencies = [];
  if (predId) {
    dependencies.push({ predecessorId: predId, type: depType, lag: depLag });
  }

  const updated = structuredClone(currentRawProject);
  updated.tasks.push({
    id,
    name,
    duration,
    assignee: resource,
    resource,
    units,
    category,
    status: "planned",
    dependencies,
  });

  const ok = await postScheduleUpdate(updated, { target: "drawer" });
  if (ok) {
    selectedTaskId = id;
    syncRowHighlightClasses();
    addTaskForm.reset();
    newTaskDurationInput.value = "3";
    newTaskUnitsInput.value = "1";
    newTaskDepLagInput.value = "0";
    taskIdManuallyEdited = false;
  }
});

addDepForm.addEventListener("submit", async (evt) => {
  evt.preventDefault();
  if (!currentRawProject) return;

  const predecessorId = depPredSelect.value;
  const successorId = depSuccSelect.value;
  const type = depTypeSelect.value;
  const lag = Number(depLagInput.value || 0);

  if (!predecessorId || !successorId) {
    showDrawerError("Select both a predecessor and successor task.");
    return;
  }
  if (predecessorId === successorId) {
    showDrawerError("A task cannot depend on itself.");
    return;
  }

  const updated = structuredClone(currentRawProject);
  const succTask = updated.tasks.find((t) => t.id === successorId);
  if (!succTask) return;
  succTask.dependencies = succTask.dependencies || [];
  const exists = succTask.dependencies.some(
    (d) => d.predecessorId === predecessorId && d.type === type && (d.lag ?? 0) === lag
  );
  if (exists) {
    showDrawerError(`Dependency ${predecessorId} (${type}) → ${successorId} already exists.`);
    return;
  }

  succTask.dependencies.push({ predecessorId, type, lag });
  const ok = await postScheduleUpdate(updated, { target: "drawer" });
  if (ok) {
    selectedTaskId = successorId;
    syncRowHighlightClasses();
  }
});

addHolidayForm.addEventListener("submit", async (evt) => {
  evt.preventDefault();
  if (!currentRawProject || !holidayDateInput.value) return;
  const updated = structuredClone(currentRawProject);
  updated.calendar = updated.calendar || { skipWeekends: false, holidays: [] };
  const list = new Set(updated.calendar.holidays || []);
  list.add(holidayDateInput.value);
  updated.calendar.holidays = [...list].sort();
  await postScheduleUpdate(updated, { target: "drawer" });
});

function escapeHtml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

async function init() {
  try {
    const res = await fetch("/api/fixtures");
    const data = await res.json();
    fixtureSelect.innerHTML = "";
    for (const name of data.fixtures) {
      const opt = document.createElement("option");
      opt.value = name;
      opt.textContent = name;
      fixtureSelect.appendChild(opt);
    }
    if (data.fixtures.length > 0) {
      await loadFixture(data.fixtures[0]);
    }
  } catch (err) {
    showError(err.message || "Failed to initialize planner.");
  }
}

// ---------------------------------------------------------------------------
// Milestone 3: Stacked Resource Utilization Chart, Kanban Sync & JSON I/O
// ---------------------------------------------------------------------------

function normalizeKanbanStatus(rawStatus) {
  const s = String(rawStatus || "planned").toLowerCase().trim();
  if (s === "done" || s === "completed") return "done";
  if (s === "in_progress" || s === "in-progress" || s === "active") return "in_progress";
  return "planned";
}

function getOrderedResources(schedule) {
  const set = new Set();
  const caps = schedule?.resourceHistogram?.capacities || {};
  for (const k of Object.keys(caps)) set.add(k);
  for (const t of schedule?.tasks || []) {
    set.add(t.resource || t.assignee || "Unassigned");
  }
  return [...set].sort();
}

function getResourceColorMap(resources) {
  const map = new Map();
  resources.forEach((name, idx) => {
    map.set(name, RESOURCE_PALETTE[idx % RESOURCE_PALETTE.length]);
  });
  return map;
}

function populateResourceFilters(schedule) {
  const resources = getOrderedResources(schedule);
  const colorMap = getResourceColorMap(resources);

  const prevRes = resourceFilterSelect.value || "__all__";
  resourceFilterSelect.innerHTML =
    `<option value="__all__">All Resources (Stacked)</option>` +
    resources.map((r) => `<option value="${escapeHtml(r)}">${escapeHtml(r)}</option>`).join("");
  resourceFilter = resources.includes(prevRes) ? prevRes : "__all__";
  resourceFilterSelect.value = resourceFilter;

  const prevKanbanRes = kanbanResourceFilter.value || "__all__";
  kanbanResourceFilter.innerHTML =
    `<option value="__all__">All Resources</option>` +
    resources.map((r) => `<option value="${escapeHtml(r)}">${escapeHtml(r)}</option>`).join("");
  kanbanResourceFilterVal = resources.includes(prevKanbanRes) ? prevKanbanRes : "__all__";
  kanbanResourceFilter.value = kanbanResourceFilterVal;

  resourceLegend.innerHTML = "";
  for (const r of resources) {
    const item = document.createElement("span");
    item.className = "res-legend-item";
    const dot = document.createElement("span");
    dot.className = "res-legend-dot";
    dot.style.background = colorMap.get(r);
    const label = document.createElement("span");
    label.textContent = r;
    item.append(dot, label);
    resourceLegend.appendChild(item);
  }
}

function drawResourceChart(schedule, geom = computeTimelineGeometry(schedule)) {
  if (!resourceCanvas || resourcePanelCollapsed) return;
  const hist = schedule.resourceHistogram;
  const days = hist?.days || [];
  const capacities = hist?.capacities || {};
  const resources = getOrderedResources(schedule);
  const colorMap = getResourceColorMap(resources);

  const overDaysCount = days.filter((d) => {
    if (resourceFilter === "__all__") return d.hasOverallocation;
    return Boolean(d.byResource?.[resourceFilter]?.overallocated);
  }).length;

  if (overDaysCount > 0) {
    resourceSummaryText.textContent = `${overDaysCount} over-allocated day${overDaysCount === 1 ? "" : "s"}`;
    resourceSummaryText.classList.add("has-conflict");
  } else {
    resourceSummaryText.textContent = "Within capacity";
    resourceSummaryText.classList.remove("has-conflict");
  }

  const dpr = window.devicePixelRatio || 1;
  const { originDate, totalDays, width } = geom;
  const height = RESOURCE_CHART_HEIGHT;

  resourceCanvas.width = Math.round(width * dpr);
  resourceCanvas.height = Math.round(height * dpr);
  resourceCanvas.style.width = `${width}px`;
  resourceCanvas.style.height = `${height}px`;

  const ctx = resourceCanvas.getContext("2d");
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, width, height);

  const topPad = 14;
  const bottomPad = 16;
  const plotH = height - topPad - bottomPad;
  const baseY = topPad + plotH;

  const holidaySet = new Set(schedule.calendar?.holidays || []);
  const skipWeekends = Boolean(schedule.calendar?.skipWeekends);

  // Background bands for weekends/holidays
  for (let c = 0; c < totalDays; c++) {
    const dateStr = addCalendarDays(originDate, c);
    const x = LEFT_PAD + c * dayWidth;
    const dow = new Date(parseIsoDateUtc(dateStr)).getUTCDay();
    const isWknd = dow === 0 || dow === 6;
    const isHol = holidaySet.has(dateStr);
    if (isHol) {
      ctx.fillStyle = "rgba(245, 158, 11, 0.14)";
      ctx.fillRect(x, 0, dayWidth, height);
    } else if (isWknd) {
      ctx.fillStyle = skipWeekends ? "rgba(148, 163, 184, 0.14)" : "rgba(148, 163, 184, 0.06)";
      ctx.fillRect(x, 0, dayWidth, height);
    }
  }

  // Determine vertical scale
  let maxUnits = 0;
  for (const d of days) {
    if (resourceFilter === "__all__") {
      if (d.totalUnits > maxUnits) maxUnits = d.totalUnits;
    } else {
      const u = d.byResource?.[resourceFilter]?.units || 0;
      if (u > maxUnits) maxUnits = u;
    }
  }
  const singleCap = resourceFilter !== "__all__" ? capacities[resourceFilter] ?? 1 : null;
  const maxY = Math.max(2, Math.ceil(Math.max(maxUnits, singleCap ?? 0) * 1.15));

  // Horizontal gridlines
  const step = maxY <= 4 ? 1 : Math.ceil(maxY / 4);
  ctx.strokeStyle = "#eef2f6";
  ctx.lineWidth = 1;
  ctx.font = "600 9.5px ui-monospace, SFMono-Regular, Menlo, monospace";
  ctx.fillStyle = "#94a3b8";
  ctx.textBaseline = "middle";
  for (let u = 0; u <= maxY; u += step) {
    const y = baseY - (u / maxY) * plotH;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
    ctx.stroke();
    if (u > 0) {
      ctx.fillText(`${u}u`, 3, y);
    }
  }

  // Baseline
  ctx.strokeStyle = "#cbd5e1";
  ctx.beginPath();
  ctx.moveTo(0, baseY);
  ctx.lineTo(width, baseY);
  ctx.stroke();

  // Stacked bars
  resourceBarHitboxes = [];
  const barInset = Math.max(1, Math.min(3, dayWidth * 0.12));
  const barW = Math.max(2, dayWidth - barInset * 2);

  for (const d of days) {
    const calOffset = diffCalendarDays(originDate, d.date);
    const colX = LEFT_PAD + calOffset * dayWidth;
    const barX = colX + barInset;

    if (resourceFilter === "__all__") {
      if (d.totalUnits <= 0) continue;
      if (d.hasOverallocation) {
        ctx.fillStyle = "rgba(220, 38, 38, 0.12)";
        ctx.fillRect(colX, topPad, dayWidth, plotH);
      }

      let cursorY = baseY;
      const activeNames = Object.keys(d.byResource || {}).sort();
      for (const resName of activeNames) {
        const entry = d.byResource[resName];
        if (!entry || entry.units <= 0) continue;
        const segH = (entry.units / maxY) * plotH;
        const segY = cursorY - segH;
        ctx.fillStyle = d.hasOverallocation && entry.overallocated ? "#dc2626" : colorMap.get(resName) || "#0284c7";
        ctx.fillRect(barX, segY, barW, Math.max(1, segH - 0.5));
        cursorY = segY;
      }

      const totalH = baseY - cursorY;
      if (d.hasOverallocation) {
        ctx.strokeStyle = "#991b1b";
        ctx.lineWidth = 1.25;
        ctx.strokeRect(barX, cursorY, barW, totalH);
        ctx.fillStyle = "#dc2626";
        ctx.beginPath();
        ctx.arc(barX + barW / 2, Math.max(5, cursorY - 5), 2.5, 0, Math.PI * 2);
        ctx.fill();
      }

      resourceBarHitboxes.push({
        x: colX,
        y: topPad,
        w: dayWidth,
        h: plotH,
        dayEntry: d,
      });
    } else {
      const entry = d.byResource?.[resourceFilter];
      if (!entry || entry.units <= 0) continue;
      const barH = (entry.units / maxY) * plotH;
      const barY = baseY - barH;
      if (entry.overallocated) {
        ctx.fillStyle = "rgba(220, 38, 38, 0.12)";
        ctx.fillRect(colX, topPad, dayWidth, plotH);
      }
      ctx.fillStyle = entry.overallocated ? "#dc2626" : colorMap.get(resourceFilter) || "#0284c7";
      ctx.fillRect(barX, barY, barW, barH);
      if (entry.overallocated) {
        ctx.strokeStyle = "#991b1b";
        ctx.lineWidth = 1.25;
        ctx.strokeRect(barX, barY, barW, barH);
      }

      resourceBarHitboxes.push({
        x: colX,
        y: topPad,
        w: dayWidth,
        h: plotH,
        dayEntry: d,
      });
    }
  }

  // Capacity threshold line when viewing a single resource
  if (singleCap !== null && Number.isFinite(singleCap)) {
    const capY = baseY - (singleCap / maxY) * plotH;
    ctx.save();
    ctx.strokeStyle = "#dc2626";
    ctx.lineWidth = 1.25;
    ctx.setLineDash([5, 4]);
    ctx.beginPath();
    ctx.moveTo(LEFT_PAD, capY);
    ctx.lineTo(width, capY);
    ctx.stroke();
    ctx.fillStyle = "#dc2626";
    ctx.font = "600 10px ui-monospace, SFMono-Regular, Menlo, monospace";
    ctx.fillText(`Cap ${singleCap}u`, LEFT_PAD + 4, Math.max(8, capY - 7));
    ctx.restore();
  }

  if (resourceCanvasScroll) {
    resourceCanvasScroll.scrollLeft = canvasScroll.scrollLeft;
  }
}

if (resourceCanvas) {
  resourceCanvas.addEventListener("mousemove", (evt) => {
    const rect = resourceCanvas.getBoundingClientRect();
    const x = evt.clientX - rect.left;
    const y = evt.clientY - rect.top;
    const hit = resourceBarHitboxes.find((b) => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h);
    if (!hit) {
      tooltip.classList.add("hidden");
      return;
    }
    const d = hit.dayEntry;
    const rows = Object.entries(d.byResource || {})
      .filter(([res]) => resourceFilter === "__all__" || res === resourceFilter)
      .map(([res, info]) => {
        const capStr = info.capacity !== null ? ` / ${info.capacity}u` : "";
        const badge = info.overallocated ? ` <span class="tooltip-crit">OVER</span>` : "";
        return `<div>${escapeHtml(res)}: <strong>${info.units}u</strong>${capStr}${badge} <span style="color:#94a3b8">(${info.taskIds.join(", ")})</span></div>`;
      })
      .join("");
    tooltip.innerHTML = `
      <div class="tooltip-title">
        <span>${escapeHtml(d.date)} (Workday D${d.day})</span>
        ${d.hasOverallocation ? `<span class="tooltip-crit">Over-allocated</span>` : ""}
      </div>
      <div>Total Load: <strong>${d.totalUnits}u</strong></div>
      ${rows}
    `;
    const paneRect = canvasPane.getBoundingClientRect();
    const relX = evt.clientX - paneRect.left;
    const relY = evt.clientY - paneRect.top;
    tooltip.style.left = `${Math.min(Math.max(relX + 14, 8), Math.max(8, canvasPane.clientWidth - 290))}px`;
    tooltip.style.top = `${Math.max(8, relY - 110)}px`;
    tooltip.classList.remove("hidden");
  });

  resourceCanvas.addEventListener("mouseleave", () => {
    tooltip.classList.add("hidden");
  });
}

if (resourceFilterSelect) {
  resourceFilterSelect.addEventListener("change", () => {
    resourceFilter = resourceFilterSelect.value;
    if (currentSchedule) drawResourceChart(currentSchedule);
  });
}

if (toggleResourcePanelBtn) {
  toggleResourcePanelBtn.addEventListener("click", () => {
    resourcePanelCollapsed = !resourcePanelCollapsed;
    resourcePanel.classList.toggle("collapsed", resourcePanelCollapsed);
    toggleResourcePanelBtn.textContent = resourcePanelCollapsed ? "Show" : "Hide";
    scheduleCanvasResizeAndDraw();
  });
}

// View Switcher (Gantt / Kanban)
function switchView(nextView) {
  activeView = nextView === "kanban" ? "kanban" : "gantt";
  for (const btn of viewTabButtons) {
    const isActive = btn.dataset.view === activeView;
    btn.classList.toggle("active", isActive);
    btn.setAttribute("aria-selected", String(isActive));
  }
  workspace.classList.toggle("hidden", activeView !== "gantt");
  kanbanView.classList.toggle("hidden", activeView !== "kanban");
  if (zoomControlGroup) {
    zoomControlGroup.classList.toggle("hidden", activeView !== "gantt");
  }
  if (activeView === "gantt" && currentSchedule) {
    scheduleCanvasResizeAndDraw();
  } else if (activeView === "kanban" && currentSchedule) {
    renderKanbanBoard(currentSchedule);
  }
}

for (const btn of viewTabButtons) {
  btn.addEventListener("click", () => switchView(btn.dataset.view));
}

async function updateTaskStatus(taskId, nextStatus) {
  if (!currentRawProject) return;
  const canonical = normalizeKanbanStatus(nextStatus);
  const updated = structuredClone(currentRawProject);
  const target = updated.tasks.find((t) => t.id === taskId);
  if (!target) return;
  if (normalizeKanbanStatus(target.status) === canonical) return;
  target.status = canonical;
  await postScheduleUpdate(updated);
}

function renderKanbanBoard(schedule) {
  if (!schedule) return;
  const overallocatedSet = new Set(schedule.resourceHistogram?.overallocatedResources || []);
  const criticalOnly = Boolean(kanbanCriticalOnly?.checked);

  const buckets = {
    planned: [],
    in_progress: [],
    done: [],
  };

  for (const task of schedule.tasks) {
    const resName = task.resource || task.assignee || "Unassigned";
    if (kanbanResourceFilterVal !== "__all__" && resName !== kanbanResourceFilterVal) continue;
    if (criticalOnly && !task.isCritical) continue;
    const status = normalizeKanbanStatus(task.status);
    buckets[status].push(task);
  }

  for (const col of kanbanColumns) {
    const statusKey = col.dataset.status;
    const list = buckets[statusKey] || [];
    const countEl = col.querySelector(`[data-count-for="${statusKey}"]`);
    const cardsWrap = col.querySelector(".kanban-cards");
    if (countEl) countEl.textContent = String(list.length);
    cardsWrap.innerHTML = "";

    if (list.length === 0) {
      const empty = document.createElement("div");
      empty.className = "kanban-empty";
      empty.textContent = "Drop tasks here";
      cardsWrap.appendChild(empty);
      continue;
    }

    for (const task of list) {
      const card = document.createElement("article");
      card.className = "kanban-card";
      card.draggable = true;
      card.dataset.taskId = task.id;
      card.dataset.status = statusKey;
      if (task.id === selectedTaskId) card.classList.add("selected");
      const accentColor = task.isCritical
        ? "#dc2626"
        : CATEGORY_COLORS[task.category] || CATEGORY_COLORS.General;
      card.style.borderLeftColor = accentColor;

      const resName = task.resource || task.assignee || "Unassigned";
      const isOver = overallocatedSet.has(resName);

      card.innerHTML = `
        <div class="kanban-card-top">
          <span class="id-pill">${escapeHtml(task.id)}</span>
          ${task.isCritical ? `<span class="crit-badge is-crit">CRIT</span>` : `<span class="float-pill float-pos">+${task.totalFloat}f</span>`}
        </div>
        <div class="kanban-card-title">${escapeHtml(task.name)}</div>
        <div class="kanban-card-meta">
          <span class="resource-pill ${isOver ? "overallocated" : ""}">${isOver ? "⚠ " : ""}${escapeHtml(resName)}</span>
          <span>${task.duration}d • ${escapeHtml(formatDateRange(task.startDate, task.endDate, task.duration))}</span>
        </div>
      `;

      const footer = document.createElement("div");
      footer.className = "kanban-card-footer";
      const depInfo = document.createElement("span");
      depInfo.textContent =
        task.dependencies.length > 0
          ? `${task.dependencies.length} dep${task.dependencies.length === 1 ? "" : "s"}`
          : "Root task";

      const statusSel = document.createElement("select");
      statusSel.className = "kanban-status-select";
      statusSel.ariaLabel = `Move ${task.name}`;
      for (const [val, label] of Object.entries(KANBAN_STATUS_LABELS)) {
        const opt = document.createElement("option");
        opt.value = val;
        opt.textContent = label;
        statusSel.appendChild(opt);
      }
      statusSel.value = statusKey;
      statusSel.addEventListener("click", (e) => e.stopPropagation());
      statusSel.addEventListener("change", () => updateTaskStatus(task.id, statusSel.value));

      footer.append(depInfo, statusSel);
      card.appendChild(footer);

      card.addEventListener("click", () => {
        selectedTaskId = task.id;
        renderKanbanBoard(currentSchedule);
        if (!drawer.classList.contains("hidden") && activeDrawerTab === "inspector") {
          renderInspector();
        }
      });

      card.addEventListener("dragstart", (evt) => {
        draggedKanbanTaskId = task.id;
        card.classList.add("dragging");
        if (evt.dataTransfer) {
          evt.dataTransfer.effectAllowed = "move";
          evt.dataTransfer.setData("text/plain", task.id);
        }
      });

      card.addEventListener("dragend", () => {
        card.classList.remove("dragging");
        draggedKanbanTaskId = null;
        for (const c of kanbanColumns) c.classList.remove("drop-target");
      });

      cardsWrap.appendChild(card);
    }
  }
}

for (const col of kanbanColumns) {
  const dropStatus = col.dataset.status;
  col.addEventListener("dragover", (evt) => {
    evt.preventDefault();
    if (evt.dataTransfer) evt.dataTransfer.dropEffect = "move";
    col.classList.add("drop-target");
  });
  col.addEventListener("dragleave", (evt) => {
    if (!col.contains(evt.relatedTarget)) {
      col.classList.remove("drop-target");
    }
  });
  col.addEventListener("drop", async (evt) => {
    evt.preventDefault();
    col.classList.remove("drop-target");
    const taskId = evt.dataTransfer?.getData("text/plain") || draggedKanbanTaskId;
    draggedKanbanTaskId = null;
    if (taskId) {
      await updateTaskStatus(taskId, dropStatus);
    }
  });
}

if (kanbanResourceFilter) {
  kanbanResourceFilter.addEventListener("change", () => {
    kanbanResourceFilterVal = kanbanResourceFilter.value;
    if (currentSchedule) renderKanbanBoard(currentSchedule);
  });
}

if (kanbanCriticalOnly) {
  kanbanCriticalOnly.addEventListener("change", () => {
    if (currentSchedule) renderKanbanBoard(currentSchedule);
  });
}

// Clear Holidays button
if (clearHolidaysBtn) {
  clearHolidaysBtn.addEventListener("click", async () => {
    if (!currentRawProject) return;
    const updated = structuredClone(currentRawProject);
    updated.calendar = updated.calendar || { skipWeekends: false, holidays: [] };
    updated.calendar.holidays = [];
    await postScheduleUpdate(updated, { target: "drawer" });
  });
}

// JSON Export & Import
function buildExportProjectPayload() {
  if (!currentRawProject) return null;
  const payload = {
    name: currentRawProject.name || currentSchedule?.name || "Untitled Project",
    startDate: currentRawProject.startDate || currentSchedule?.startDate,
    calendar: currentRawProject.calendar || currentSchedule?.calendar || { skipWeekends: false, holidays: [] },
    resources: currentRawProject.resources || {},
    tasks: currentRawProject.tasks || [],
  };
  return JSON.stringify(payload, null, 2);
}

if (exportJsonBtn) {
  exportJsonBtn.addEventListener("click", () => {
    const jsonText = buildExportProjectPayload();
    if (!jsonText) return;
    const blob = new Blob([jsonText], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    const slug = slugifyId(currentRawProject?.name || "project") || "project";
    a.href = url;
    a.download = `${slug}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  });
}

async function importProjectJsonText(jsonText) {
  let parsed;
  try {
    parsed = JSON.parse(jsonText);
  } catch (err) {
    showError(`Invalid JSON file: ${err.message}`);
    return false;
  }
  const ok = await postScheduleUpdate(parsed);
  if (ok) {
    selectedTaskId = currentSchedule?.tasks?.[0]?.id || null;
    if (activeView === "kanban" && currentSchedule) {
      renderKanbanBoard(currentSchedule);
    }
  }
  return ok;
}

if (importJsonBtn && importJsonInput) {
  importJsonBtn.addEventListener("click", () => {
    importJsonInput.value = "";
    importJsonInput.click();
  });

  importJsonInput.addEventListener("change", async () => {
    const file = importJsonInput.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      await importProjectJsonText(text);
    } catch (err) {
      showError(`Failed to read JSON file: ${err.message}`);
    }
  });
}

init();
