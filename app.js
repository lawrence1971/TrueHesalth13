const SHEET_ID = "1EMhLymQWMlwmm3r9N5l1ERNUw11ieqZV6hR0Mx11Xpo";
const DAILY_LOG_GID = "1968556473";
const DEFAULT_SOURCE = `https://docs.google.com/spreadsheets/d/${SHEET_ID}/export?format=csv&gid=${DAILY_LOG_GID}`;
const SOURCE_KEY = "healthTrackerCsvSource";
const STAGED_KEY = "healthTrackerStagedEntries";
const MACRO_TARGETS_KEY = "healthTrackerMacroTargets";
const DEFAULT_MEALS = ["Breakfast", "Snack 1", "Lunch", "Snack 2", "Dinner", "Evening Snack"];
const DEFAULT_MACRO_TARGETS = {
  calories: 2900,
  protein: 200,
  carbs: 240,
  fats: 95,
};
const MACRO_KEYS = ["calories", "protein", "carbs", "fats"];
const DAILY_CARRYOVER_KEYS = [
  "bodyWeight",
  "steps",
  "amBpSystolic",
  "amBpDiastolic",
  "amHeartRate",
  "amGlucose",
  "pmBpSystolic",
  "pmBpDiastolic",
  "pmHeartRate",
  "pmGlucose",
];

const METRICS = {
  bodyWeight: { label: "Body Weight", decimals: 1, suffix: " lb" },
  calories: { label: "Calories", decimals: 0, suffix: "" },
  protein: { label: "Protein", decimals: 0, suffix: "g" },
  carbs: { label: "Carbs", decimals: 0, suffix: "g" },
  fats: { label: "Fats", decimals: 0, suffix: "g" },
  steps: { label: "Steps", decimals: 0, suffix: "" },
  amBpSystolic: { label: "AM BP Systolic", decimals: 0, suffix: "" },
  amBpDiastolic: { label: "AM BP Diastolic", decimals: 0, suffix: "" },
  amHeartRate: { label: "AM Heart Rate", decimals: 0, suffix: " bpm" },
  amGlucose: { label: "AM Glucose", decimals: 0, suffix: " mg/dL" },
  pmBpSystolic: { label: "PM BP Systolic", decimals: 0, suffix: "" },
  pmBpDiastolic: { label: "PM BP Diastolic", decimals: 0, suffix: "" },
  pmHeartRate: { label: "PM Heart Rate", decimals: 0, suffix: " bpm" },
  pmGlucose: { label: "PM Glucose", decimals: 0, suffix: " mg/dL" },
};
const AVERAGE_METRICS = [
  "bodyWeight",
  "amBpSystolic",
  "amBpDiastolic",
  "amHeartRate",
  "amGlucose",
  "pmBpSystolic",
  "pmBpDiastolic",
  "pmHeartRate",
  "pmGlucose",
  "calories",
  "protein",
  "carbs",
  "fats",
  "steps",
];

const els = {
  currentWeight: document.querySelector("#currentWeight"),
  lastUpdated: document.querySelector("#lastUpdated"),
  syncStatus: document.querySelector("#syncStatus"),
  todayAmBloodPressure: document.querySelector("#todayAmBloodPressure"),
  todayPmBloodPressure: document.querySelector("#todayPmBloodPressure"),
  todayAmHeartRate: document.querySelector("#todayAmHeartRate"),
  todayPmHeartRate: document.querySelector("#todayPmHeartRate"),
  todayAmGlucose: document.querySelector("#todayAmGlucose"),
  todayPmGlucose: document.querySelector("#todayPmGlucose"),
  todayCalories: document.querySelector("#todayCalories"),
  todayProtein: document.querySelector("#todayProtein"),
  todaySteps: document.querySelector("#todaySteps"),
  macroProgressList: document.querySelector("#macroProgressList"),
  averagesTable: document.querySelector("#averagesTable"),
  entryList: document.querySelector("#entryList"),
  sheetUrl: document.querySelector("#sheetUrl"),
  refreshButton: document.querySelector("#refreshButton"),
  saveSourceButton: document.querySelector("#saveSourceButton"),
  installButton: document.querySelector("#installButton"),
  macroTargetCalories: document.querySelector("#macroTargetCalories"),
  macroTargetProtein: document.querySelector("#macroTargetProtein"),
  macroTargetCarbs: document.querySelector("#macroTargetCarbs"),
  macroTargetFats: document.querySelector("#macroTargetFats"),
  saveMacroTargetsButton: document.querySelector("#saveMacroTargetsButton"),
  resetMacroTargetsButton: document.querySelector("#resetMacroTargetsButton"),
  chart: document.querySelector("#trendChart"),
  tabButtons: document.querySelectorAll(".tab-button"),
  views: document.querySelectorAll(".app-view"),
  logForm: document.querySelector("#logForm"),
  todayButton: document.querySelector("#todayButton"),
  clearLogButton: document.querySelector("#clearLogButton"),
  copyRowButton: document.querySelector("#copyRowButton"),
  clearStagedButton: document.querySelector("#clearStagedButton"),
  csvOutput: document.querySelector("#csvOutput"),
  stagedList: document.querySelector("#stagedList"),
  logDate: document.querySelector("#logDate"),
  addMealButton: document.querySelector("#addMealButton"),
  mealList: document.querySelector("#mealList"),
  mealCaloriesTotal: document.querySelector("#mealCaloriesTotal"),
  mealProteinTotal: document.querySelector("#mealProteinTotal"),
  mealCarbsTotal: document.querySelector("#mealCarbsTotal"),
  mealFatsTotal: document.querySelector("#mealFatsTotal"),
  mealMacroProgressList: document.querySelector("#mealMacroProgressList"),
};

