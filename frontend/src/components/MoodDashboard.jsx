import React, { useMemo, useState } from "react";
import {
  MOOD_OPTIONS,
  buildWeeklyMoodOverview,
  calculateMoodStreak,
  getLocalDateKey,
  getMoodMeta,
} from "../utils/moodUtils";

export default function MoodDashboard({
  moodEntries,
  loading,
  error,
  onSaveMood,
}) {
  const [note, setNote] = useState("");
  const [savingMoodId, setSavingMoodId] = useState(null);
  const [saveMessage, setSaveMessage] = useState("");

  const todayKey = getLocalDateKey();
  const todayEntry = useMemo(
    () => moodEntries.find((entry) => entry.dateKey === todayKey) || null,
    [moodEntries, todayKey]
  );

  const streakStats = useMemo(
    () => calculateMoodStreak(moodEntries),
    [moodEntries]
  );

  const weeklyOverview = useMemo(
    () => buildWeeklyMoodOverview(moodEntries),
    [moodEntries]
  );

  const handleSelectMood = async (option) => {
    setSavingMoodId(option.id);
    setSaveMessage("");
    try {
      await onSaveMood(option, note);
      setNote("");
      setSaveMessage(
        todayEntry
          ? `Updated today's check-in to ${option.label}.`
          : `Checked in as ${option.label} for today!`
      );
    } catch {
      // Error surfaced via parent error prop
    } finally {
      setSavingMoodId(null);
    }
  };

  return (
    <section className="mood-dashboard" aria-labelledby="mood-heading">
      <div className="mood-header">
        <div>
          <h2 id="mood-heading">Daily Mood Check-In</h2>
          <p className="muted-text">
            Track how you feel each day. Re-selecting today updates today&apos;s
            entry without duplicating your streak.
          </p>
        </div>
        <div className="streak-cards">
          <div className="stat-pill">
            <span className="stat-value">🔥 {streakStats.currentStreak}d</span>
            <span className="stat-label">Current Streak</span>
          </div>
          <div className="stat-pill">
            <span className="stat-value">🏆 {streakStats.longestStreak}d</span>
            <span className="stat-label">Best Streak</span>
          </div>
          <div className="stat-pill">
            <span className="stat-value">📅 {streakStats.totalDaysLogged}</span>
            <span className="stat-label">Days Logged</span>
          </div>
        </div>
      </div>

      {error && (
        <div className="error-banner" role="alert">
          {error}
        </div>
      )}

      {saveMessage && (
        <div className="success-banner" role="status">
          {saveMessage}
        </div>
      )}

      <div className="mood-card">
        <div className="mood-card-title">
          {todayEntry
            ? `Today (${todayKey}): ${todayEntry.emoji} ${todayEntry.label}`
            : `How are you feeling today (${todayKey})?`}
        </div>

        <div className="mood-choices" role="group" aria-label="Select today's mood">
          {MOOD_OPTIONS.map((option) => {
            const isSelected = todayEntry?.moodId === option.id;
            const isSaving = savingMoodId === option.id;
            return (
              <button
                key={option.id}
                type="button"
                className={`mood-choice-btn ${isSelected ? "selected" : ""}`}
                style={{
                  borderColor: isSelected ? option.color : "#e2e6f3",
                  background: isSelected ? option.bg : "#ffffff",
                }}
                disabled={savingMoodId !== null}
                onClick={() => handleSelectMood(option)}
              >
                <span className="mood-choice-emoji" aria-hidden="true">
                  {option.emoji}
                </span>
                <span>{isSaving ? "Saving..." : option.label}</span>
              </button>
            );
          })}
        </div>

        <div className="form-field" style={{ marginTop: 12 }}>
          <label htmlFor="mood-note">Optional reflection note</label>
          <input
            id="mood-note"
            type="text"
            maxLength={240}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Add a brief note about today (saved when you pick a mood above)..."
          />
        </div>
      </div>

      <div className="mood-card">
        <h3 className="mood-card-title">Last 7 Days Overview</h3>
        <div className="weekly-grid">
          {weeklyOverview.map((day) => (
            <div
              key={day.dateKey}
              className={`weekly-day ${day.isToday ? "today" : ""}`}
              title={
                day.entry
                  ? `${day.dateKey}: ${day.meta.label}`
                  : `${day.dateKey}: No check-in`
              }
            >
              <span className="weekly-weekday">{day.weekday}</span>
              <div
                className="weekly-circle"
                style={{
                  background: day.meta ? day.meta.bg : "#f3f4f8",
                  borderColor: day.meta ? day.meta.color : "#dfe3ee",
                }}
              >
                {day.meta ? day.meta.emoji : "·"}
              </div>
              <span className="weekly-label">
                {day.meta ? day.meta.label : "—"}
              </span>
            </div>
          ))}
        </div>
      </div>

      <div className="mood-card">
        <h3 className="mood-card-title">Recent Mood History</h3>
        {loading ? (
          <p className="muted-text">Loading mood history...</p>
        ) : moodEntries.length === 0 ? (
          <p className="muted-text">
            No mood check-ins recorded yet. Select how you feel above to start
            your streak.
          </p>
        ) : (
          <ul className="mood-history-list">
            {moodEntries.slice(0, 14).map((entry) => {
              const meta = getMoodMeta(entry.moodId);
              return (
                <li key={entry.id || entry.dateKey} className="mood-history-item">
                  <div className="mood-history-left">
                    <span
                      className="mood-history-badge"
                      style={{ background: meta.bg, color: meta.color }}
                    >
                      {meta.emoji} {meta.label}
                    </span>
                    <span className="mood-history-date">{entry.dateKey}</span>
                  </div>
                  {entry.note && (
                    <span className="mood-history-note">{entry.note}</span>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </section>
  );
}
