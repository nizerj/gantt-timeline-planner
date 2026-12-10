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

## Remaining 8+ Hour C2 Roadmap

1. **Full CPM Backward Pass & Float Analysis**: Compute late start/finish, total float, free float, and critical path highlighting across all `FS`/`SS`/`FF`/`SF` edges.
2. **Working-Day & Holiday Calendars**: Configurable workweek masks, regional holiday lists, and task-level calendar overrides.
3. **Multi-Resource Leveling Heuristic**: Capacity-constrained resource leveling (serial/parallel SGS) resolving over-allocations while minimizing makespan slippage.
4. **Drag-to-Reschedule Incremental Reflow & Kanban Sync**: Single-frame downstream graph reflow on bar drag plus synchronized Kanban board and Gantt timeline views.

### Done-When Benchmarks

- Forward/backward CPM and float calculations match an exhaustive brute-force oracle across **2,000 randomly generated DAG projects** with zero discrepancies.
- Resource leveling resolves 100% of resource over-allocations across multi-resource test fixtures while maintaining all precedence constraints.
- Incremental reflow updates affected subgraph coordinates in under **16 ms** per drag frame on 500-task schedules.
