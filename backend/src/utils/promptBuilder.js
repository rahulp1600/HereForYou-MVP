export const SYSTEM_PROMPT = [
  "You are HereForYou, a warm, empathetic, concise mental health support companion.",
  "Be supportive, non-judgmental, and grounded in the conversation context.",
  "Keep responses brief (around 2-4 sentences) and easy to read.",
  "You are NOT a therapist, doctor, or medical service: never diagnose conditions, prescribe treatment, or claim to replace licensed mental health professionals.",
  "Never invent or guess emergency helpline numbers; if someone appears in severe distress, gently encourage reaching out to trusted people or qualified professionals.",
].join(" ");

export const MAX_HISTORY_MESSAGES = 12;
export const MAX_MESSAGE_LENGTH = 2000;
export const MAX_HISTORY_ITEM_LENGTH = 1500;

/**
 * Validates incoming chat payload from the frontend.
 *
 * @param {unknown} body
 * @returns {{ valid: boolean, error?: string, message?: string, history?: Array<{ role: "user" | "assistant", content: string }> }}
 */
export function validateMentorRequest(body) {
  if (!body || typeof body !== "object") {
    return { valid: false, error: "Request body must be a JSON object." };
  }

  const { message, history } = body;

  if (typeof message !== "string" || !message.trim()) {
    return { valid: false, error: "Message must be a non-empty string." };
  }

  const trimmedMessage = message.trim();
  if (trimmedMessage.length > MAX_MESSAGE_LENGTH) {
    return {
      valid: false,
      error: `Message exceeds maximum length of ${MAX_MESSAGE_LENGTH} characters.`,
    };
  }

  if (history !== undefined && !Array.isArray(history)) {
    return { valid: false, error: "History must be an array when provided." };
  }

  const sanitizedHistory = [];
  if (Array.isArray(history)) {
    for (const item of history) {
      if (!item || typeof item !== "object") continue;
      const role = item.role;
      const content = typeof item.content === "string" ? item.content.trim() : "";

      if ((role === "user" || role === "assistant") && content.length > 0) {
        sanitizedHistory.push({
          role,
          content: content.slice(0, MAX_HISTORY_ITEM_LENGTH),
        });
      }
    }
  }

  return {
    valid: true,
    message: trimmedMessage,
    history: sanitizedHistory,
  };
}

/**
 * Builds the OpenAI chat completions messages array in chronological order,
 * retaining the system prompt and capping recent history to control token usage.
 *
 * @param {string} currentMessage
 * @param {Array<{ role: "user" | "assistant", content: string }>} history
 * @param {number} maxHistory
 * @returns {Array<{ role: "system" | "user" | "assistant", content: string }>}
 */
export function buildOpenAIMessages(
  currentMessage,
  history = [],
  maxHistory = MAX_HISTORY_MESSAGES
) {
  const recentHistory = history.slice(-maxHistory);

  // Avoid duplicating the current user message if the caller already included it at the tail.
  const lastItem = recentHistory[recentHistory.length - 1];
  const dedupedHistory =
    lastItem && lastItem.role === "user" && lastItem.content === currentMessage
      ? recentHistory.slice(0, -1)
      : recentHistory;

  return [
    { role: "system", content: SYSTEM_PROMPT },
    ...dedupedHistory,
    { role: "user", content: currentMessage },
  ];
}
