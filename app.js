// UI wiring: reads inputs, calls sleep.js, renders results and charts.

const tabs = [document.getElementById('tab-wake'), document.getElementById('tab-now')];
const panels = {
  'tab-wake': document.getElementById('panel-wake'),
  'tab-now': document.getElementById('panel-now'),
};
const wakeInput = document.getElementById('wake-time');
const bedNowButton = document.getElementById('bed-now');
const use24hInput = document.getElementById('use-24h');
const fallAsleepInput = document.getElementById('fall-asleep');
const resultsHeading = document.getElementById('results-heading');
const resultsNote = document.getElementById('results-note');
const resultsList = document.getElementById('results');
const nightSection = document.getElementById('night');
const nightSummary = document.getElementById('night-summary');
const nightChart = document.getElementById('night-chart');
const cycleChart = document.getElementById('cycle-chart');
const glossary = document.getElementById('glossary');

const TAGS = { good: 'Recommended', okay: 'A bit short', short: 'Short' };
const MAX_CYCLES = Math.max(...CYCLE_OPTIONS);

let mode = 'wake';
let bedtimeNow = null; // minutes; set when "I'm going to bed now" is pressed
let selectedCycles = 5;
let currentNights = []; // what's on screen: [{ bed, wake, cycles, sleepMinutes }]

function nowInMinutes() {
  const now = new Date();
  return now.getHours() * 60 + now.getMinutes();
}

function round1(number) {
  return Math.round(number * 10) / 10;
}

// Smooth curve through points; control points stay level with each point,
// so the line never overshoots above or below them.
function smoothPath(points) {
  return points
    .map(([x, y], i) => {
      if (i === 0) return `M${x} ${y}`;
      const [px, py] = points[i - 1];
      const half = round1((x - px) / 2);
      return `C${round1(px + half)} ${py},${round1(x - half)} ${y},${x} ${y}`;
    })
    .join(' ');
}

function svgText(x, y, text, className, anchor = 'start') {
  return `<text x="${x}" y="${y}" class="${className}" text-anchor="${anchor}">${text}</text>`;
}

function selectTab(tab) {
  for (const t of tabs) {
    const selected = t === tab;
    t.setAttribute('aria-selected', String(selected));
    t.tabIndex = selected ? 0 : -1;
    panels[t.id].hidden = !selected;
  }
  mode = tab.id === 'tab-wake' ? 'wake' : 'now';
  render();
}

function renderCard(suggestion, use24h) {
  const li = document.createElement('li');
  li.className = `result result--${suggestion.rating}`;

  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'card';
  button.dataset.cycles = suggestion.cycles;
  button.setAttribute('aria-pressed', String(suggestion.cycles === selectedCycles));

  const time = document.createElement('span');
  time.className = 'card-time';
  time.textContent = formatTime(suggestion.time, use24h);

  const dots = document.createElement('span');
  dots.className = 'dots';
  dots.setAttribute('aria-hidden', 'true');
  for (let i = 0; i < MAX_CYCLES; i++) {
    const dot = document.createElement('span');
    dot.className = i < suggestion.cycles ? 'dot dot--on' : 'dot';
    dots.append(dot);
  }

  const detail = document.createElement('span');
  detail.className = 'card-detail';
  detail.textContent = `${suggestion.cycles} cycles · ${formatDuration(suggestion.sleepMinutes)} of sleep`;

  const bar = document.createElement('span');
  bar.className = 'bar';
  bar.setAttribute('aria-hidden', 'true');
  const fill = document.createElement('span');
  fill.style.width = `${(suggestion.cycles / MAX_CYCLES) * 100}%`;
  bar.append(fill);

  const tag = document.createElement('span');
  tag.className = 'card-tag';
  tag.textContent = TAGS[suggestion.rating];

  button.append(time, dots, detail, bar, tag);

  const info = document.createElement('a');
  info.href = '#term-cycle';
  info.className = 'info';
  info.textContent = 'ⓘ';
  info.setAttribute('aria-label', 'What is a sleep cycle?');

  li.append(button, info);
  return li;
}

