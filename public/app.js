const fixtureSelect = document.getElementById("fixture-select");
const zoomRange = document.getElementById("zoom-range");
const summaryBadge = document.getElementById("summary-badge");
const errorBanner = document.getElementById("error-banner");
const taskBody = document.querySelector("#task-table tbody");
const canvas = document.getElementById("gantt-canvas");
const tooltip = document.getElementById("tooltip");

const CATEGORY_COLORS = {
  Backend: "#0284c7",
  Frontend: "#7c3aed",
  QA: "#d97706",
  Docs: "#0d9488",
  Milestone: "#be123c",
  Admin: "#475569",
  Site: "#ea580c",
  Structure: "#2563eb",
  MEP: "#059669",
  Finish: "#9333ea",
  General: "#0f766e",
};

let currentRawProject = null;
let currentSchedule = null;
let barHitboxes = [];

function showError(msg) {
  if (!msg) {
    errorBanner.classList.add("hidden");
    errorBanner.textContent = "";
    return;
  }
  errorBanner.classList.remove("hidden");
  errorBanner.textContent = msg;
}

function renderTaskTable(schedule) {
  taskBody.innerHTML = "";
  for (const task of schedule.tasks) {
    const tr = document.createElement("tr");

    const tdId = document.createElement("td");
    tdId.textContent = task.id;

    const tdName = document.createElement("td");
    tdName.textContent = task.name;

    const tdDur = document.createElement("td");
    tdDur.className = "num";
    const durInput = document.createElement("input");
    durInput.type = "number";
    durInput.min = "0";
    durInput.step = "1";
    durInput.className = "dur-input";
    durInput.value = String(task.duration);
    durInput.addEventListener("change", () => updateTaskDuration(task.id, Number(durInput.value)));
    tdDur.appendChild(durInput);

    const tdStart = document.createElement("td");
    tdStart.textContent = `D${task.earlyStart} (${task.startDate})`;

    const tdEnd = document.createElement("td");
    tdEnd.textContent = `D${task.earlyFinish} (${task.endDate})`;

    const tdDeps = document.createElement("td");
    tdDeps.textContent =
      task.dependencies.length > 0
        ? task.dependencies.map((d) => `${d.predecessorId}:${d.type}${d.lag ? (d.lag > 0 ? `+${d.lag}` : d.lag) : ""}`).join(", ")
        : "-";

    tr.append(tdId, tdName, tdDur, tdStart, tdEnd, tdDeps);
    taskBody.appendChild(tr);
  }
}

