const API_BASE_URL =
  import.meta.env.VITE_API_URL || "http://localhost:5000";

const MAX_CONTEXT_MESSAGES = 12;

export function formatHistoryForApi(messages = []) {
  return messages
    .filter(
      (msg) =>
        msg &&
        typeof msg.text === "string" &&
        msg.text.trim().length > 0 &&
        !msg.isSafetyGuidance
    )
    .slice(-MAX_CONTEXT_MESSAGES)
    .map((msg) => ({
      role: msg.from === "You" ? "user" : "assistant",
      content: msg.text.trim(),
    }));
}

export async function sendMessageToMentor({ message, historyMessages = [] }) {
  const history = formatHistoryForApi(historyMessages);

  const response = await fetch(`${API_BASE_URL}/api/mentor`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ message, history }),
  });

  let payload = null;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }

  if (!response.ok) {
    throw new Error(
      payload?.error || `Request failed with status ${response.status}`
    );
  }

  return {
    reply: payload.reply,
    crisisDetected: Boolean(payload.crisisDetected),
    safetyResources: payload.safetyResources || [],
  };
}