function renderNightChart(night, fallAsleep, use24h) {
  const width = Math.max(280, Math.round(nightChart.clientWidth || 520));
  const height = 200;
  const pad = { left: 14, right: 14, top: 40, bottom: 34 };
  const plotWidth = width - pad.left - pad.right;
  const plotHeight = height - pad.top - pad.bottom;
  const baseline = pad.top + plotHeight;

  const shape = nightShape(night.cycles, fallAsleep);
  const totalMinutes = shape[shape.length - 1].minute;
  const x = (minute) => round1(pad.left + (minute / totalMinutes) * plotWidth);
  const y = (depth) => round1(pad.top + depth * plotHeight);
  const points = shape.map((p) => [x(p.minute), y(p.depth)]);
  const line = smoothPath(points);
  const [endX, endY] = points[points.length - 1];

  let grid = '';
  const cycleWidth = (CYCLE_MINUTES / totalMinutes) * plotWidth;
  for (let i = 0; i < night.cycles; i++) {
    const start = x(fallAsleep + i * CYCLE_MINUTES);
    if (i > 0) grid += `<line x1="${start}" y1="${pad.top - 8}" x2="${start}" y2="${baseline}" class="chart-grid" />`;
    const label = cycleWidth >= 56 ? `Cycle ${i + 1}` : `${i + 1}`;
    grid += svgText(round1(start + cycleWidth / 2), height - 10, label, 'chart-label', 'middle');
  }

  const dots = shape
    .map((p, i) => (p.stage === 'deep' || p.stage === 'rem')
      ? `<circle cx="${points[i][0]}" cy="${points[i][1]}" r="4.5" class="chart-dot chart-dot--${p.stage}" />`
      : '')
    .join('');

  nightChart.setAttribute('viewBox', `0 0 ${width} ${height}`);
  nightChart.setAttribute('aria-label',
    `Illustration of ${night.cycles} sleep cycles from ${formatTime(night.bed, use24h)} to ${formatTime(night.wake, use24h)}.`);
  nightChart.innerHTML = [
    grid,
    `<path d="${line} L${endX} ${baseline} L${points[0][0]} ${baseline} Z" class="chart-area" />`,
    `<path d="${line}" class="chart-line" />`,
    dots,
    `<circle cx="${endX}" cy="${endY}" r="7" class="chart-alarm" />`,
    `<circle cx="${endX}" cy="${endY}" r="3" class="chart-alarm-core" />`,
    svgText(pad.left, 16, `${formatTime(night.bed, use24h)} bed`, 'chart-label'),
    svgText(width - pad.right, 16, `${formatTime(night.wake, use24h)} alarm`, 'chart-label chart-label--alarm', 'end'),
  ].join('');

  nightSummary.textContent =
    `${night.cycles} cycles · ${formatDuration(night.sleepMinutes)} of sleep · you wake in light sleep`;
}

// One cycle for the glossary, drawn once.
function renderCycleChart() {
  const width = 320;
  const pad = { left: 16, right: 16, top: 26, bottom: 30 };
  const plotWidth = width - pad.left - pad.right;
  const plotHeight = 150 - pad.top - pad.bottom;
  // Drop the "awake" start; end back in light sleep, where the next cycle begins.
  const shape = nightShape(1, 0).slice(1, -1);
  shape.push({ minute: CYCLE_MINUTES, depth: DEPTH.light, stage: 'light' });
  const x = (minute) => round1(pad.left + (minute / CYCLE_MINUTES) * plotWidth);
  const y = (depth) => round1(pad.top + ((depth - DEPTH.rem) / (DEPTH.deep - DEPTH.rem)) * plotHeight);
  const points = shape.map((p) => [x(p.minute), y(p.depth)]);
  const line = smoothPath(points);
  const baseline = pad.top + plotHeight;
  const [deepX, deepY] = points[1];
  const [remX, remY] = points[3];

  cycleChart.innerHTML = [
    `<path d="${line} L${points.at(-1)[0]} ${baseline} L${points[0][0]} ${baseline} Z" class="chart-area" />`,
    `<path d="${line}" class="chart-line" />`,
    `<circle cx="${deepX}" cy="${deepY}" r="4.5" class="chart-dot chart-dot--deep" />`,
    `<circle cx="${remX}" cy="${remY}" r="4.5" class="chart-dot chart-dot--rem" />`,
    svgText(points[0][0], points[0][1] - 10, 'Light', 'chart-label'),
    svgText(deepX, deepY + 22, 'Deep', 'chart-label', 'middle'),
    svgText(points[2][0], points[2][1] - 10, 'Light', 'chart-label', 'middle'),
    svgText(remX, remY - 10, 'REM', 'chart-label', 'middle'),
  ].join('');
}

