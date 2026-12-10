/**
 * Daily resource-utilization histogram and overallocation detector.
 */

const EPSILON = 1e-9;

function roundUnits(value) {
  return Math.round(value * 1e6) / 1e6;
}

/**
 * Compute daily resource demand across working days [0, projectDuration)
 * and flag days/resources exceeding configured capacity.
 */
export function analyzeResourceUtilization({
  tasks,
  projectDuration,
  calendar,
  resources = {},
}) {
  const capacities = {};
  const hasExplicitCapacity = (name) => Object.prototype.hasOwnProperty.call(resources, name);

  for (const [name, cap] of Object.entries(resources)) {
    capacities[name] = cap;
  }

  for (const task of tasks) {
    const resName = task.resource || "Unassigned";
    if (!hasExplicitCapacity(resName)) {
      // Unassigned tasks remain unconstrained unless an explicit capacity is configured;
      // named resources default to capacity 1.
      capacities[resName] = resName === "Unassigned" ? null : 1;
    }
  }

  const days = [];
  const overallocations = [];
  const overallocatedResourceSet = new Set();
  const peakStats = new Map();

  for (let day = 0; day < projectDuration; day++) {
    const date = calendar.workdayToDate(day);
    const accum = new Map();

    for (const task of tasks) {
      if (task.duration <= 0 || task.units <= 0) continue;
      if (day >= task.earlyStart && day < task.earlyFinish) {
        const resName = task.resource || "Unassigned";
        if (!accum.has(resName)) {
          accum.set(resName, { units: 0, taskIds: [] });
        }
        const entry = accum.get(resName);
        entry.units += task.units;
        entry.taskIds.push(task.id);
      }
    }

    const byResource = {};
    let totalUnits = 0;
    let hasDayOverallocation = false;

    const sortedResources = [...accum.keys()].sort();
    for (const resName of sortedResources) {
      const entry = accum.get(resName);
      const units = roundUnits(entry.units);
      const capacity = capacities[resName] ?? null;
      const overallocated = capacity !== null && units > capacity + EPSILON;
      const excess = overallocated ? roundUnits(units - capacity) : 0;

      totalUnits = roundUnits(totalUnits + units);
      if (overallocated) {
        hasDayOverallocation = true;
        overallocatedResourceSet.add(resName);
        overallocations.push({
          day,
          date,
          resource: resName,
          units,
          capacity,
          excess,
          taskIds: [...entry.taskIds],
        });
      }

      byResource[resName] = {
        units,
        capacity,
        overallocated,
        excess,
        taskIds: [...entry.taskIds],
      };

      let peak = peakStats.get(resName);
      if (!peak) {
        peak = {
          maxUnits: units,
          capacity,
          peakDates: [date],
          overallocatedDays: overallocated ? 1 : 0,
        };
        peakStats.set(resName, peak);
      } else {
        if (units > peak.maxUnits + EPSILON) {
          peak.maxUnits = units;
          peak.peakDates = [date];
        } else if (Math.abs(units - peak.maxUnits) <= EPSILON) {
          peak.peakDates.push(date);
        }
        if (overallocated) {
          peak.overallocatedDays += 1;
        }
      }
    }

    days.push({
      day,
      date,
      byResource,
      totalUnits,
      hasOverallocation: hasDayOverallocation,
    });
  }

  const peakUtilizationByResource = {};
  for (const resName of [...peakStats.keys()].sort()) {
    peakUtilizationByResource[resName] = peakStats.get(resName);
  }

  return {
    capacities,
    days,
    overallocations,
    hasOverallocations: overallocations.length > 0,
    overallocatedResources: [...overallocatedResourceSet].sort(),
    peakUtilizationByResource,
  };
}