let rows = [];
let sheetRows = [];
let stagedRows = [];
let mealRows = [];
let macroTargets = loadMacroTargets();
let deferredPrompt;

function parseCsv(text) {
  const out = [];
  let cell = "";
  let row = [];
  let quoted = false;

  for (let i = 0; i < text.length; i += 1) {
    const char = text[i];
    const next = text[i + 1];
    if (char === '"' && quoted && next === '"') {
      cell += '"';
      i += 1;
    } else if (char === '"') {
      quoted = !quoted;
    } else if (char === "," && !quoted) {
      row.push(cell);
      cell = "";
    } else if ((char === "\n" || char === "\r") && !quoted) {
      if (char === "\r" && next === "\n") i += 1;
      row.push(cell);
      if (row.some((value) => value.trim() !== "")) out.push(row);
      row = [];
      cell = "";
    } else {
      cell += char;
    }
  }

  row.push(cell);
  if (row.some((value) => value.trim() !== "")) out.push(row);
  return out;
}

function toNumber(value) {
  const text = String(value ?? "").trim();
  if (!text) return null;
  const normalized = text.replace(/[^0-9.-]/g, "");
  if (!normalized || normalized === "-" || normalized === "." || normalized === "-.") return null;
  const parsed = Number(normalized);
  return Number.isFinite(parsed) ? parsed : null;
}

