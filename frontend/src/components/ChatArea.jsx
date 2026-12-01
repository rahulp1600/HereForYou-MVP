import React, { useEffect, useRef, useState } from "react";
import MessageBubble from "./MessageBubble";
import { getMoodMeta } from "../utils/moodUtils";

const QUICK_MOOD_PROMPTS = [
  { id: "okay", label: "Okay", emoji: "😊" },
  { id: "low", label: "Low", emoji: "😟" },
  { id: "anxious", label: "Anxious", emoji: "😰" },
];

export default function ChatArea({
  conversationTitle,
  messages,
  loadingMessages,
  isAiTyping,
  error,
  onClearError,
  crisisBannerVisible,
  onDismissCrisisBanner,
  onOpenCrisis,
  todayMood,
  onSendMessage,
  onOpenMobileSidebar,
}) {
  const [input, setInput] = useState("");
  const messagesEndRef = useRef(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isAiTyping]);

  const avatarMeta = todayMood ? getMoodMeta(todayMood.moodId) : null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || isAiTyping) return;
    setInput("");
    await onSendMessage(trimmed);
  };

  const handleQuickMood = async (mood) => {
    if (isAiTyping) return;
    await onSendMessage(`I'm feeling ${mood.label.toLowerCase()} today.`);
  };

  return (
    <section className="chat-area" aria-label="Chat workspace">
      <header className="chat-header">
        <div className="chat-header-left">
          <button
            type="button"
            className="mobile-menu-btn"
            onClick={onOpenMobileSidebar}
            aria-label="Open conversations menu"
          >
            ☰
          </button>
          <div
            className="avatar-badge"
            style={
              avatarMeta
                ? { background: avatarMeta.bg, borderColor: avatarMeta.color }
                : undefined
            }
            title={
              avatarMeta
                ? `Synced with today's mood: ${avatarMeta.label}`
                : "HereForYou AI Companion"
            }
            aria-hidden="true"
          >
            {avatarMeta ? avatarMeta.emoji : "🙂"}
          </div>
          <div>
            <h2 className="chat-title">
              {conversationTitle || "HereForYou Companion"}
            </h2>
            <div className="chat-subtitle">
              {avatarMeta
                ? `Today's mood: ${avatarMeta.label} · Supportive, non-clinical AI`
                : "Supportive, non-clinical AI companion"}
            </div>
          </div>
        </div>

        <button
          type="button"
          className="crisis-header-btn"
          onClick={onOpenCrisis}
        >
          🚨 Crisis Help
        </button>
      </header>

      {crisisBannerVisible && (
        <div className="crisis-inline-banner" role="alert">
          <div>
            <strong>Support is available right now.</strong> If you are in
            distress or unsafe, please call{" "}
            <a href="tel:14416">Tele-MANAS (14416)</a>,{" "}
            <a href="tel:18005990019">KIRAN (1800-599-0019)</a>, or{" "}
            <a href="tel:112">112</a>.
          </div>
          <div className="crisis-banner-actions">
            <button
              type="button"
              className="crisis-banner-open"
              onClick={onOpenCrisis}
            >
              View Resources
            </button>
            <button
              type="button"
              className="crisis-banner-dismiss"
              onClick={onDismissCrisisBanner}
              aria-label="Dismiss crisis notice"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      {error && (
        <div className="error-banner chat-error" role="alert">
          <span>{error}</span>
          <button
            type="button"
            className="error-dismiss-btn"
            onClick={onClearError}
            aria-label="Dismiss error"
          >
            ✕
          </button>
        </div>
      )}

      <div className="quick-mood-bar">
        <span className="quick-mood-label">Quick check-in:</span>
        <div className="quick-mood-buttons">
          {QUICK_MOOD_PROMPTS.map((mood) => (
            <button
              key={mood.id}
              type="button"
              className="quick-mood-btn"
              disabled={isAiTyping}
              onClick={() => handleQuickMood(mood)}
            >
              {mood.emoji} {mood.label}
            </button>
          ))}
        </div>
      </div>

      <div className="messages-container" aria-live="polite">
        {loadingMessages ? (
          <div className="chat-empty-state">Loading conversation...</div>
        ) : messages.length === 0 ? (
          <div className="chat-empty-state">
            <div className="empty-emoji" aria-hidden="true">
              💬
            </div>
            <h3>Share what&apos;s on your mind</h3>
            <p>
              Your conversations are private to your account. Pick a quick
              check-in above or type a message below to begin.
            </p>
          </div>
        ) : (
          messages.map((m) => (
            <MessageBubble
              key={m.id}
              from={m.from}
              text={m.text}
              timestamp={m.timestamp}
              isSafetyGuidance={Boolean(m.isSafetyGuidance)}
            />
          ))
        )}

        {isAiTyping && (
          <div className="typing-indicator" aria-label="HereForYou AI is typing">
            <span className="typing-dot" />
            <span className="typing-dot" />
            <span className="typing-dot" />
            <span className="typing-text">HereForYou AI is thinking...</span>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      <form className="chat-input-bar" onSubmit={handleSubmit}>
        <label htmlFor="chat-message-input" className="sr-only">
          Type how you feel
        </label>
        <input
          id="chat-message-input"
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Type how you feel..."
          maxLength={2000}
          disabled={isAiTyping}
        />
        <button
          type="submit"
          className="send-btn"
          disabled={isAiTyping || !input.trim()}
        >
          Send
        </button>
      </form>
    </section>
  );
}