function drawGantt(schedule) {
  const dayWidth = Number(zoomRange.value);
  const rowHeight = 36;
  const headerHeight = 42;
  const leftPad = 16;
  const rightPad = 48;
  const totalDays = Math.max(schedule.projectDuration + 2, 10);

  const width = Math.max(640, leftPad + totalDays * dayWidth + rightPad);
  const height = headerHeight + schedule.tasks.length * rowHeight + 24;
  const dpr = window.devicePixelRatio || 1;

  canvas.width = width * dpr;
  canvas.height = height * dpr;
  canvas.style.width = `${width}px`;
  canvas.style.height = `${height}px`;

  const ctx = canvas.getContext("2d");
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, width, height);

  ctx.fillStyle = "#f8fafc";
  ctx.fillRect(0, 0, width, headerHeight);

  ctx.font = "11px -apple-system, BlinkMacSystemFont, sans-serif";
  ctx.textBaseline = "middle";

  for (let d = 0; d <= totalDays; d++) {
    const x = leftPad + d * dayWidth;
    ctx.strokeStyle = d % 5 === 0 ? "#cbd5e1" : "#eef2f6";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x, headerHeight);
    ctx.lineTo(x, height);
    ctx.stroke();

    if (d % 2 === 0 || dayWidth >= 34) {
      ctx.fillStyle = "#475569";
      ctx.fillText(`D${d}`, x + 3, headerHeight / 2);
    }
  }

  const rowMap = new Map();
  barHitboxes = [];

  schedule.tasks.forEach((task, idx) => {
    const yCenter = headerHeight + idx * rowHeight + rowHeight / 2;
    const xStart = leftPad + task.earlyStart * dayWidth;
    const barWidth = Math.max(task.duration * dayWidth, 0);
    rowMap.set(task.id, { task, idx, yCenter, xStart, xEnd: xStart + barWidth });

    ctx.strokeStyle = "#f1f5f9";
    ctx.beginPath();
    ctx.moveTo(0, headerHeight + (idx + 1) * rowHeight);
    ctx.lineTo(width, headerHeight + (idx + 1) * rowHeight);
    ctx.stroke();
  });

  // Dependency connectors
  ctx.strokeStyle = "#64748b";
  ctx.fillStyle = "#64748b";
  ctx.lineWidth = 1.4;
  for (const task of schedule.tasks) {
    const succPos = rowMap.get(task.id);
    for (const dep of task.dependencies) {
      const predPos = rowMap.get(dep.predecessorId);
      if (!predPos || !succPos) continue;
      const fromX = dep.type === "SS" || dep.type === "SF" ? predPos.xStart : predPos.xEnd;
      const toX = dep.type === "FF" || dep.type === "SF" ? succPos.xEnd : succPos.xStart;
      const midX = fromX + 10;

      ctx.beginPath();
      ctx.moveTo(fromX, predPos.yCenter);
      ctx.lineTo(midX, predPos.yCenter);
      ctx.lineTo(midX, succPos.yCenter);
      ctx.lineTo(toX, succPos.yCenter);
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(toX, succPos.yCenter, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Task bars & milestones
  for (const task of schedule.tasks) {
    const pos = rowMap.get(task.id);
    const color = CATEGORY_COLORS[task.category] || CATEGORY_COLORS.General;
    ctx.fillStyle = color;

    if (task.duration === 0) {
      const size = 8;
      ctx.beginPath();
      ctx.moveTo(pos.xStart, pos.yCenter - size);
      ctx.lineTo(pos.xStart + size, pos.yCenter);
      ctx.lineTo(pos.xStart, pos.yCenter + size);
      ctx.lineTo(pos.xStart - size, pos.yCenter);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = "#18222f";
      ctx.fillText(task.name, pos.xStart + 14, pos.yCenter);
      barHitboxes.push({ x: pos.xStart - size, y: pos.yCenter - size, w: size * 2, h: size * 2, task });
    } else {
      const barH = 20;
      const barY = pos.yCenter - barH / 2;
      const barW = Math.max(pos.xEnd - pos.xStart, 4);
      ctx.beginPath();
      ctx.roundRect(pos.xStart, barY, barW, barH, 4);
      ctx.fill();

      ctx.fillStyle = "#18222f";
      ctx.fillText(`${task.name} (${task.duration}d)`, pos.xEnd + 6, pos.yCenter);
      barHitboxes.push({ x: pos.xStart, y: barY, w: barW, h: barH, task });
    }
  }
}

function renderSchedule(schedule) {
  currentSchedule = schedule;
  summaryBadge.textContent = `${schedule.tasks.length} tasks | Makespan: ${schedule.projectDuration} days (${schedule.startDate} to ${schedule.endDate})`;
  renderTaskTable(schedule);
  drawGantt(schedule);
}

async function updateTaskDuration(taskId, newDuration) {
  if (!currentRawProject || !Number.isInteger(newDuration) || newDuration < 0) return;
  const updated = structuredClone(currentRawProject);
  const target = updated.tasks.find((t) => t.id === taskId);
  if (!target) return;
  target.duration = newDuration;

  const res = await fetch("/api/schedule", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(updated),
  });
  const data = await res.json();
  if (!res.ok) {
    showError(data.error || "Failed to reschedule project.");
    return;
  }
  showError(null);
  currentRawProject = updated;
  renderSchedule(data.schedule);
}

async function loadFixture(fixtureName) {
  const res = await fetch(`/api/schedule?fixture=${encodeURIComponent(fixtureName)}`);
  const data = await res.json();
  if (!res.ok) {
    showError(data.error || "Failed to load fixture.");
    return;
  }
  showError(null);
  currentRawProject = data.raw;
  renderSchedule(data.schedule);
}

canvas.addEventListener("mousemove", (evt) => {
  const rect = canvas.getBoundingClientRect();
  const x = evt.clientX - rect.left;
  const y = evt.clientY - rect.top;
  const hit = barHitboxes.find((b) => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h);
  if (!hit) {
    tooltip.classList.add("hidden");
    return;
  }
  const t = hit.task;
  tooltip.innerHTML = `<strong>${t.name}</strong><br>Assignee: ${t.assignee}<br>Window: D${t.earlyStart}–D${t.earlyFinish} (${t.startDate} → ${t.endDate})`;
  tooltip.style.left = `${Math.min(evt.offsetX + 12, canvas.parentElement.clientWidth - 220)}px`;
  tooltip.style.top = `${evt.offsetY + 12}px`;
  tooltip.classList.remove("hidden");
});

canvas.addEventListener("mouseleave", () => tooltip.classList.add("hidden"));
zoomRange.addEventListener("input", () => {
  if (currentSchedule) drawGantt(currentSchedule);
});
fixtureSelect.addEventListener("change", () => loadFixture(fixtureSelect.value));

async function init() {
  const res = await fetch("/api/fixtures");
  const data = await res.json();
  fixtureSelect.innerHTML = "";
  for (const name of data.fixtures) {
    const opt = document.createElement("option");
    opt.value = name;
    opt.textContent = name;
    fixtureSelect.appendChild(opt);
  }
  if (data.fixtures.length > 0) {
    await loadFixture(data.fixtures[0]);
  }
}

init();
