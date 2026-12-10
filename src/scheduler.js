/**
 * Topological sorter, cycle detector, and forward-pass baseline scheduler.
 */

import { validateProject } from "./model.js";

export class CycleDetectedError extends Error {
  constructor(cyclePath) {
    super(`Dependency cycle detected: ${cyclePath.join(" -> ")}`);
    this.name = "CycleDetectedError";
    this.cyclePath = cyclePath;
  }
}

export function addCalendarDays(isoDate, days) {
  const [y, m, d] = isoDate.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return dt.toISOString().slice(0, 10);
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

/**
 * Compute forward-pass earlyStart and earlyFinish (day offsets and calendar dates).
 * Baseline ignores weekends/holidays and resource capacity constraints.
 */
export function scheduleForwardPass(rawProject) {
  const project = validateProject(rawProject);
  const order = topologicalSort(project.tasks);
  const taskById = new Map(project.tasks.map((t) => [t.id, t]));
  const scheduled = new Map();

  for (const taskId of order) {
    const task = taskById.get(taskId);
    let earlyStart = 0;

    for (const dep of task.dependencies) {
      const pred = scheduled.get(dep.predecessorId);
      const minStart = computeConstraintMinStart(pred, task.duration, dep);
      if (minStart > earlyStart) {
        earlyStart = minStart;
      }
    }

    const earlyFinish = earlyStart + task.duration;
    scheduled.set(taskId, {
      ...task,
      earlyStart,
      earlyFinish,
      startDate: addCalendarDays(project.startDate, earlyStart),
      endDate: addCalendarDays(project.startDate, earlyFinish),
    });
  }

  const tasksOut = project.tasks.map((t) => scheduled.get(t.id));
  const projectDuration = tasksOut.reduce((max, t) => Math.max(max, t.earlyFinish), 0);

  return {
    name: project.name,
    startDate: project.startDate,
    endDate: addCalendarDays(project.startDate, projectDuration),
    projectDuration,
    topologicalOrder: order,
    tasks: tasksOut,
  };
}
