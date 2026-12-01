import express from "express";
import cors from "cors";
import { validateMentorRequest } from "./utils/promptBuilder.js";
import {
  buildCrisisResponsePayload,
  detectCrisisMessage,
} from "./utils/crisisDetector.js";
import { generateMentorReply } from "./services/openaiService.js";

function parseAllowedOrigins(rawOrigins) {
  if (!rawOrigins) {
    return ["http://localhost:5173", "http://127.0.0.1:5173"];
  }
  return rawOrigins
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);
}

/**
 * Creates the configured Express application.
 * Accepts an optional replyGenerator for deterministic testing.
 */
export function createApp({ replyGenerator = generateMentorReply } = {}) {
  const app = express();
  const allowedOrigins = parseAllowedOrigins(process.env.CORS_ORIGIN);

  app.use(
    cors({
      origin(origin, callback) {
        // Allow non-browser tools (curl, Postman, same-origin) and configured frontend origins.
        if (!origin || allowedOrigins.includes(origin)) {
          callback(null, true);
          return;
        }
        callback(new Error("Origin not allowed by CORS"));
      },
      methods: ["GET", "POST", "OPTIONS"],
      allowedHeaders: ["Content-Type"],
    })
  );

  app.use(express.json({ limit: "32kb" }));

  app.get("/api/health", (_req, res) => {
    const apiKey = process.env.OPENAI_API_KEY;
    res.json({
      status: "ok",
      aiConfigured: Boolean(apiKey && apiKey !== "your_openai_api_key_here"),
    });
  });

  app.post("/api/mentor", async (req, res) => {
    const validation = validateMentorRequest(req.body);
    if (!validation.valid) {
      res.status(400).json({
        error: validation.error,
        code: "INVALID_REQUEST",
      });
      return;
    }

    const { message, history } = validation;

    // Separate deterministic crisis handling before calling the LLM.
    const crisisCheck = detectCrisisMessage(message);
    if (crisisCheck.isCrisis) {
      res.json(buildCrisisResponsePayload());
      return;
    }

    try {
      const reply = await replyGenerator({ message, history });
      res.json({
        reply,
        crisisDetected: false,
      });
    } catch (err) {
      const upstreamStatus = err.response?.status;
      const statusCode =
        err.statusCode ||
        (upstreamStatus === 401 || upstreamStatus === 403
          ? 502
          : upstreamStatus === 429
            ? 429
            : 500);

      // Log technical error metadata only—never log user conversation content.
      console.error("AI mentor error:", {
        code: err.code || "AI_REQUEST_FAILED",
        statusCode,
        upstreamStatus: upstreamStatus || null,
        message: err.message,
      });

      const clientMessage =
        statusCode === 503
          ? "AI mentor is not configured yet. Please set OPENAI_API_KEY on the server."
          : statusCode === 429
            ? "The AI service is currently busy. Please try again in a moment."
            : "Sorry, the AI mentor is temporarily unavailable. Please try again.";

      res.status(statusCode).json({
        error: clientMessage,
        code: err.code || "AI_REQUEST_FAILED",
      });
    }
  });

  // Handle CORS errors and malformed JSON gracefully without leaking stack traces.
  app.use((err, _req, res, _next) => {
    if (err?.type === "entity.parse.failed") {
      res.status(400).json({ error: "Invalid JSON payload.", code: "INVALID_JSON" });
      return;
    }
    if (err?.message === "Origin not allowed by CORS") {
      res.status(403).json({ error: "CORS origin denied.", code: "CORS_DENIED" });
      return;
    }
    console.error("Unhandled server error:", err?.message || "Unknown error");
    res.status(500).json({ error: "Internal server error.", code: "INTERNAL_ERROR" });
  });

  return app;
}
