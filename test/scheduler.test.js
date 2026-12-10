import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

import { ProjectValidationError, validateProject } from "../src/model.js";
import {
  CycleDetectedError,
  detectCycle,
  scheduleForwardPass,
  topologicalSort,
} from "../src/scheduler.js";
import { createAppServer } from "../src/server.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const FIXTURES_DIR = path.resolve(__dirname, "../fixtures");

test("topologicalSort orders predecessors before successors", () => {
  const project = validateProject({
    name: "DAG",
    startDate: "2026-01-01",
    tasks: [
      { id: "c", duration: 2, dependencies: [{ predecessorId: "a", type: "FS", lag: 0 }, { predecessorId: "b", type: "FS", lag: 0 }] },
      { id: "b", duration: 3, dependencies: [{ predecessorId: "a", type: "FS", lag: 0 }] },
      { id: "a", duration: 1, dependencies: [] },
    ],
  });
  const order = topologicalSort(project.tasks);
  assert.ok(order.indexOf("a") < order.indexOf("b"));
  assert.ok(order.indexOf("b") < order.indexOf("c"));
});

test("detectCycle identifies multi-node cycle path and throws in topologicalSort", () => {
  const project = validateProject({
    name: "Cyclic",
    startDate: "2026-01-01",
    tasks: [
      { id: "a", duration: 2, dependencies: [{ predecessorId: "c", type: "FS", lag: 0 }] },
      { id: "b", duration: 2, dependencies: [{ predecessorId: "a", type: "FS", lag: 0 }] },
      { id: "c", duration: 2, dependencies: [{ predecessorId: "b", type: "FS", lag: 0 }] },
    ],
  });
  const cycle = detectCycle(project.tasks);
  assert.ok(Array.isArray(cycle));
  assert.equal(cycle[0], cycle[cycle.length - 1]);
  assert.throws(() => topologicalSort(project.tasks), CycleDetectedError);
});

test("forward-pass scheduler handles FS, SS, FF, SF and lead/lag", () => {
  const schedule = scheduleForwardPass({
    name: "All Dependency Types",
    startDate: "2026-05-01",
    tasks: [
      { id: "t1", duration: 6, dependencies: [] }, // 0..6
      { id: "t2", duration: 4, dependencies: [{ predecessorId: "t1", type: "FS", lag: 2 }] }, // ES >= 6+2=8 -> 8..12
      { id: "t3", duration: 5, dependencies: [{ predecessorId: "t1", type: "SS", lag: 3 }] }, // ES >= 0+3=3 -> 3..8
      { id: "t4", duration: 4, dependencies: [{ predecessorId: "t2", type: "FF", lag: 1 }] }, // EF >= 12+1=13 -> ES >= 9 -> 9..13
      { id: "t5", duration: 2, dependencies: [{ predecessorId: "t2", type: "SF", lag: 7 }] }, // EF >= 8+7=15 -> ES >= 13 -> 13..15
      { id: "t6", duration: 5, dependencies: [{ predecessorId: "t1", type: "FS", lag: -2 }] }, // ES >= 6-2=4 -> 4..9
    ],
  });

  const byId = Object.fromEntries(schedule.tasks.map((t) => [t.id, t]));
  assert.deepEqual([byId.t1.earlyStart, byId.t1.earlyFinish], [0, 6]);
  assert.deepEqual([byId.t2.earlyStart, byId.t2.earlyFinish], [8, 12]);
  assert.deepEqual([byId.t3.earlyStart, byId.t3.earlyFinish], [3, 8]);
  assert.deepEqual([byId.t4.earlyStart, byId.t4.earlyFinish], [9, 13]);
  assert.deepEqual([byId.t5.earlyStart, byId.t5.earlyFinish], [13, 15]);
  assert.deepEqual([byId.t6.earlyStart, byId.t6.earlyFinish], [4, 9]);
  assert.equal(schedule.projectDuration, 15);
  assert.equal(schedule.startDate, "2026-05-01");
  assert.equal(schedule.endDate, "2026-05-16");
});

test("validateProject rejects unknown predecessor and negative durations", () => {
  assert.throws(
    () =>
      validateProject({
        tasks: [{ id: "a", duration: 2, dependencies: [{ predecessorId: "missing", type: "FS" }] }],
      }),
    ProjectValidationError
  );
  assert.throws(
    () => validateProject({ tasks: [{ id: "a", duration: -1 }] }),
    ProjectValidationError
  );
});

test("synthetic fixtures schedule cleanly without errors", () => {
  for (const file of ["software_release.json", "office_buildout.json"]) {
    const raw = JSON.parse(fs.readFileSync(path.join(FIXTURES_DIR, file), "utf-8"));
    const result = scheduleForwardPass(raw);
    assert.ok(result.tasks.length >= 7);
    assert.ok(result.projectDuration > 0);
  }
});

test("HTTP server serves UI and schedules fixture via API", async () => {
  const server = createAppServer();
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address();

  try {
    const htmlRes = await fetch(`http://127.0.0.1:${port}/`);
    assert.equal(htmlRes.status, 200);
    const html = await htmlRes.text();
    assert.match(html, /Gantt Timeline Planner/);

    const apiRes = await fetch(`http://127.0.0.1:${port}/api/schedule?fixture=office_buildout.json`);
    assert.equal(apiRes.status, 200);
    const payload = await apiRes.json();
    assert.equal(payload.schedule.name, "Studio Office Buildout");
    assert.equal(payload.schedule.tasks.length, 7);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});
