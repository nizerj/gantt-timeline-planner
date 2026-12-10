import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

import { ProjectValidationError } from "../src/model.js";
import { scheduleProject } from "../src/scheduler.js";
import { createAppServer } from "../src/server.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const FIXTURES_DIR = path.resolve(__dirname, "../fixtures");

test("CPM backward pass computes lateStart, lateFinish, totalFloat, freeFloat, and criticalPathIds across FS/SS/FF/SF links", () => {
  const schedule = scheduleProject({
    name: "All Link Types CPM",
    startDate: "2026-05-01",
    tasks: [
      { id: "t1", duration: 6, dependencies: [] }, // 0..6
      { id: "t2", duration: 4, dependencies: [{ predecessorId: "t1", type: "FS", lag: 2 }] }, // 8..12
      { id: "t3", duration: 5, dependencies: [{ predecessorId: "t1", type: "SS", lag: 3 }] }, // 3..8
      { id: "t4", duration: 4, dependencies: [{ predecessorId: "t2", type: "FF", lag: 1 }] }, // 9..13
      { id: "t5", duration: 2, dependencies: [{ predecessorId: "t2", type: "SF", lag: 7 }] }, // 13..15
      { id: "t6", duration: 5, dependencies: [{ predecessorId: "t1", type: "FS", lag: -2 }] }, // 4..9
    ],
  });

  const byId = Object.fromEntries(schedule.tasks.map((t) => [t.id, t]));
  assert.equal(schedule.projectDuration, 15);
  assert.deepEqual(schedule.criticalPathIds, ["t1", "t2", "t5"]);

  assert.deepEqual(
    [byId.t1.lateStart, byId.t1.lateFinish, byId.t1.totalFloat, byId.t1.freeFloat, byId.t1.isCritical],
    [0, 6, 0, 0, true]
  );
  assert.deepEqual(
    [byId.t2.lateStart, byId.t2.lateFinish, byId.t2.totalFloat, byId.t2.freeFloat, byId.t2.isCritical],
    [8, 12, 0, 0, true]
  );
  assert.deepEqual(
    [byId.t3.lateStart, byId.t3.lateFinish, byId.t3.totalFloat, byId.t3.freeFloat, byId.t3.isCritical],
    [10, 15, 7, 7, false]
  );
  assert.deepEqual(
    [byId.t4.lateStart, byId.t4.lateFinish, byId.t4.totalFloat, byId.t4.freeFloat, byId.t4.isCritical],
    [11, 15, 2, 2, false]
  );
  assert.deepEqual(
    [byId.t5.lateStart, byId.t5.lateFinish, byId.t5.totalFloat, byId.t5.freeFloat, byId.t5.isCritical],
    [13, 15, 0, 0, true]
  );
  assert.deepEqual(
    [byId.t6.lateStart, byId.t6.lateFinish, byId.t6.totalFloat, byId.t6.freeFloat, byId.t6.isCritical],
    [10, 15, 6, 6, false]
  );
});

test("CPM distinguishes totalFloat from freeFloat on chained FS, SS, and FF branches", () => {
  const schedule = scheduleProject({
    name: "Float Differentiation",
    startDate: "2026-06-01",
    tasks: [
      { id: "start", duration: 2, dependencies: [] },
      { id: "crit", duration: 8, dependencies: [{ predecessorId: "start", type: "FS", lag: 0 }] },
      { id: "branchA", duration: 3, dependencies: [{ predecessorId: "start", type: "FS", lag: 0 }] },
      { id: "branchB", duration: 2, dependencies: [{ predecessorId: "branchA", type: "FS", lag: 0 }] },
      { id: "ssChild", duration: 3, dependencies: [{ predecessorId: "branchA", type: "SS", lag: 1 }] },
      { id: "ffChild", duration: 2, dependencies: [{ predecessorId: "branchB", type: "FF", lag: 1 }] },
      {
        id: "end",
        duration: 1,
        dependencies: [
          { predecessorId: "crit", type: "FS", lag: 0 },
          { predecessorId: "branchB", type: "FS", lag: 0 },
          { predecessorId: "ssChild", type: "FS", lag: 0 },
          { predecessorId: "ffChild", type: "FS", lag: 0 },
        ],
      },
    ],
  });

  const byId = Object.fromEntries(schedule.tasks.map((t) => [t.id, t]));
  assert.equal(schedule.projectDuration, 11);
  assert.deepEqual(schedule.criticalPathIds, ["start", "crit", "end"]);

  assert.equal(byId.branchA.totalFloat, 2);
  assert.equal(byId.branchA.freeFloat, 0);
  assert.equal(byId.branchB.totalFloat, 2);
  assert.equal(byId.branchB.freeFloat, 0);
  assert.equal(byId.ssChild.totalFloat, 4);
  assert.equal(byId.ssChild.freeFloat, 4);
  assert.equal(byId.ffChild.totalFloat, 2);
  assert.equal(byId.ffChild.freeFloat, 2);
});