function showResults(heading, note, nights) {
  const use24h = use24hInput.checked;
  currentNights = nights;
  resultsHeading.textContent = heading;
  resultsNote.textContent = note;
  resultsList.replaceChildren(...nights.map((n) => renderCard(n, use24h)));
  updateNight();
}

function updateNight() {
  const night = currentNights.find((n) => n.cycles === selectedCycles);
  nightSection.hidden = !night;
  if (night) renderNightChart(night, clampFallAsleep(fallAsleepInput.value), use24hInput.checked);
}

function selectCycles(cycles) {
  selectedCycles = cycles;
  for (const card of resultsList.querySelectorAll('.card')) {
    card.setAttribute('aria-pressed', String(Number(card.dataset.cycles) === cycles));
  }
  updateNight();
}

function render() {
  const fallAsleep = clampFallAsleep(fallAsleepInput.value);
  const use24h = use24hInput.checked;
  const tapHint = 'Tap a time to see your night below.';

  if (mode === 'wake') {
    const heading = 'Go to bed at one of these times';
    const wake = parseTime(wakeInput.value);
    if (wake === null) {
      showResults(heading, 'Enter a wake-up time to see bedtimes.', []);
      return;
    }
    showResults(
      heading,
      `To wake up at ${formatTime(wake, use24h)}. Includes ${fallAsleep} minutes to fall asleep. ${tapHint}`,
      bedtimesFor(wake, fallAsleep).map((s) => ({ ...s, bed: s.time, wake }))
    );
    return;
  }

  const heading = 'Set your alarm for one of these times';
  if (bedtimeNow === null) {
    showResults(heading, 'Press "I\'m going to bed now" to see wake-up times.', []);
    return;
  }
  showResults(
    heading,
    `Going to bed at ${formatTime(bedtimeNow, use24h)}. Includes ${fallAsleep} minutes to fall asleep. ${tapHint}`,
    wakeTimesFor(bedtimeNow, fallAsleep).map((s) => ({ ...s, bed: bedtimeNow, wake: s.time }))
  );
}

for (const tab of tabs) {
  tab.addEventListener('click', () => selectTab(tab));
  tab.addEventListener('keydown', (event) => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    const other = tabs[(tabs.indexOf(tab) + 1) % tabs.length];
    other.focus();
    selectTab(other);
  });
}

bedNowButton.addEventListener('click', () => {
  bedtimeNow = nowInMinutes();
  render();
});

wakeInput.addEventListener('input', render);
use24hInput.addEventListener('change', render);
fallAsleepInput.addEventListener('input', render);
// Show the cleaned-up value once the user leaves the field (e.g. 45 -> 30).
fallAsleepInput.addEventListener('change', () => {
  fallAsleepInput.value = clampFallAsleep(fallAsleepInput.value);
  render();
});

resultsList.addEventListener('click', (event) => {
  const card = event.target.closest('.card');
  if (card) selectCycles(Number(card.dataset.cycles));
  // Open the glossary before the ⓘ link scrolls to it.
  if (event.target.closest('.info')) glossary.open = true;
});

// The night chart is drawn at its real pixel width, so redraw when that changes.
let lastChartWidth = 0;
window.addEventListener('resize', () => {
  if (nightSection.hidden || nightChart.clientWidth === lastChartWidth) return;
  lastChartWidth = nightChart.clientWidth;
  updateNight();
});

renderCycleChart();
render();
