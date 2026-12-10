# Gantt Timeline Planner

A dependency-aware project scheduling engine and interactive HTML5 Canvas Gantt chart planner running on Node 22 with zero external dependencies.

## Implemented Baseline (v0.1)

- **Project Task & Dependency Model** (`src/model.js`): Validates task definitions, durations, assignees, and `FS`/`SS`/`FF`/`SF` dependency edges with positive lags and negative leads.
- **Topological Sort & Cycle Detector** (`src/scheduler.js`): Performs DFS cycle detection with exact cycle path reporting and Kahn's topological ordering.
- **Forward-Pass Scheduler** (`src/scheduler.js`): Computes early start/finish offsets and calendar dates across all four dependency types (`FS`, `SS`, `FF`, `SF`) with lead/lag constraints (baseline ignores holidays and resource capacity limits).
- **Interactive Chrome Canvas Gantt UI** (`src/server.js`, `public/`): Dual task-table and HTML5 `<canvas>` timeline with dependency arrows, zoom control, hover tooltips, fixture switcher, and live task duration/lag editing.
- **Synthetic Fixtures** (`fixtures/`): `software_release.json` and `office_buildout.json` covering multi-phase dependencies and milestones.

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
