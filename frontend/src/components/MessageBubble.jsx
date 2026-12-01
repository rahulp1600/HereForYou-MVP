import React from "react";

function formatTimestamp(timestamp) {
  if (!timestamp || typeof timestamp.toDate !== "function") return "";
  try {
    return timestamp.toDate().toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return "";
  }
}

function MessageBubble({ from, text, timestamp, isSafetyGuidance = false }) {
  const isUser = from === "You";
  const timeLabel = formatTimestamp(timestamp);

  return (
    <div
      className={`message-row ${isUser ? "message-row-user" : "message-row-ai"}`}
    >
      <div
        className={`message-bubble ${
          isUser
            ? "message-bubble-user"
            : isSafetyGuidance
              ? "message-bubble-safety"
              : "message-bubble-ai"
        }`}
        aria-label={`${isUser ? "You" : "HereForYou AI"} said`}
      >
        {isSafetyGuidance && (
          <div className="safety-pill">Support & Crisis Guidance</div>
        )}
        <div className="message-text">{text}</div>
        {timeLabel && <div className="message-time">{timeLabel}</div>}
      </div>
    </div>
  );
}

export default MessageBubble;