test("working-day calendar engine skips Sat/Sun weekends and custom holiday lists", () => {
  const schedule = scheduleProject({
    name: "Workday Calendar",
    startDate: "2026-05-01", // Friday
    calendar: {
      skipWeekends: true,
      holidays: ["2026-05-04"], // Monday holiday
    },
    tasks: [
      { id: "a", duration: 2, dependencies: [] }, // Fri May 1, Tue May 5 -> end May 6
      { id: "b", duration: 5, dependencies: [{ predecessorId: "a", type: "FS", lag: 0 }] }, // May 6,7,8,11,12 -> end May 13
    ],
  });

  const byId = Object.fromEntries(schedule.tasks.map((t) => [t.id, t]));
  assert.equal(byId.a.startDate, "2026-05-01");
  assert.equal(byId.a.endDate, "2026-05-06");
  assert.equal(byId.b.startDate, "2026-05-06");
  assert.equal(byId.b.endDate, "2026-05-13");

  assert.equal(schedule.projectDuration, 7);
  assert.equal(schedule.endDate, "2026-05-13");
  assert.deepEqual(schedule.calendarSpan, {
    startDate: "2026-05-01",
    effectiveStartDate: "2026-05-01",
    endDate: "2026-05-13",
    calendarDays: 12,
    workingDays: 7,
    nonWorkingDays: 5,
  });
});

test("working-day calendar shifts weekend startDate to Monday and validates holiday dates", () => {
  const schedule = scheduleProject({
    name: "Weekend Start",
    startDate: "2026-05-02", // Saturday
    calendar: {
      skipWeekends: true,
      holidays: ["2026-05-02"],
    },
    tasks: [{ id: "t1", duration: 3, dependencies: [] }],
  });

  assert.equal(schedule.tasks[0].startDate, "2026-05-04");
  assert.equal(schedule.tasks[0].endDate, "2026-05-07");
  assert.equal(schedule.calendarSpan.effectiveStartDate, "2026-05-04");
  assert.equal(schedule.calendarSpan.calendarDays, 3);
  assert.equal(schedule.calendarSpan.workingDays, 3);
  assert.equal(schedule.calendarSpan.nonWorkingDays, 0);

  assert.throws(
    () =>
      scheduleProject({
        name: "Invalid Holiday",
        startDate: "2026-05-01",
        calendar: { skipWeekends: true, holidays: ["2026-02-30"] },
        tasks: [{ id: "t1", duration: 1, dependencies: [] }],
      }),
    ProjectValidationError
  );
});