function normalizeDate(value) {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function normalizedHeader(value) {
  return String(value || "").trim().toLowerCase();
}

function rowValue(values, headers, names, fallbackIndex) {
  for (const name of names) {
    const index = headers.indexOf(normalizedHeader(name));
    if (index >= 0) return values[index];
  }
  return values[fallbackIndex];
}

function rowFromValues(values, headers = []) {
  const date = normalizeDate(rowValue(values, headers, ["date"], 0));
  if (!date) return null;
  return {
    date: date.toISOString().slice(0, 10),
    bodyWeight: toNumber(rowValue(values, headers, ["body weight", "weight"], 1)),
    calories: toNumber(rowValue(values, headers, ["calories"], 2)),
    protein: toNumber(rowValue(values, headers, ["protein"], 3)),
    carbs: toNumber(rowValue(values, headers, ["carbs"], 4)),
    fats: toNumber(rowValue(values, headers, ["fats", "fat"], 5)),
    workout: rowValue(values, headers, ["workout"], 6) || "",
    steps: toNumber(rowValue(values, headers, ["steps"], 7)),
    amBpSystolic: toNumber(rowValue(values, headers, ["am bp systolic", "am systolic", "bp systolic", "systolic", "blood pressure systolic"], 8)),
    amBpDiastolic: toNumber(rowValue(values, headers, ["am bp diastolic", "am diastolic", "bp diastolic", "diastolic", "blood pressure diastolic"], 9)),
    amHeartRate: toNumber(rowValue(values, headers, ["am heart rate", "am pulse", "heart rate", "pulse"], 10)),
    amGlucose: toNumber(rowValue(values, headers, ["am glucose", "am glucose level", "glucose", "glucose level", "blood glucose"], 11)),
    pmBpSystolic: toNumber(rowValue(values, headers, ["pm bp systolic", "pm systolic"], 12)),
    pmBpDiastolic: toNumber(rowValue(values, headers, ["pm bp diastolic", "pm diastolic"], 13)),
    pmHeartRate: toNumber(rowValue(values, headers, ["pm heart rate", "pm pulse"], 14)),
    pmGlucose: toNumber(rowValue(values, headers, ["pm glucose", "pm glucose level"], 15)),
    notes: rowValue(values, headers, ["notes"], 16) || rowValue(values, headers, ["notes"], 12) || rowValue(values, headers, ["notes"], 9) || "",
  };
}

function rowsFromCsv(text) {
  const table = parseCsv(text);
  const headerIndex = table.findIndex((row) => row.map((cell) => cell.toLowerCase()).includes("date"));
  const headers = headerIndex >= 0 ? table[headerIndex].map(normalizedHeader) : [];
  const dataRows = headerIndex >= 0 ? table.slice(headerIndex + 1) : table.slice(1);
  return dataRows.map((row) => rowFromValues(row, headers)).filter(Boolean).sort((a, b) => a.date.localeCompare(b.date));
}

function todayString() {
  const date = new Date();
  const offsetDate = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
  return offsetDate.toISOString().slice(0, 10);
}

function loadStagedRows() {
  try {
    const parsed = JSON.parse(localStorage.getItem(STAGED_KEY) || "[]");
    return Array.isArray(parsed) ? parsed.filter((row) => row?.date).map(normalizeStoredRow) : [];
  } catch {
    return [];
  }
}

function saveStagedRows() {
  localStorage.setItem(STAGED_KEY, JSON.stringify(stagedRows));
}

function normalizeStoredRow(row) {
  const normalized = { ...row };
  DAILY_CARRYOVER_KEYS.forEach((metricKey) => {
    if (normalized[metricKey] === 0) normalized[metricKey] = null;
  });
  return normalized;
}

function loadMacroTargets() {
  try {
    const saved = JSON.parse(localStorage.getItem(MACRO_TARGETS_KEY) || "{}");
    return MACRO_KEYS.reduce((targets, metricKey) => {
      const savedValue = toNumber(saved[metricKey]);
      targets[metricKey] = savedValue && savedValue > 0 ? savedValue : DEFAULT_MACRO_TARGETS[metricKey];
      return targets;
    }, {});
  } catch {
    return { ...DEFAULT_MACRO_TARGETS };
  }
}

function saveMacroTargets() {
  localStorage.setItem(MACRO_TARGETS_KEY, JSON.stringify(macroTargets));
}

function populateMacroTargetInputs() {
  els.macroTargetCalories.value = macroTargets.calories;
  els.macroTargetProtein.value = macroTargets.protein;
  els.macroTargetCarbs.value = macroTargets.carbs;
  els.macroTargetFats.value = macroTargets.fats;
}

function macroTargetsFromInputs() {
  return {
    calories: toNumber(els.macroTargetCalories.value) || DEFAULT_MACRO_TARGETS.calories,
    protein: toNumber(els.macroTargetProtein.value) || DEFAULT_MACRO_TARGETS.protein,
    carbs: toNumber(els.macroTargetCarbs.value) || DEFAULT_MACRO_TARGETS.carbs,
    fats: toNumber(els.macroTargetFats.value) || DEFAULT_MACRO_TARGETS.fats,
  };
}

function mergeRows() {
  const byDate = new Map();
  sheetRows.forEach((row) => {
    if (row?.date) byDate.set(row.date, row);
  });
  stagedRows.forEach((row) => {
    if (!row?.date) return;
    byDate.set(row.date, combineDayRows(byDate.get(row.date), row));
  });
  rows = [...byDate.values()].sort((a, b) => a.date.localeCompare(b.date));
}

function combineDayRows(sheetRow, stagedRow) {
  if (!sheetRow) return stagedRow;
  if (!stagedRow) return sheetRow;
  const combined = { ...sheetRow, ...stagedRow };
  DAILY_CARRYOVER_KEYS.forEach((metricKey) => {
    combined[metricKey] = preferNewValue(stagedRow[metricKey], sheetRow[metricKey]);
  });
  return combined;
}

function findExistingDay(date) {
  const staged = stagedRows.find((row) => row.date === date);
  const sheet = sheetRows.find((row) => row.date === date);
  return combineDayRows(sheet, staged);
}

function createMeal(name = "Meal") {
  return {
    id: globalThis.crypto?.randomUUID ? globalThis.crypto.randomUUID() : `${Date.now()}-${Math.random()}`,
    name,
    calories: null,
    protein: null,
    carbs: null,
    fats: null,
  };
}

function resetMeals() {
  mealRows = DEFAULT_MEALS.map(createMeal);
}

function mealTotals(meals = mealRows) {
  return meals.reduce(
    (totals, meal) => ({
      calories: totals.calories + (meal.calories || 0),
      protein: totals.protein + (meal.protein || 0),
      carbs: totals.carbs + (meal.carbs || 0),
      fats: totals.fats + (meal.fats || 0),
    }),
    { calories: 0, protein: 0, carbs: 0, fats: 0 },
  );
}

function enteredMeals(meals = mealRows) {
  return meals.filter((meal) =>
    [meal.calories, meal.protein, meal.carbs, meal.fats].some((value) => Number.isFinite(value) && value > 0),
  );
}

function mealBreakdown(meals = mealRows) {
  return enteredMeals(meals)
    .map((meal) => `${meal.name}: ${meal.calories || 0} cal, ${meal.protein || 0}g protein, ${meal.carbs || 0}g carbs, ${meal.fats || 0}g fats`)
    .join("; ");
}

function composeNotes(userNotes, meals) {
  const mealsNote = mealBreakdown(meals);
  return [userNotes, mealsNote ? `Meals: ${mealsNote}` : ""].filter(Boolean).join(" | ");
}

function formatMetric(value, metricKey) {
  const metric = METRICS[metricKey];
  if (value === null || value === undefined || Number.isNaN(value)) return "--";
  return `${Number(value).toLocaleString(undefined, {
    maximumFractionDigits: metric.decimals,
    minimumFractionDigits: metric.decimals,
  })}${metric.suffix}`;
}

function valueForCsv(value) {
  if (value === null || value === undefined) return "";
  const text = String(value);
  if (/[",\n\r]/.test(text)) return `"${text.replaceAll('"', '""')}"`;
  return text;
}

function escapeAttribute(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll('"', "&quot;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
}

function rowToCsv(row) {
  return [
    row.date,
    row.bodyWeight,
    row.calories,
    row.protein,
    row.carbs,
    row.fats,
    row.workout,
    row.steps,
    row.amBpSystolic,
    row.amBpDiastolic,
    row.amHeartRate,
    row.amGlucose,
    row.pmBpSystolic,
    row.pmBpDiastolic,
    row.pmHeartRate,
    row.pmGlucose,
    row.notes,
  ].map(valueForCsv).join(",");
}

function macroProgressHtml(source = {}) {
  return MACRO_KEYS.map((metricKey) => {
    const target = macroTargets[metricKey];
    const value = Number(source?.[metricKey] || 0);
    const percent = target ? Math.round((value / target) * 100) : 0;
    const fillPercent = Math.max(0, Math.min(percent, 100));
    return `
      <article class="macro-progress">
        <div class="macro-progress-header">
          <span>${METRICS[metricKey].label}</span>
          <strong>${percent}%</strong>
        </div>
        <div class="progress-track" aria-label="${METRICS[metricKey].label} ${percent}%">
          <div class="progress-fill" style="width: ${fillPercent}%"></div>
        </div>
        <p>${formatMetric(value, metricKey)} of ${formatMetric(target, metricKey)}</p>
      </article>
    `;
  }).join("");
}

function renderMacroProgress(container, source = {}) {
  if (!container) return;
  container.innerHTML = macroProgressHtml(source);
}

function renderMeals() {
  els.mealList.innerHTML = mealRows
    .map((meal) => `
      <article class="meal-card" data-meal-id="${meal.id}">
        <div class="meal-card-header">
          <input class="meal-name" data-field="name" value="${escapeAttribute(meal.name)}" aria-label="Meal name" />
          <button class="meal-remove" type="button" data-action="remove-meal">Remove</button>
        </div>
        <div class="meal-macros">
          <div>
            <label>Calories</label>
            <input data-field="calories" type="number" inputmode="numeric" value="${meal.calories ?? ""}" />
          </div>
          <div>
            <label>Protein</label>
            <input data-field="protein" type="number" inputmode="numeric" value="${meal.protein ?? ""}" />
          </div>
          <div>
            <label>Carbs</label>
            <input data-field="carbs" type="number" inputmode="numeric" value="${meal.carbs ?? ""}" />
          </div>
          <div>
            <label>Fats</label>
            <input data-field="fats" type="number" inputmode="numeric" value="${meal.fats ?? ""}" />
          </div>
        </div>
      </article>
    `)
    .join("");
  renderMealTotals();
}

function renderMealTotals() {
  const totals = mealTotals();
  els.mealCaloriesTotal.textContent = Math.round(totals.calories).toLocaleString();
  els.mealProteinTotal.textContent = `${Math.round(totals.protein).toLocaleString()}g`;
  els.mealCarbsTotal.textContent = `${Math.round(totals.carbs).toLocaleString()}g`;
  els.mealFatsTotal.textContent = `${Math.round(totals.fats).toLocaleString()}g`;
  renderMacroProgress(els.mealMacroProgressList, totals);
}

function averageFor(days, metricKey) {
  const values = rows
    .slice(-days)
    .map((row) => row[metricKey])
    .filter((value) => Number.isFinite(value));
  if (!values.length) return null;
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

function renderAveragesTable() {
  els.averagesTable.innerHTML = `
    <div class="average-header">Metric</div>
    <div class="average-header">7 day</div>
    <div class="average-header">10 day</div>
    <div class="average-header">30 day</div>
    ${AVERAGE_METRICS.map((metricKey) => `
      <div class="average-label">${METRICS[metricKey].label}</div>
      <div>${formatMetric(averageFor(7, metricKey), metricKey)}</div>
      <div>${formatMetric(averageFor(10, metricKey), metricKey)}</div>
      <div>${formatMetric(averageFor(30, metricKey), metricKey)}</div>
    `).join("")}
  `;
}

function dashboardRow() {
  const selectedDate = els.logDate?.value || todayString();
  return stagedRows.find((row) => row.date === selectedDate)
    || rows.find((row) => row.date === selectedDate)
    || rows.at(-1);
}

function drawChart() {
  const ctx = els.chart.getContext("2d");
  const width = els.chart.width;
  const height = els.chart.height;
  const pad = 34;
  const metricKey = "bodyWeight";
  const points = rows.slice(-30).filter((row) => Number.isFinite(row[metricKey]));
  ctx.clearRect(0, 0, width, height);
  ctx.fillStyle = "#f8fbff";
  ctx.fillRect(0, 0, width, height);

  if (points.length < 2) {
    ctx.fillStyle = "#687385";
    ctx.font = "28px system-ui";
    ctx.fillText("Add more entries to see a trend", 42, height / 2);
    return;
  }

  const values = points.map((row) => row[metricKey]);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = Math.max(max - min, 1);

  ctx.strokeStyle = "#dde5ef";
  ctx.lineWidth = 2;
  for (let i = 0; i < 4; i += 1) {
    const y = pad + ((height - pad * 2) / 3) * i;
    ctx.beginPath();
    ctx.moveTo(pad, y);
    ctx.lineTo(width - pad, y);
    ctx.stroke();
  }

  const coords = points.map((row, index) => {
    const x = pad + ((width - pad * 2) / (points.length - 1)) * index;
    const y = height - pad - ((row[metricKey] - min) / span) * (height - pad * 2);
    return { x, y };
  });

  ctx.strokeStyle = "#1667f2";
  ctx.lineWidth = 5;
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  ctx.beginPath();
  coords.forEach((point, index) => {
    if (index === 0) ctx.moveTo(point.x, point.y);
    else ctx.lineTo(point.x, point.y);
  });
  ctx.stroke();

  ctx.fillStyle = "#1667f2";
  coords.forEach((point) => {
    ctx.beginPath();
    ctx.arc(point.x, point.y, 5, 0, Math.PI * 2);
    ctx.fill();
  });

  ctx.fillStyle = "#687385";
  ctx.font = "22px system-ui";
  ctx.fillText(formatMetric(max, metricKey), pad, 26);
  ctx.fillText(formatMetric(min, metricKey), pad, height - 8);
}

function render() {
  const latest = dashboardRow();
  els.currentWeight.textContent = latest?.bodyWeight ? latest.bodyWeight.toFixed(1) : "--";
  els.todayAmBloodPressure.textContent = latest?.amBpSystolic && latest?.amBpDiastolic ? `${latest.amBpSystolic}/${latest.amBpDiastolic}` : "--";
  els.todayPmBloodPressure.textContent = latest?.pmBpSystolic && latest?.pmBpDiastolic ? `${latest.pmBpSystolic}/${latest.pmBpDiastolic}` : "--";
  els.todayAmHeartRate.textContent = latest?.amHeartRate ? formatMetric(latest.amHeartRate, "amHeartRate") : "--";
  els.todayPmHeartRate.textContent = latest?.pmHeartRate ? formatMetric(latest.pmHeartRate, "pmHeartRate") : "--";
  els.todayAmGlucose.textContent = latest?.amGlucose ? formatMetric(latest.amGlucose, "amGlucose") : "--";
  els.todayPmGlucose.textContent = latest?.pmGlucose ? formatMetric(latest.pmGlucose, "pmGlucose") : "--";
  els.todayCalories.textContent = latest?.calories ? formatMetric(latest.calories, "calories") : "--";
  els.todayProtein.textContent = latest?.protein ? formatMetric(latest.protein, "protein") : "--";
  els.todaySteps.textContent = latest?.steps ? formatMetric(latest.steps, "steps") : "--";
  els.lastUpdated.textContent = latest ? `Showing: ${new Date(`${latest.date}T12:00:00`).toLocaleDateString()}` : "No entries loaded yet.";
  renderMacroProgress(els.macroProgressList, latest || {});
  renderAveragesTable();
  els.entryList.innerHTML = rows
    .slice(-7)
    .reverse()
    .map((row) => `
      <article class="entry">
        <div>
          <strong>${new Date(`${row.date}T12:00:00`).toLocaleDateString(undefined, { month: "short", day: "numeric" })}</strong>
          <span class="entry-meta">${row.workout || "No workout logged"}</span>
          <div class="entry-badges">
            <span>${formatMetric(row.bodyWeight, "bodyWeight")}</span>
            <span>AM BP ${row.amBpSystolic && row.amBpDiastolic ? `${row.amBpSystolic}/${row.amBpDiastolic}` : "--"}</span>
            <span>PM BP ${row.pmBpSystolic && row.pmBpDiastolic ? `${row.pmBpSystolic}/${row.pmBpDiastolic}` : "--"}</span>
            <span>AM HR ${formatMetric(row.amHeartRate, "amHeartRate")}</span>
            <span>PM HR ${formatMetric(row.pmHeartRate, "pmHeartRate")}</span>
            <span>AM Glucose ${formatMetric(row.amGlucose, "amGlucose")}</span>
            <span>PM Glucose ${formatMetric(row.pmGlucose, "pmGlucose")}</span>
            <span>${formatMetric(row.calories, "calories")} cal</span>
            <span>${formatMetric(row.protein, "protein")} protein</span>
          </div>
        </div>
      </article>
    `)
    .join("") || `<p class="muted">No Daily Log entries loaded yet.</p>`;
  els.stagedList.innerHTML = stagedRows.length
    ? stagedRows
      .slice()
      .reverse()
      .map((row) => `
        <article class="entry">
          <div>
            <strong>${new Date(`${row.date}T12:00:00`).toLocaleDateString(undefined, { month: "short", day: "numeric" })}</strong>
            <span class="entry-meta">${row.meals?.length ? `${row.meals.length} meals/snacks` : row.workout || "Staged entry"}</span>
            <div class="entry-badges">
              <span>${formatMetric(row.bodyWeight, "bodyWeight")}</span>
              <span>AM BP ${row.amBpSystolic && row.amBpDiastolic ? `${row.amBpSystolic}/${row.amBpDiastolic}` : "--"}</span>
              <span>PM BP ${row.pmBpSystolic && row.pmBpDiastolic ? `${row.pmBpSystolic}/${row.pmBpDiastolic}` : "--"}</span>
              <span>AM HR ${formatMetric(row.amHeartRate, "amHeartRate")}</span>
              <span>PM HR ${formatMetric(row.pmHeartRate, "pmHeartRate")}</span>
              <span>AM Glucose ${formatMetric(row.amGlucose, "amGlucose")}</span>
              <span>PM Glucose ${formatMetric(row.pmGlucose, "pmGlucose")}</span>
              <span>${formatMetric(row.calories, "calories")} cal</span>
              <span>${formatMetric(row.protein, "protein")} protein</span>
            </div>
          </div>
        </article>
      `)
      .join("")
    : `<p class="muted">No staged entries yet.</p>`;
  drawChart();
}

function setActiveView(viewId) {
  els.views.forEach((view) => {
    view.hidden = view.id !== viewId;
  });
  els.tabButtons.forEach((button) => {
    button.classList.toggle("is-active", button.dataset.view === viewId);
  });
  if (viewId === "dashboardView") drawChart();
}

function formRow() {
  const data = new FormData(els.logForm);
  const userNotes = String(data.get("notes") || "").trim();
  const meals = enteredMeals();
  const totals = mealTotals(meals);

  return {
    date: data.get("date") || todayString(),
    bodyWeight: toNumber(data.get("bodyWeight")),
    calories: totals.calories || null,
    protein: totals.protein || null,
    carbs: totals.carbs || null,
    fats: totals.fats || null,
    workout: String(data.get("workout") || "").trim(),
    steps: toNumber(data.get("steps")),
    amBpSystolic: toNumber(data.get("amBpSystolic")),
    amBpDiastolic: toNumber(data.get("amBpDiastolic")),
    amHeartRate: toNumber(data.get("amHeartRate")),
    amGlucose: toNumber(data.get("amGlucose")),
    pmBpSystolic: toNumber(data.get("pmBpSystolic")),
    pmBpDiastolic: toNumber(data.get("pmBpDiastolic")),
    pmHeartRate: toNumber(data.get("pmHeartRate")),
    pmGlucose: toNumber(data.get("pmGlucose")),
    userNotes,
    notes: composeNotes(userNotes, meals),
    meals,
  };
}

function preferNewValue(newValue, oldValue) {
  return newValue ?? oldValue ?? null;
}

function mergeDailyEntry(existing, entry) {
  const meals = [...(existing?.meals || []), ...(entry.meals || [])];
  const mealOnlyTotals = mealTotals(meals);
  const existingHasMealDetails = Boolean(existing?.meals?.length);
  const baseTotals = existing?.baseTotals || (existing && !existingHasMealDetails
    ? {
      calories: existing.calories || 0,
      protein: existing.protein || 0,
      carbs: existing.carbs || 0,
      fats: existing.fats || 0,
    }
    : { calories: 0, protein: 0, carbs: 0, fats: 0 });
  const totals = {
    calories: baseTotals.calories + mealOnlyTotals.calories,
    protein: baseTotals.protein + mealOnlyTotals.protein,
    carbs: baseTotals.carbs + mealOnlyTotals.carbs,
    fats: baseTotals.fats + mealOnlyTotals.fats,
  };
  const notes = [existing?.userNotes, entry.userNotes]
    .filter(Boolean)
    .filter((note, index, all) => all.indexOf(note) === index)
    .join(" | ");

  return {
    date: entry.date,
    bodyWeight: preferNewValue(entry.bodyWeight, existing?.bodyWeight),
    calories: totals.calories || null,
    protein: totals.protein || null,
    carbs: totals.carbs || null,
    fats: totals.fats || null,
    workout: entry.workout || existing?.workout || "",
    steps: preferNewValue(entry.steps, existing?.steps),
    amBpSystolic: preferNewValue(entry.amBpSystolic, existing?.amBpSystolic),
    amBpDiastolic: preferNewValue(entry.amBpDiastolic, existing?.amBpDiastolic),
    amHeartRate: preferNewValue(entry.amHeartRate, existing?.amHeartRate),
    amGlucose: preferNewValue(entry.amGlucose, existing?.amGlucose),
    pmBpSystolic: preferNewValue(entry.pmBpSystolic, existing?.pmBpSystolic),
    pmBpDiastolic: preferNewValue(entry.pmBpDiastolic, existing?.pmBpDiastolic),
    pmHeartRate: preferNewValue(entry.pmHeartRate, existing?.pmHeartRate),
    pmGlucose: preferNewValue(entry.pmGlucose, existing?.pmGlucose),
    userNotes: notes,
    notes: composeNotes(notes, meals),
    meals,
    baseTotals,
  };
}

function clearMealInputs() {
  resetMeals();
  renderMeals();
}

function clearLogForm() {
  els.logForm.reset();
  els.logDate.value = todayString();
  resetMeals();
  renderMeals();
}

async function loadRows() {
  const source = localStorage.getItem(SOURCE_KEY) || DEFAULT_SOURCE;
  els.sheetUrl.value = source;
  els.syncStatus.textContent = "Syncing";

  try {
    const response = await fetch(source, { cache: "no-store" });
    if (!response.ok) throw new Error(`Sheet returned ${response.status}`);
    const csv = await response.text();
    const parsed = rowsFromCsv(csv);
    if (!parsed.length) throw new Error("No dated rows found");
    sheetRows = parsed;
    els.syncStatus.textContent = "Synced";
  } catch (error) {
    sheetRows = [];
    els.syncStatus.textContent = "Needs sheet";
    els.lastUpdated.textContent = "Publish the Daily Log tab to load entries.";
  }

  stagedRows = loadStagedRows();
  mergeRows();
  render();
}

els.tabButtons.forEach((button) => {
  button.addEventListener("click", () => setActiveView(button.dataset.view));
});
els.refreshButton.addEventListener("click", () => loadRows());
els.saveSourceButton.addEventListener("click", () => {
  localStorage.setItem(SOURCE_KEY, els.sheetUrl.value.trim() || DEFAULT_SOURCE);
  loadRows();
});
els.saveMacroTargetsButton.addEventListener("click", () => {
  macroTargets = macroTargetsFromInputs();
  saveMacroTargets();
  populateMacroTargetInputs();
  renderMealTotals();
  render();
});
els.resetMacroTargetsButton.addEventListener("click", () => {
  macroTargets = { ...DEFAULT_MACRO_TARGETS };
  saveMacroTargets();
  populateMacroTargetInputs();
  renderMealTotals();
  render();
});
els.todayButton.addEventListener("click", () => {
  els.logDate.value = todayString();
});
els.clearLogButton.addEventListener("click", clearLogForm);
els.addMealButton.addEventListener("click", () => {
  mealRows.push(createMeal(`Meal ${mealRows.length + 1}`));
  renderMeals();
});
els.mealList.addEventListener("input", (event) => {
  const card = event.target.closest(".meal-card");
  const field = event.target.dataset.field;
  if (!card || !field) return;
  const meal = mealRows.find((item) => item.id === card.dataset.mealId);
  if (!meal) return;
  meal[field] = field === "name" ? event.target.value : toNumber(event.target.value);
  renderMealTotals();
});
els.mealList.addEventListener("click", (event) => {
  if (event.target.dataset.action !== "remove-meal") return;
  const card = event.target.closest(".meal-card");
  mealRows = mealRows.filter((meal) => meal.id !== card.dataset.mealId);
  if (!mealRows.length) mealRows.push(createMeal());
  renderMeals();
});
els.logForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const entry = formRow();
  const existing = findExistingDay(entry.date);
  const merged = mergeDailyEntry(existing, entry);
  stagedRows = [...stagedRows.filter((row) => row.date !== entry.date), merged].sort((a, b) => a.date.localeCompare(b.date));
  saveStagedRows();
  els.csvOutput.value = rowToCsv(merged);
  mergeRows();
  render();
  clearMealInputs();
});
els.copyRowButton.addEventListener("click", async () => {
  if (!els.csvOutput.value) {
    const entry = formRow();
    const existing = findExistingDay(entry.date);
    els.csvOutput.value = rowToCsv(mergeDailyEntry(existing, entry));
  }
  const rowText = els.csvOutput.value;
  els.csvOutput.value = rowText;
  if (navigator.clipboard) {
    await navigator.clipboard.writeText(rowText);
  }
});
els.clearStagedButton.addEventListener("click", () => {
  stagedRows = [];
  saveStagedRows();
  mergeRows();
  render();
});

window.addEventListener("beforeinstallprompt", (event) => {
  event.preventDefault();
  deferredPrompt = event;
  els.installButton.hidden = false;
});

els.installButton.addEventListener("click", async () => {
  if (!deferredPrompt) return;
  deferredPrompt.prompt();
  await deferredPrompt.userChoice;
  deferredPrompt = null;
  els.installButton.hidden = true;
});

if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("service-worker.js");
}

clearLogForm();
populateMacroTargetInputs();
loadRows();
