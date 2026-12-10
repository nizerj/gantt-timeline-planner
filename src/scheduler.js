/**
 * Topological sorter, cycle detector, full CPM forward/backward-pass scheduler,
 * working-day calendar mapper, and resource utilization analyzer.
 */

import { addCalendarDays, createWorkingCalendar, isWeekend } from "./calendar.js";
import {
  normalizeCalendarConfig,
  normalizeResourcesConfig,
  validateProject,
} from "./model.js";
import { analyzeResourceUtilization } from "./resources.js";

export { addCalendarDays, createWorkingCalendar, isWeekend };

export class CycleDetectedError extends Error {
  constructor(cyclePath) {
    super(`Dependency cycle detected: ${cyclePath.join(" -> ")}`);
    this.name = "CycleDetectedError";
    this.cyclePath = cyclePath;
  }
}

/**
 * Find a dependency cycle using DFS and return the exact cycle path, or null if acyclic.
 */
export function detectCycle(tasks) {
  const adj = new Map();
  for (const task of tasks) {
    adj.set(task.id, []);
  }
  for (const task of tasks) {
    for (const dep of task.dependencies) {
      // Edge direction: predecessor -> successor
      adj.get(dep.predecessorId).push(task.id);
    }
  }

  const state = new Map(); // 0/undefined = unvisited, 1 = visiting, 2 = done
  const stack = [];

  function dfs(nodeId) {
    state.set(nodeId, 1);
    stack.push(nodeId);

    for (const nextId of adj.get(nodeId) || []) {
      const nextState = state.get(nextId);
      if (nextState === 1) {
        const startIdx = stack.indexOf(nextId);
        return [...stack.slice(startIdx), nextId];
      }
      if (!nextState) {
        const found = dfs(nextId);
        if (found) return found;
      }
    }

    stack.pop();
    state.set(nodeId, 2);
    return null;
  }

  for (const task of tasks) {
    if (!state.get(task.id)) {
      const cycle = dfs(task.id);
      if (cycle) return cycle;
    }
  }
  return null;
}

/**
 * Return task IDs in topological order (predecessors before successors).
 */
export function topologicalSort(tasks) {
  const cycle = detectCycle(tasks);
  if (cycle) {
    throw new CycleDetectedError(cycle);
  }

  const inDegree = new Map();
  const adj = new Map();
  for (const task of tasks) {
    inDegree.set(task.id, 0);
    adj.set(task.id, []);
  }

  for (const task of tasks) {
    for (const dep of task.dependencies) {
      adj.get(dep.predecessorId).push(task.id);
      inDegree.set(task.id, inDegree.get(task.id) + 1);
    }
  }

  const queue = [];
  for (const task of tasks) {
    if (inDegree.get(task.id) === 0) {
      queue.push(task.id);
    }
  }

  const order = [];
  while (queue.length > 0) {
    const current = queue.shift();
    order.push(current);
    for (const succ of adj.get(current)) {
      const nextDeg = inDegree.get(succ) - 1;
      inDegree.set(succ, nextDeg);
      if (nextDeg === 0) {
        queue.push(succ);
      }
    }
  }

  return order;
}

function computeConstraintMinStart(predSchedule, succDuration, dep) {
  const { type, lag } = dep;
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
      throw new Error(`Unsupported dependency type: ${type}`);
  }
}

function computeConstraintMaxFinish(succSchedule, predDuration, dep) {
  const { type, lag } = dep;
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
      throw new Error(`Unsupported dependency type: ${type}`);
  }
}

function computeEdgeFreeFloat(predSchedule, succSchedule, dep) {
  const { type, lag } = dep;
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
      throw new Error(`Unsupported dependency type: ${type}`);
  }
}

/**
 * Compute full CPM schedule (forward + backward pass, total/free float,
 * critical path IDs, working-day calendar mapping, and resource histogram).
 */