test("daily resource histogram detects overallocations and respects resource capacities and units", () => {
  const schedule = scheduleProject({
    name: "Resource Histogram",
    startDate: "2026-03-02", // Monday
    calendar: { skipWeekends: true },
    resources: {
      QA: { capacity: 2 },
    },
    tasks: [
      { id: "t1", duration: 3, resource: "Backend", units: 1, dependencies: [] },
      {
        id: "t2",
        duration: 2,
        resource: "Backend",
        units: 1,
        dependencies: [{ predecessorId: "t1", type: "SS", lag: 1 }],
      },
      { id: "t3", duration: 2, resource: "QA", units: 1.5, dependencies: [] },
      { id: "t4", duration: 1, resource: "QA", units: 0.5, dependencies: [] },
      {
        id: "m1",
        duration: 0,
        resource: "Backend",
        units: 1,
        dependencies: [{ predecessorId: "t1", type: "FS", lag: 0 }],
      },
    ],
  });

  const hist = schedule.resourceHistogram;
  assert.equal(hist.capacities.Backend, 1);
  assert.equal(hist.capacities.QA, 2);
  assert.equal(hist.days.length, 3);

  assert.equal(hist.days[0].date, "2026-03-02");
  assert.equal(hist.days[0].hasOverallocation, false);
  assert.equal(hist.days[0].byResource.QA.units, 2);
  assert.equal(hist.days[0].byResource.QA.overallocated, false);

  assert.equal(hist.days[1].date, "2026-03-03");
  assert.equal(hist.days[1].hasOverallocation, true);
  assert.equal(hist.days[1].byResource.Backend.units, 2);
  assert.equal(hist.days[1].byResource.Backend.excess, 1);
  assert.deepEqual(hist.days[1].byResource.Backend.taskIds, ["t1", "t2"]);

  assert.equal(hist.hasOverallocations, true);
  assert.deepEqual(hist.overallocatedResources, ["Backend"]);
  assert.equal(hist.overallocations.length, 2);
  assert.deepEqual(hist.peakUtilizationByResource.Backend, {
    maxUnits: 2,
    capacity: 1,
    peakDates: ["2026-03-03", "2026-03-04"],
    overallocatedDays: 2,
  });
});

test("existing fixtures include CPM floats, criticalPathIds, and safe resource defaults", () => {
  const raw = JSON.parse(fs.readFileSync(path.join(FIXTURES_DIR, "software_release.json"), "utf-8"));
  const schedule = scheduleProject(raw);
  const byId = Object.fromEntries(schedule.tasks.map((t) => [t.id, t]));

  assert.equal(byId["db-migration"].totalFloat, 4);
  assert.equal(byId["db-migration"].freeFloat, 4);
  assert.equal(byId["db-migration"].isCritical, false);
  assert.equal(byId["backend-impl"].isCritical, true);
  assert.ok(!schedule.criticalPathIds.includes("db-migration"));
  assert.ok(schedule.criticalPathIds.includes("api-spec"));
  assert.ok(schedule.criticalPathIds.includes("ga-launch"));
  assert.equal(schedule.resourceHistogram.hasOverallocations, false);
});

test("HTTP /api/schedule returns full CPM floats, calendar span, and resource histogram", async () => {
  const server = createAppServer();
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address();

  try {
    const getRes = await fetch(
      `http://127.0.0.1:${port}/api/schedule?fixture=software_release.json&skipWeekends=true&holidays=2026-03-04`
    );
    assert.equal(getRes.status, 200);
    const getPayload = await getRes.json();
    assert.equal(getPayload.schedule.calendar.skipWeekends, true);
    assert.deepEqual(getPayload.schedule.calendar.holidays, ["2026-03-04"]);
    assert.equal(getPayload.schedule.calendarSpan.workingDays, 16);
    assert.ok(getPayload.schedule.calendarSpan.calendarDays > 16);
    assert.equal(getPayload.schedule.resourceHistogram.days.length, 16);
    assert.ok(Array.isArray(getPayload.schedule.criticalPathIds));

    const postRes = await fetch(`http://127.0.0.1:${port}/api/schedule`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "API Post Test",
        startDate: "2026-07-06",
        calendar: { skipWeekends: true },
        tasks: [
          { id: "a", duration: 3, resource: "Eng", units: 1, dependencies: [] },
          { id: "b", duration: 2, resource: "Eng", units: 1, dependencies: [] },
        ],
      }),
    });
    assert.equal(postRes.status, 200);
    const postPayload = await postRes.json();
    assert.deepEqual(postPayload.schedule.criticalPathIds, ["a"]);
    assert.equal(postPayload.schedule.tasks[1].totalFloat, 1);
    assert.equal(postPayload.schedule.tasks[1].freeFloat, 1);
    assert.equal(postPayload.schedule.resourceHistogram.hasOverallocations, true);
    assert.deepEqual(postPayload.schedule.resourceHistogram.overallocatedResources, ["Eng"]);

    const badRes = await fetch(
      `http://127.0.0.1:${port}/api/schedule?fixture=software_release.json&skipWeekends=maybe`
    );
    assert.equal(badRes.status, 400);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});
