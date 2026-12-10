import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

import { ProjectValidationError, parseProjectJson, serializeProject } from "../src/model.js";
import { scheduleProject } from "../src/scheduler.js";
import { createAppServer } from "../src/server.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const FIXTURES_DIR = path.resolve(__dirname, "../fixtures");

test("hardware_launch.json fixture has ~40 tasks, 5 resources, holidays, and all 4 link types", () => {
  const raw = JSON.parse(
    fs.readFileSync(path.join(FIXTURES_DIR, "hardware_launch.json"), "utf-8")
  );

  assert.equal(raw.tasks.length, 40);
  assert.equal(Object.keys(raw.resources).length, 5);
  assert.equal(raw.calendar.skipWeekends, true);
  assert.ok(Array.isArray(raw.calendar.holidays) && raw.calendar.holidays.length >= 3);

  const linkTypes = new Set();
  for (const task of raw.tasks) {
    for (const dep of task.dependencies || []) {
      linkTypes.add(dep.type);
    }
  }
  assert.deepEqual([...linkTypes].sort(), ["FF", "FS", "SF", "SS"]);
});

test("hardware_launch.json schedules cleanly with non-empty critical path and detected overallocations", () => {
  const raw = JSON.parse(
    fs.readFileSync(path.join(FIXTURES_DIR, "hardware_launch.json"), "utf-8")
  );
  const schedule = scheduleProject(raw);

  assert.equal(schedule.tasks.length, 40);
  assert.ok(schedule.projectDuration > 0);
  assert.ok(Array.isArray(schedule.criticalPathIds) && schedule.criticalPathIds.length > 0);

  const taskById = new Map(schedule.tasks.map((t) => [t.id, t]));
  for (const critId of schedule.criticalPathIds) {
    const task = taskById.get(critId);
    assert.ok(task, `Critical task ${critId} must exist`);
    assert.equal(task.totalFloat, 0);
    assert.equal(task.isCritical, true);
  }

  assert.equal(schedule.resourceHistogram.hasOverallocations, true);
  assert.ok(schedule.resourceHistogram.overallocations.length > 0);
  assert.ok(schedule.resourceHistogram.overallocatedResources.length > 0);
  for (const ov of schedule.resourceHistogram.overallocations) {
    assert.ok(ov.units > ov.capacity, `Expected ${ov.units} > ${ov.capacity} for ${ov.resource} on ${ov.date}`);
    assert.ok(ov.excess > 0);
  }
});

test("JSON round-trip preserves project structure, calendar, resources, statuses, and schedule", () => {
  const raw = JSON.parse(
    fs.readFileSync(path.join(FIXTURES_DIR, "hardware_launch.json"), "utf-8")
  );
  const originalSchedule = scheduleProject(raw);

  const exportedJson = serializeProject(raw);
  const reimported = parseProjectJson(exportedJson);
  const roundTrippedSchedule = scheduleProject(reimported);

  assert.equal(reimported.name, raw.name);
  assert.equal(reimported.startDate, raw.startDate);
  assert.deepEqual(reimported.calendar, raw.calendar);
  assert.deepEqual(reimported.resources, raw.resources);
  assert.equal(reimported.tasks.length, raw.tasks.length);
  assert.deepEqual(
    reimported.tasks.map((t) => ({ id: t.id, status: t.status, dependencies: t.dependencies })),
    raw.tasks.map((t) => ({ id: t.id, status: t.status, dependencies: t.dependencies }))
  );

  assert.equal(roundTrippedSchedule.projectDuration, originalSchedule.projectDuration);
  assert.equal(roundTrippedSchedule.endDate, originalSchedule.endDate);
  assert.deepEqual(roundTrippedSchedule.criticalPathIds, originalSchedule.criticalPathIds);
  assert.deepEqual(roundTrippedSchedule.calendarSpan, originalSchedule.calendarSpan);
  assert.deepEqual(
    roundTrippedSchedule.resourceHistogram.overallocations,
    originalSchedule.resourceHistogram.overallocations
  );

  assert.throws(() => parseProjectJson("{invalid-json"), ProjectValidationError);
});

test("holiday edits and Kanban status updates work cleanly through HTTP API", async () => {
  const server = createAppServer();
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address();

  try {
    const listRes = await fetch(`http://127.0.0.1:${port}/api/fixtures`);
    assert.equal(listRes.status, 200);
    const listData = await listRes.json();
    assert.ok(listData.fixtures.includes("hardware_launch.json"));

    const getRes = await fetch(
      `http://127.0.0.1:${port}/api/schedule?fixture=hardware_launch.json`
    );
    assert.equal(getRes.status, 200);
    const getData = await getRes.json();
    assert.equal(getData.schedule.tasks.length, 40);
    assert.equal(getData.schedule.resourceHistogram.hasOverallocations, true);

    // Add a new holiday inside the project span and update a task's Kanban status
    const modified = structuredClone(getData.raw);
    modified.calendar.holidays = [...modified.calendar.holidays, "2026-04-22"].sort();
    const targetTask = modified.tasks.find((t) => t.id === "evt-pcb-layout");
    targetTask.status = "in_progress";

    const postRes = await fetch(`http://127.0.0.1:${port}/api/schedule`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(modified),
    });
    assert.equal(postRes.status, 200);
    const postData = await postRes.json();

    assert.equal(postData.schedule.projectDuration, getData.schedule.projectDuration);
    assert.ok(postData.schedule.calendar.holidays.includes("2026-04-22"));
    assert.ok(postData.schedule.calendarSpan.nonWorkingDays > getData.schedule.calendarSpan.nonWorkingDays);
    assert.ok(postData.schedule.endDate > getData.schedule.endDate);

    const updatedTask = postData.schedule.tasks.find((t) => t.id === "evt-pcb-layout");
    assert.equal(updatedTask.status, "in_progress");
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});
