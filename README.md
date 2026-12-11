# Gantt Timeline Planner

A dependency-aware project scheduling engine and interactive HTML5 Canvas Gantt chart planner running on Node 22 with zero external dependencies.

## Implemented

- **Project Task & Dependency Model** (`src/model.js`): Validates task definitions, durations, assignees, resource capacities, and `FS`/`SS`/`FF`/`SF` dependency edges with positive lags and negative leads, plus JSON serialization/parsing for round-trip import and export.
- **Topological Sort & Cycle Detector** (`src/scheduler.js`): Performs DFS cycle detection with exact cycle path reporting and Kahn's topological ordering.
- **CPM Forward/Backward Scheduler & Calendar Engine** (`src/scheduler.js`, `src/calendar.js`, `src/resources.js`): Computes early/late offsets, total/free float, critical path IDs, weekend/holiday working-day calendar spans, and daily resource utilization histograms with overallocation detection.
- **Interactive Canvas Gantt, Stacked Resource Chart & Holiday Editor** (`src/server.js`, `public/`): Dual task-table and HTML5 `<canvas>` timeline with dependency arrows, zoom presets, live bar drag reflow, synchronized stacked daily resource utilization chart highlighting over-allocated days in red, and an interactive holiday calendar editor.
- **Synchronized Kanban Tab & JSON Import/Export** (`public/`): To Do / In Progress / Done Kanban board synced with the Gantt schedule with drag-and-drop status updates, resource/critical filters, and full project JSON import/export.
- **Synthetic Fixtures** (`fixtures/`): `software_release.json`, `office_buildout.json`, and `hardware_launch.json` (40 tasks, 5 resources, holidays, overallocations, and all 4 dependency link types).

## Quickstart

Run the `node --test` suite:

```bash
node --test
```

Launch the local web UI (defaults to `http://127.0.0.1:8001`):

```bash
node src/server.js --port 8001
```
