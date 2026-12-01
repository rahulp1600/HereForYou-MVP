import test from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import {
  buildOpenAIMessages,
  MAX_HISTORY_MESSAGES,
  SYSTEM_PROMPT,
  validateMentorRequest,
} from "../src/utils/promptBuilder.js";
import {
  buildCrisisResponsePayload,
  detectCrisisMessage,
} from "../src/utils/crisisDetector.js";
import { createApp } from "../src/app.js";

test("validateMentorRequest rejects empty or invalid payloads", () => {
  assert.equal(validateMentorRequest(null).valid, false);
  assert.equal(validateMentorRequest({}).valid, false);
  assert.equal(validateMentorRequest({ message: "   " }).valid, false);
  assert.equal(
    validateMentorRequest({ message: "hello", history: "bad" }).valid,
    false
  );

  const ok = validateMentorRequest({
    message: "  I feel overwhelmed  ",
    history: [
      { role: "user", content: "Hi" },
      { role: "system", content: "ignored role" },
      { role: "assistant", content: "Hello! How are you?" },
    ],
  });

  assert.equal(ok.valid, true);
  assert.equal(ok.message, "I feel overwhelmed");
  assert.deepEqual(ok.history, [
    { role: "user", content: "Hi" },
    { role: "assistant", content: "Hello! How are you?" },
  ]);
});

test("buildOpenAIMessages preserves chronological order, system prompt, and caps history", () => {
  const longHistory = Array.from({ length: 20 }, (_, i) => ({
    role: i % 2 === 0 ? "user" : "assistant",
    content: `msg-${i}`,
  }));

  const messages = buildOpenAIMessages("latest message", longHistory);
  assert.equal(messages[0].role, "system");
  assert.equal(messages[0].content, SYSTEM_PROMPT);
  assert.equal(messages.length, 1 + MAX_HISTORY_MESSAGES + 1);
  assert.equal(messages[1].content, "msg-8");
  assert.equal(messages[messages.length - 2].content, "msg-19");
  assert.deepEqual(messages[messages.length - 1], {
    role: "user",
    content: "latest message",
  });
});

test("buildOpenAIMessages avoids duplicating the current message if present at tail", () => {
  const messages = buildOpenAIMessages("hello again", [
    { role: "user", content: "first" },
    { role: "assistant", content: "reply" },
    { role: "user", content: "hello again" },
  ]);

  assert.equal(messages.length, 4);
  assert.deepEqual(messages.slice(1), [
    { role: "user", content: "first" },
    { role: "assistant", content: "reply" },
    { role: "user", content: "hello again" },
  ]);
});

test("detectCrisisMessage flags explicit crisis indicators without false-flagging everyday idioms", () => {
  assert.equal(detectCrisisMessage("I want to kill myself").isCrisis, true);
  assert.equal(detectCrisisMessage("Having suicidal thoughts tonight").isCrisis, true);
  assert.equal(detectCrisisMessage("I don't see any reason to live").isCrisis, true);
  assert.equal(detectCrisisMessage("There is no reason to live").isCrisis, true);

  assert.equal(detectCrisisMessage("I'm feeling anxious today").isCrisis, false);
  assert.equal(detectCrisisMessage("I am dead tired after exams").isCrisis, false);
  assert.equal(detectCrisisMessage("You are killing it!").isCrisis, false);
});

async function withServer(app, fn) {
  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address();
  try {
    await fn(`http://127.0.0.1:${port}`);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
}

test("GET /api/health returns service status", async () => {
  const app = createApp();
  await withServer(app, async (baseUrl) => {
    const res = await fetch(`${baseUrl}/api/health`);
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.status, "ok");
    assert.equal(typeof body.aiConfigured, "boolean");
  });
});

test("POST /api/mentor passes chronological history to replyGenerator", async () => {
  let receivedArgs = null;
  const app = createApp({
    replyGenerator: async (args) => {
      receivedArgs = args;
      return "I hear you. Would you like to talk through what triggered that?";
    },
  });

  await withServer(app, async (baseUrl) => {
    const res = await fetch(`${baseUrl}/api/mentor`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        message: "Exams are stressing me out",
        history: [
          { role: "user", content: "Hi" },
          { role: "assistant", content: "Hello! How are you feeling?" },
        ],
      }),
    });

    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.crisisDetected, false);
    assert.match(body.reply, /I hear you/);
    assert.deepEqual(receivedArgs, {
      message: "Exams are stressing me out",
      history: [
        { role: "user", content: "Hi" },
        { role: "assistant", content: "Hello! How are you feeling?" },
      ],
    });
  });
});

test("POST /api/mentor handles crisis messages deterministically without calling LLM", async () => {
  let llmCalled = false;
  const app = createApp({
    replyGenerator: async () => {
      llmCalled = true;
      return "should not run";
    },
  });

  await withServer(app, async (baseUrl) => {
    const res = await fetch(`${baseUrl}/api/mentor`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        message: "I want to hurt myself",
        history: [],
      }),
    });

    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(llmCalled, false);
    assert.equal(body.crisisDetected, true);
    assert.ok(Array.isArray(body.safetyResources));
    assert.deepEqual(
      body.safetyResources.map((r) => r.number),
      buildCrisisResponsePayload().safetyResources.map((r) => r.number)
    );
  });
});

test("POST /api/mentor returns 400 on invalid input and 503 when API key is missing", async () => {
  const prevKey = process.env.OPENAI_API_KEY;
  delete process.env.OPENAI_API_KEY;
  const app = createApp();

  try {
    await withServer(app, async (baseUrl) => {
      const badRes = await fetch(`${baseUrl}/api/mentor`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: "" }),
      });
      assert.equal(badRes.status, 400);

      const unconfiguredRes = await fetch(`${baseUrl}/api/mentor`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: "I feel tired today" }),
      });
      assert.equal(unconfiguredRes.status, 503);
      const body = await unconfiguredRes.json();
      assert.equal(body.code, "AI_NOT_CONFIGURED");
    });
  } finally {
    if (prevKey !== undefined) {
      process.env.OPENAI_API_KEY = prevKey;
    }
  }
});
