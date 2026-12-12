// Pure sleep-cycle math. No DOM access.
// All times are minutes since midnight (0–1439).

const CYCLE_MINUTES = 90;
const DEFAULT_FALL_ASLEEP_MINUTES = 15;
const MIN_FALL_ASLEEP_MINUTES = 5;
const MAX_FALL_ASLEEP_MINUTES = 30;
const CYCLE_OPTIONS = [3, 4, 5, 6];
const MINUTES_PER_DAY = 24 * 60;

function wrapMinutes(minutes) {
  return ((minutes % MINUTES_PER_DAY) + MINUTES_PER_DAY) % MINUTES_PER_DAY;
}

// Parses "HH:MM" (the value a time input gives). Returns null if invalid.
function parseTime(value) {
  const match = /^(\d{2}):(\d{2})$/.exec(value);
  if (!match) return null;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (hours > 23 || minutes > 59) return null;
  return hours * 60 + minutes;
}

function formatTime(minutes, use24h) {
  const wrapped = wrapMinutes(minutes);
  const hours = Math.floor(wrapped / 60);
  const mm = String(wrapped % 60).padStart(2, '0');
  if (use24h) return `${String(hours).padStart(2, '0')}:${mm}`;
  const period = hours < 12 ? 'AM' : 'PM';
  return `${hours % 12 || 12}:${mm} ${period}`;
}

function formatDuration(minutes) {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return rest ? `${hours} h ${rest} min` : `${hours} h`;
}

// Turns any user input into a whole number of minutes in the allowed range.
function clampFallAsleep(value) {
  const number = Math.round(Number(value));
  if (value === '' || !Number.isFinite(number)) return DEFAULT_FALL_ASLEEP_MINUTES;
  return Math.min(MAX_FALL_ASLEEP_MINUTES, Math.max(MIN_FALL_ASLEEP_MINUTES, number));
}

function rateCycles(cycles) {
  if (cycles >= 5) return 'good';
  if (cycles === 4) return 'okay';
  return 'short';
}

function makeSuggestion(time, cycles) {
  return {
    time: wrapMinutes(time),
    cycles,
    sleepMinutes: cycles * CYCLE_MINUTES,
    rating: rateCycles(cycles),
  };
}

// Bedtimes for a wake-up time, earliest bedtime (most sleep) first.
function bedtimesFor(wakeMinutes, fallAsleepMinutes = DEFAULT_FALL_ASLEEP_MINUTES) {
  return [...CYCLE_OPTIONS]
    .reverse()
    .map((cycles) => makeSuggestion(wakeMinutes - fallAsleepMinutes - cycles * CYCLE_MINUTES, cycles));
}

// Wake-up times for a bedtime, earliest first.
function wakeTimesFor(bedMinutes, fallAsleepMinutes = DEFAULT_FALL_ASLEEP_MINUTES) {
  return CYCLE_OPTIONS.map((cycles) =>
    makeSuggestion(bedMinutes + fallAsleepMinutes + cycles * CYCLE_MINUTES, cycles)
  );
}

// Relative sleep depth for the night chart: 0 = awake, 1 = deepest.
const DEPTH = { awake: 0, rem: 0.25, light: 0.5, deep: 1 };

// Key points of a typical night, for drawing. An illustration, not a measurement.
// Each point: { minute (since getting into bed), depth (0–1), stage }.
function nightShape(cycles, fallAsleepMinutes = DEFAULT_FALL_ASLEEP_MINUTES) {
  const points = [{ minute: 0, depth: DEPTH.awake, stage: 'awake' }];
  for (let i = 0; i < cycles; i++) {
    const start = fallAsleepMinutes + i * CYCLE_MINUTES;
    // Later in the night, deep sleep gets shallower and REM gets closer to waking.
    const deep = DEPTH.light + (DEPTH.deep - DEPTH.light) * Math.max(0.35, 1 - i * 0.16);
    const rem = DEPTH.light - (DEPTH.light - DEPTH.rem) * Math.min(1, 0.6 + i * 0.1);
    points.push(
      { minute: start, depth: DEPTH.light, stage: 'light' },
      { minute: start + CYCLE_MINUTES * 0.35, depth: deep, stage: 'deep' },
      { minute: start + CYCLE_MINUTES * 0.68, depth: DEPTH.light, stage: 'light' },
      { minute: start + CYCLE_MINUTES * 0.9, depth: rem, stage: 'rem' }
    );
  }
  points.push({ minute: fallAsleepMinutes + cycles * CYCLE_MINUTES, depth: DEPTH.awake, stage: 'awake' });
  return points;
}
