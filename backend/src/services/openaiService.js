import axios from "axios";
import { buildOpenAIMessages } from "../utils/promptBuilder.js";

const OPENAI_URL = "https://api.openai.com/v1/chat/completions";

/**
 * Calls OpenAI Chat Completions API with bounded conversation history.
 */
export async function generateMentorReply({
  message,
  history = [],
  apiKey = process.env.OPENAI_API_KEY,
  model = process.env.OPENAI_MODEL || "gpt-4o-mini",
  maxTokens = Number(process.env.OPENAI_MAX_TOKENS) || 300,
  httpClient = axios,
}) {
  if (!apiKey || apiKey === "your_openai_api_key_here") {
    const err = new Error("OPENAI_API_KEY is not configured.");
    err.statusCode = 503;
    err.code = "AI_NOT_CONFIGURED";
    throw err;
  }

  const messages = buildOpenAIMessages(message, history);

  const response = await httpClient.post(
    OPENAI_URL,
    {
      model,
      messages,
      max_tokens: maxTokens,
      temperature: 0.7,
    },
    {
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      timeout: 15000,
    }
  );

  const aiText = response?.data?.choices?.[0]?.message?.content?.trim();
  if (!aiText) {
    const err = new Error("Empty response received from AI provider.");
    err.statusCode = 502;
    err.code = "EMPTY_AI_RESPONSE";
    throw err;
  }

  return aiText;
}