export function scheduleProject(rawProject, options = {}) {
  const project = validateProject(rawProject);
  const calendarConfig = options.calendar
    ? normalizeCalendarConfig({
        skipWeekends: options.calendar.skipWeekends ?? project.calendar.skipWeekends,
        holidays: options.calendar.holidays ?? project.calendar.holidays,
      })
    : project.calendar;

  const resourcesConfig = options.resources
    ? { ...project.resources, ...normalizeResourcesConfig(options.resources) }
    : project.resources;

  const order = topologicalSort(project.tasks);
  const taskById = new Map(project.tasks.map((t) => [t.id, t]));
  const outgoing = new Map(project.tasks.map((t) => [t.id, []]));

  for (const task of project.tasks) {
    for (const dep of task.dependencies) {
      outgoing.get(dep.predecessorId).push({
        successorId: task.id,
        type: dep.type,
        lag: dep.lag,
      });
    }
  }

  // Forward pass: compute earlyStart and earlyFinish in workday offsets
  const forward = new Map();
  for (const taskId of order) {
    const task = taskById.get(taskId);
    let earlyStart = task.minStart ?? 0;

    for (const dep of task.dependencies) {
      const pred = forward.get(dep.predecessorId);
      const minStart = computeConstraintMinStart(pred, task.duration, dep);
      if (minStart > earlyStart) {
        earlyStart = minStart;
      }
    }

    forward.set(taskId, {
      earlyStart,
      earlyFinish: earlyStart + task.duration,
    });
  }

  const projectDuration = project.tasks.reduce(
    (max, t) => Math.max(max, forward.get(t.id).earlyFinish),
    0
  );

  // Backward pass: compute lateStart and lateFinish in reverse topological order
  const backward = new Map();
  for (let i = order.length - 1; i >= 0; i--) {
    const taskId = order[i];
    const task = taskById.get(taskId);
    let lateFinish = projectDuration;

    for (const edge of outgoing.get(taskId)) {
      const succ = backward.get(edge.successorId);
      const maxFinish = computeConstraintMaxFinish(succ, task.duration, edge);
      if (maxFinish < lateFinish) {
        lateFinish = maxFinish;
      }
    }

    backward.set(taskId, {
      lateStart: lateFinish - task.duration,
      lateFinish,
    });
  }

  const calendar = createWorkingCalendar({
    startDate: project.startDate,
    ...calendarConfig,
  });

  const scheduledMap = new Map();
  for (const taskId of order) {
    const task = taskById.get(taskId);
    const fwd = forward.get(taskId);
    const bwd = backward.get(taskId);
    const totalFloat = bwd.lateStart - fwd.earlyStart;

    let freeFloat = projectDuration - fwd.earlyFinish;
    for (const edge of outgoing.get(taskId)) {
      const succFwd = forward.get(edge.successorId);
      const edgeFloat = computeEdgeFreeFloat(fwd, succFwd, edge);
      if (edgeFloat < freeFloat) {
        freeFloat = edgeFloat;
      }
    }

    const isCritical = totalFloat === 0;
    const earlyDates = calendar.formatInterval(fwd.earlyStart, task.duration);
    const lateDates = calendar.formatInterval(bwd.lateStart, task.duration);

    scheduledMap.set(taskId, {
      ...task,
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

  const tasksOut = project.tasks.map((t) => scheduledMap.get(t.id));
  const criticalPathIds = order.filter((id) => scheduledMap.get(id).isCritical);
  const calendarSpan = calendar.computeCalendarSpan(projectDuration, tasksOut);
  const resourceHistogram = analyzeResourceUtilization({
    tasks: tasksOut,
    projectDuration,
    calendar,
    resources: resourcesConfig,
  });

  return {
    name: project.name,
    startDate: project.startDate,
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

/**
 * Backward-compatible entry point returning the full CPM schedule.
 */
export function scheduleForwardPass(rawProject, options = {}) {
  return scheduleProject(rawProject, options);
}
