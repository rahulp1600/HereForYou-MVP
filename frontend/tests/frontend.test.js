import test from "node:test";
import assert from "node:assert/strict";
import {
  buildWeeklyMoodOverview,
  calculateMoodStreak,
  getLocalDateKey,
} from "../src/utils/moodUtils.js";
import { detectCrisisRisk } from "../src/utils/crisisDetection.js";

test("calculateMoodStreak computes consecutive days and ignores same-day duplicates", () => {
  const today = new Date(2026, 11, 1, 10, 0, 0); // 2026-12-01 local
  const entries = [
    { dateKey: "2026-12-01", moodId: "okay" },
    { dateKey: "2026-12-01", moodId: "great" }, // duplicate same day
    { dateKey: "2026-11-30", moodId: "low" },
    { dateKey: "2026-11-29", moodId: "anxious" },
    { dateKey: "2026-11-25", moodId: "okay" },
  ];

  const stats = calculateMoodStreak(entries, today);
  assert.equal(stats.currentStreak, 3);
  assert.equal(stats.longestStreak, 3);
  assert.equal(stats.loggedToday, true);
  assert.equal(stats.totalDaysLogged, 4);
});

test("calculateMoodStreak preserves streak when yesterday was logged but today is pending", () => {
  const today = new Date(2026, 11, 1, 10, 0, 0); // 2026-12-01
  const entries = [
    { dateKey: "2026-11-30", moodId: "okay" },
    { dateKey: "2026-11-29", moodId: "okay" },
  ];

  const stats = calculateMoodStreak(entries, today);
  assert.equal(stats.currentStreak, 2);
  assert.equal(stats.loggedToday, false);
});

test("calculateMoodStreak resets current streak when both today and yesterday are missing", () => {
  const today = new Date(2026, 11, 1, 10, 0, 0);
  const entries = [
    { dateKey: "2026-11-28", moodId: "okay" },
    { dateKey: "2026-11-27", moodId: "great" },
    { dateKey: "2026-11-26", moodId: "low" },
  ];

  const stats = calculateMoodStreak(entries, today);
  assert.equal(stats.currentStreak, 0);
  assert.equal(stats.longestStreak, 3);
});

test("buildWeeklyMoodOverview returns 7 days ending today with matched moods", () => {
  const today = new Date(2026, 11, 1, 10, 0, 0);
  const todayKey = getLocalDateKey(today);
  const overview = buildWeeklyMoodOverview(
    [{ dateKey: todayKey, moodId: "great" }],
    today
  );

  assert.equal(overview.length, 7);
  assert.equal(overview[6].dateKey, todayKey);
  assert.equal(overview[6].isToday, true);
  assert.equal(overview[6].meta.id, "great");
  assert.equal(overview[0].entry, null);
});

test("detectCrisisRisk matches explicit phrases conservatively", () => {
  assert.equal(detectCrisisRisk("I feel like I want to die"), true);
  assert.equal(detectCrisisRisk("I am feeling anxious before exams"), false);
});
