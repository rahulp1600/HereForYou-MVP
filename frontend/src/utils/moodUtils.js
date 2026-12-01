export const MOOD_OPTIONS = [
  { id: "great", label: "Great", emoji: "😄", score: 5, color: "#2e7d32", bg: "#e8f5e9" },
  { id: "okay", label: "Okay", emoji: "😊", score: 4, color: "#4f5bd5", bg: "#eef2ff" },
  { id: "tired", label: "Tired", emoji: "😴", score: 3, color: "#6a1b9a", bg: "#f3e5f5" },
  { id: "low", label: "Low", emoji: "😟", score: 2, color: "#b26a00", bg: "#fff8e1" },
  { id: "anxious", label: "Anxious", emoji: "😰", score: 1, color: "#c62828", bg: "#ffebee" },
];

export function getMoodMeta(moodId) {
  return (
    MOOD_OPTIONS.find((m) => m.id === moodId) || {
      id: "okay",
      label: "Okay",
      emoji: "🙂",
      score: 4,
      color: "#4f5bd5",
      bg: "#eef2ff",
    }
  );
}

/**
 * Formats a Date into YYYY-MM-DD using the user's local calendar date
 * so check-ins do not shift across day boundaries due to UTC offsets.
 */
export function getLocalDateKey(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function addDaysToDateKey(dateKey, deltaDays) {
  const [y, m, d] = dateKey.split("-").map(Number);
  const dt = new Date(y, m - 1, d + deltaDays);
  return getLocalDateKey(dt);
}

/**
 * Computes current and longest daily check-in streaks from real recorded dates.
 * Deduplicates by dateKey so updating or re-checking in on the same day never
 * artificially inflates the streak.
 *
 * @param {Array<{ dateKey: string }>} entries
 * @param {Date} todayDate
 */
export function calculateMoodStreak(entries = [], todayDate = new Date()) {
  const uniqueDates = Array.from(
    new Set(
      entries
        .map((entry) => entry?.dateKey)
        .filter((key) => typeof key === "string" && /^\d{4}-\d{2}-\d{2}$/.test(key))
    )
  ).sort();

  const dateSet = new Set(uniqueDates);
  const todayKey = getLocalDateKey(todayDate);
  const yesterdayKey = addDaysToDateKey(todayKey, -1);
  const loggedToday = dateSet.has(todayKey);

  let currentStreak = 0;
  let cursor = loggedToday ? todayKey : dateSet.has(yesterdayKey) ? yesterdayKey : null;

  while (cursor && dateSet.has(cursor)) {
    currentStreak += 1;
    cursor = addDaysToDateKey(cursor, -1);
  }

  let longestStreak = 0;
  let run = 0;
  let prev = null;
  for (const key of uniqueDates) {
    if (prev && addDaysToDateKey(prev, 1) === key) {
      run += 1;
    } else {
      run = 1;
    }
    if (run > longestStreak) longestStreak = run;
    prev = key;
  }

  return {
    currentStreak,
    longestStreak,
    loggedToday,
    totalDaysLogged: uniqueDates.length,
  };
}

/**
 * Builds a 7-day rolling overview ending today, matching each day to its recorded mood.
 */
export function buildWeeklyMoodOverview(entries = [], todayDate = new Date()) {
  const byDate = new Map();
  for (const entry of entries) {
    if (entry?.dateKey) {
      byDate.set(entry.dateKey, entry);
    }
  }

  const todayKey = getLocalDateKey(todayDate);
  const days = [];
  for (let offset = -6; offset <= 0; offset += 1) {
    const key = addDaysToDateKey(todayKey, offset);
    const [y, m, d] = key.split("-").map(Number);
    const dt = new Date(y, m - 1, d);
    const weekday = dt.toLocaleDateString("en-US", { weekday: "short" });
    const entry = byDate.get(key) || null;
    days.push({
      dateKey: key,
      weekday,
      isToday: offset === 0,
      entry,
      meta: entry ? getMoodMeta(entry.moodId) : null,
    });
  }
  return days;
}
