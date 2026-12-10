/**
 * Working-day calendar engine supporting weekend skipping (Sat/Sun)
 * and custom holiday date lists.
 */

import { ProjectValidationError, normalizeCalendarConfig } from "./model.js";

const MS_PER_DAY = 86_400_000;

export function parseIsoDateUtc(isoDate) {
  const [y, m, d] = isoDate.split("-").map(Number);
  return Date.UTC(y, m - 1, d);
}

export function addCalendarDays(isoDate, days) {
  const [y, m, d] = isoDate.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return dt.toISOString().slice(0, 10);
}

export function diffCalendarDays(startIso, endIso) {
  return Math.round((parseIsoDateUtc(endIso) - parseIsoDateUtc(startIso)) / MS_PER_DAY);
}

export function isWeekend(isoDate) {
  const dayOfWeek = new Date(parseIsoDateUtc(isoDate)).getUTCDay();
  return dayOfWeek === 0 || dayOfWeek === 6;
}

/**
 * Create a working-day calendar mapping 0-based workday offsets to ISO dates.
 */
export function createWorkingCalendar({ startDate, skipWeekends = false, holidays = [] }) {
  const config = normalizeCalendarConfig({ skipWeekends, holidays });
  const holidaySet = new Set(config.holidays);
  const workdayDates = [];

  function isWorkingDay(isoDate) {
    if (config.skipWeekends && isWeekend(isoDate)) {
      return false;
    }
    if (holidaySet.has(isoDate)) {
      return false;
    }
    return true;
  }

  function findNextWorkingDay(fromIso) {
    let cursor = fromIso;
    const maxSearch = 3660 + holidaySet.size;
    for (let step = 0; step <= maxSearch; step++) {
      if (isWorkingDay(cursor)) {
        return cursor;
      }
      cursor = addCalendarDays(cursor, 1);
    }
    throw new ProjectValidationError("Calendar configuration leaves no working days available.");
  }

  function workdayToDate(workdayIndex) {
    if (!Number.isInteger(workdayIndex) || workdayIndex < 0) {
      throw new RangeError(`Workday index must be a non-negative integer; got ${workdayIndex}.`);
    }
    if (workdayDates.length === 0) {
      workdayDates.push(findNextWorkingDay(startDate));
    }
    while (workdayDates.length <= workdayIndex) {
      const prev = workdayDates[workdayDates.length - 1];
      workdayDates.push(findNextWorkingDay(addCalendarDays(prev, 1)));
    }
    return workdayDates[workdayIndex];
  }

  function formatInterval(startOffset, duration) {
    const start = workdayToDate(startOffset);
    if (duration === 0) {
      return { startDate: start, endDate: start };
    }
    const lastWorked = workdayToDate(startOffset + duration - 1);
    return {
      startDate: start,
      endDate: addCalendarDays(lastWorked, 1),
    };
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
    const workingDays = projectDuration;
    const nonWorkingDays = Math.max(0, calendarDays - workingDays);

    return {
      startDate,
      effectiveStartDate,
      endDate,
      calendarDays,
      workingDays,
      nonWorkingDays,
    };
  }

  return {
    startDate,
    config,
    isWorkingDay,
    workdayToDate,
    formatInterval,
    computeCalendarSpan,
  };
}
