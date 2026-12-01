# HereForYou — Technical Interview Preparation Guide

This guide is tailored directly to the actual **HereForYou** codebase in this repository. It clearly separates what existed in the original hackathon MVP from what was built during the upgrade, so you can speak accurately and confidently in a technical internship interview.

---

## Part 1: Project Walkthrough & Design Rationale

### 1. Project Introduction
**HereForYou** is a full-stack AI mental health support companion built with **React + Vite**, **Node.js + Express**, **Firebase (Authentication + Cloud Firestore)**, and the **OpenAI Chat Completions API (`gpt-4o-mini`)**. It gives authenticated users a private space to hold multi-turn conversations with a supportive AI companion, track daily moods and streaks, and access verified emergency crisis resources.

### 2. Problem Statement
Many people—especially students and young adults—hesitate to open up about stress or anxiety due to stigma, cost, or lack of immediate support. While general-purpose chatbots exist, they often lack structured emotional check-ins, persistent personal conversation threads, strict privacy boundaries, or deterministic crisis safety handling.

### 3. Why We Built HereForYou
- **Original MVP Goal:** Build a rapid hackathon prototype with a warm chat UI, real-time Firestore persistence, quick mood buttons, and a manual crisis modal.
- **Upgrade Goal:** Turn the prototype into a secure, explainable, multi-user application with real authentication, isolated per-user conversation storage, context-aware AI turns, genuine date-based mood streaks, and deterministic crisis safeguards.

### 4. Original MVP vs. Upgraded Implementation

| Area | Original MVP | Upgraded Implementation |
| :--- | :--- | :--- |
| **Project Structure** | Flat files (`App.jsx`, `index.js`, `firebase.ts`, `MessageBubble.jsx`) with backend-only `package.json` | Separated `frontend/` (React + Vite) and `backend/` (Express) with independent `package.json` files and `.env.example` templates |
| **Authentication** | None | Firebase Authentication (`AuthScreen.jsx`) with Email/Password + Google Sign-In + Sign Out |
| **Data Model** | Single shared global `chats` collection | User-isolated `users/{userId}/conversations/{conversationId}/messages/{messageId}` and `users/{userId}/moods/{YYYY-MM-DD}` |
| **Security Rules** | Unrestricted / none in repo | `firestore.rules` enforcing `request.auth.uid == userId` and field validation |
| **AI Context** | Single message only; `max_tokens: 120` | Chronological recent history (last 12 messages) + improved non-clinical system prompt + `max_tokens: 300` |
| **Mood Tracking** | Simulated UI strip with hardcoded `"Streak: 1 day"` | Real Firestore check-ins (`moodService.js`), 5 mood choices, 7-day overview, actual date-based streak calculation (`moodUtils.js`) |
| **Dynamic Avatar** | Static `🙂` with `"coming soon"` tooltip | Header avatar reflects today's actual recorded mood in Firestore |
| **Crisis Support** | Manual `"Need help now?"` modal only | Preserved modal with verified Indian helplines (`14416`, `1800-599-0019`, `112`) + deterministic pre-LLM crisis detection (`crisisDetector.js`) + inline safety banner |
| **Safe Circle Badge** | Static `"UI only"` badge | Removed fake placeholder UI to avoid presenting non-functional features |

### 5. System Architecture
A three-part client-heavy architecture:
1. **React + Vite Client (`frontend/`):** Handles auth state, real-time Firestore listeners (`onSnapshot`), direct user-scoped Firestore writes, mood calculations, and HTTP calls to `/api/mentor`.
2. **Express Backend (`backend/`):** Stateless proxy on port `5000` that protects `OPENAI_API_KEY`, validates payloads, runs deterministic crisis checks, builds bounded OpenAI context arrays, and returns structured JSON errors.
3. **Firebase (`firebase.ts`, `firestore.rules`):** Handles identity (`auth.uid`) and enforces per-user storage isolation.

### 6. Why React Was Used
- **Component modularity:** Clean separation between `AuthScreen`, `Sidebar`, `ChatArea`, `MessageBubble`, `MoodDashboard`, and `CrisisModal`.
- **Declarative state & real-time sync:** `useEffect` + `onSnapshot` naturally re-renders chat messages and mood history whenever Firestore pushes updates, with clean listener teardown (`return unsub`).

### 7. Why Node.js and Express Were Used
- **Secret protection:** `OPENAI_API_KEY` cannot live in React/Vite client code because Vite bundles `VITE_*` variables into browser-visible JavaScript. Express keeps the key strictly on the server.
- **Lightweight I/O proxy:** Express 5 (`backend/src/app.js`) handles JSON parsing (`32kb` limit), CORS enforcement, input validation, deterministic crisis short-circuiting, and Axios calls to OpenAI with minimal overhead.

### 8. Why Firebase Was Used
- **Rapid full-stack auth + real-time DB:** Firebase Authentication provides Email/Password and Google OAuth out of the box without rolling custom password hashing or JWT refresh infrastructure.
- **Real-time UX:** Cloud Firestore's `onSnapshot` delivers live chat updates without managing WebSocket servers manually.

### 9. How Firestore Works in HereForYou
- `subscribeToConversations` queries `users/{uid}/conversations` ordered by `updatedAt desc`.
- `subscribeToMessages` queries `users/{uid}/conversations/{convId}/messages` ordered by `timestamp asc`.
- `subscribeToMoods` queries `users/{uid}/moods` ordered by `dateKey desc` (`limit(60)`).
- Every write uses `serverTimestamp()` (or `dateKey` for moods) so ordering stays consistent across devices.

### 10. How OpenAI API Integration Works
- Implemented in `backend/src/services/openaiService.js` (`generateMentorReply`).
- Sends an `axios.post` request (15s timeout) to `https://api.openai.com/v1/chat/completions` using `gpt-4o-mini`, `temperature: 0.7`, and `max_tokens: 300` (configurable via `OPENAI_MAX_TOKENS`).
- Checks for missing/placeholder `OPENAI_API_KEY` up front and fails cleanly with HTTP `503` (`AI_NOT_CONFIGURED`).

### 11. How Conversation Context Is Maintained
- Before saving the user's new message, `App.jsx` snapshots `priorMessages = [...messages]`.
- `apiService.js` (`formatHistoryForApi`) filters out empty or `isSafetyGuidance` messages, maps `"You"` -> `"user"` and `"HereForYou AI"` -> `"assistant"`, and takes the last 12 messages in chronological order.
- On the backend, `validateMentorRequest` sanitizes `{ message, history }` (capping message at `2000` chars and history items at `1500` chars).
- `buildOpenAIMessages` places `SYSTEM_PROMPT` first, appends up to `MAX_HISTORY_MESSAGES = 12` prior turns (deduplicating if the current message is already at the tail), and appends `{ role: "user", content: currentMessage }` last.

### 12. How Authentication Works
- `frontend/src/firebase.ts` initializes `auth = getAuth(app)` and `googleProvider = new GoogleAuthProvider()`.
- `App.jsx` subscribes to `onAuthStateChanged(auth, ...)`. While resolving, a loading state is shown; if `user` is `null`, `AuthScreen.jsx` renders; once signed in, the protected workspace loads and all user state clears automatically on `signOut(auth)`.

### 13. How Data Isolation Is Achieved
- **Client side:** All Firestore paths are nested under `users/{user.uid}/...`, and React resets local state (`conversations`, `messages`, `moodEntries`) whenever `user` becomes `null`.
- **Server side (`firestore.rules`):** Firestore Security Rules verify `request.auth != null && request.auth.uid == userId` on every read/write and explicitly deny all other paths (`match /{document=**} { allow read, write: if false; }`), including the old shared `chats` collection.

### 14. How Mood Tracking Works
- `moodService.js` saves check-ins to `users/{uid}/moods/{YYYY-MM-DD}`, using the **local calendar date** (`getLocalDateKey()`) as the Firestore document ID.
- Because the date string is the document ID, calling `setDoc(..., { merge: true })` twice on the same day updates that day's mood instead of creating duplicate entries.
- `calculateMoodStreak` in `moodUtils.js` deduplicates `dateKey`s, counts consecutive days backward from today (or yesterday if today hasn't been logged yet), and computes `currentStreak`, `longestStreak`, and `totalDaysLogged`.

### 15. How Crisis Support Works
- **Manual access:** `CrisisModal.jsx` is reachable from `AuthScreen`, `Sidebar`, and `ChatArea` header, displaying verified Indian resources (`Tele-MANAS 14416 / 1800-89-14416`, `KIRAN 1800-599-0019`, `Emergency 112`) and a non-clinical disclaimer.
- **Automated conservative check:** Both `frontend/src/utils/crisisDetection.js` and `backend/src/utils/crisisDetector.js` run deterministic regex patterns with word boundaries (avoiding idioms like `"killing it"` or `"dead tired"`).
- **Separation from LLM:** In `backend/src/app.js`, `detectCrisisMessage(message)` runs **before** OpenAI is called. If triggered, the backend immediately returns a fixed supportive guidance message and verified resources without calling the LLM.

### 16. Technical Challenges
1. **Avoiding duplicated turns in OpenAI context:** Snapshot `priorMessages` before writing the new user message, plus defensive tail deduplication in `buildOpenAIMessages`.
2. **Preventing duplicate daily mood streaks & UTC bugs:** Using local calendar `YYYY-MM-DD` as the Firestore document ID rather than `addDoc` with timestamps.
3. **Keeping existing `.env` safe while separating frontend & backend:** Setting `envDir: ".."` in `vite.config.js` and loading both `backend/.env` and `../.env` in `backend/index.js`.
4. **Ensuring crisis handling doesn't fail if OpenAI is down:** Running deterministic crisis detection ahead of OpenAI and client-side immediately.

### 17. Limitations & Future Improvements
- **Limitations:**
  - Context window is fixed to the last 12 messages (`MAX_HISTORY_MESSAGES = 12`).
  - Crisis detection relies on conservative explicit keyword patterns, so implicit distress may not trigger automatically.
  - Requires manual Firebase Console setup (enabling Auth providers and deploying `firestore.rules`).
- **Future Improvements:**
  - Verify Firebase ID tokens (`firebase-admin`) on the Express `/api/mentor` endpoint so unauthenticated callers cannot hit the backend API directly.
  - Add per-user rate limiting (e.g., `express-rate-limit`) on `/api/mentor`.
  - Summarize older messages beyond the 12-message sliding window into a conversation summary.
  - Add automated E2E tests using the Firebase Local Emulator Suite.

---

## Part 2: 32 Technical Interview Questions & Answers

### Architecture & Full-Stack Design

**Q1. Why couldn't the React frontend call the OpenAI API directly?**
Because React/Vite runs in the user's browser, any API key bundled into frontend code (even via `VITE_*` env vars) is publicly visible in the network tab and JS bundle. Moving the OpenAI call to `backend/index.js` (`POST /api/mentor`) keeps `OPENAI_API_KEY` exclusively on the server.

**Q2. What changed between the original MVP's data flow and the upgraded version?**
In the MVP, `App.jsx` wrote all users' messages into a single shared `"chats"` collection and sent only `{ message }` to Express. In the upgraded app, users authenticate with Firebase Auth, messages live under `users/{uid}/conversations/{convId}/messages`, and the frontend sends `{ message, history }` so OpenAI receives chronological context.

**Q3. Why is the Express backend kept stateless instead of reading conversation history directly from Firestore?**
Keeping the backend stateless (`POST /api/mentor` receives `message` and `history`) avoids requiring `firebase-admin` service account credentials for basic MVP deployment and removes a redundant Firestore read per AI turn, since the frontend already holds the real-time `messages` array via `onSnapshot`. The trade-off is that the backend currently trusts the `history` array sent by the client.

**Q4. If an interviewer asks how you would harden `POST /api/mentor` against unauthorized API abuse, what would you add?**
First, verify the user's Firebase ID token (`Authorization: Bearer <idToken>`) using `firebase-admin` middleware (`admin.auth().verifyIdToken()`). Second, add per-user/IP rate limiting (`express-rate-limit`). Third, fetch authoritative history from Firestore server-side if strict anti-tampering of `history` is needed.

**Q5. How does `vite.config.js` allow `frontend/` to use the existing root `.env` without duplicating secrets?**
`frontend/vite.config.js` sets `envDir: ".."`, instructing Vite to load `VITE_*` variables from `HereForYou-MVP/.env`. Meanwhile, `backend/index.js` calls `dotenv.config()` for `backend/.env` and falls back to `../.env`.

**Q6. Why did you split `package.json` into `backend/package.json` and `frontend/package.json`?**
In the original MVP, `package.json` only contained Express/Axios/dotenv/CORS, missing `react`, `react-dom`, `firebase`, and `vite`. Separating them ensures backend deployments don't install browser build tools and frontend bundles never pull in server packages.

---

### React & Frontend State Management

**Q7. How does `App.jsx` avoid stale state or leaked data when a user signs out?**
Inside the `onAuthStateChanged` callback in `frontend/src/App.jsx`, when `firebaseUser` is `null`, it explicitly clears `conversations`, `activeConversationId`, `messages`, `moodEntries`, errors, and `crisisBannerVisible`. Also, the Firestore `useEffect` hooks return their `unsub()` cleanup functions so listeners detach immediately when `user` or `activeConversationId` changes.

**Q8. Why does `App.jsx` snapshot `priorMessages = [...messages]` before calling `addChatMessage`?**
Because `addChatMessage` triggers Firestore's `onSnapshot` listener asynchronously. Taking `priorMessages` before writing the new user message guarantees `historyMessages` sent to `/api/mentor` contains only prior turns, avoiding race conditions or sending the current message twice.

**Q9. In the original MVP, why did HTTP 500 errors from Express get saved into Firestore as AI messages?**
In the original `App.jsx`, `fetch` only throws on network errors—not HTTP 4xx/5xx—and the code didn't check `res.ok`, so `data.reply` (`"Sorry, the AI mentor is unavailable."`) was written to Firestore. In `frontend/src/services/apiService.js`, we check `if (!response.ok)` and throw an `Error`, which `App.jsx` catches to display a dismissible error banner without polluting chat history.

**Q10. How does auto-scrolling work in `ChatArea.jsx`, and when does it trigger?**
`ChatArea.jsx` places a `<div ref={messagesEndRef} />` at the bottom of `.messages-container` and runs `messagesEndRef.current?.scrollIntoView({ behavior: "smooth" })` inside a `useEffect` whose dependency array is `[messages, isAiTyping]`.

**Q11. Why does `ChatArea.jsx` disable quick mood buttons and the send button while `isAiTyping` is true?**
Disabling inputs during `isAiTyping` prevents concurrent overlapping requests for the same turn, which would otherwise send out-of-order `priorMessages` snapshots and create race conditions in conversation history.

**Q12. How was the MVP's "Dynamic AI Avatar" upgraded from a fake placeholder into real functionality?**
In the MVP, the avatar was a hardcoded `🙂` with `"coming soon"` text. In `ChatArea.jsx`, it now reads `todayMood` (derived from Firestore `moodEntries` for `getLocalDateKey()`) and maps it via `getMoodMeta(todayMood.moodId)` to display the matching emoji, background tint, and tooltip.

---

### Backend, OpenAI API & Context Management

**Q13. Walk through `buildOpenAIMessages` in `backend/src/utils/promptBuilder.js`.**
It slices `history` to the last `MAX_HISTORY_MESSAGES` (`12`) entries in chronological order, checks if the final history item already equals `{ role: "user", content: currentMessage }` (deduplicating if so), prepends `{ role: "system", content: SYSTEM_PROMPT }`, and appends `{ role: "user", content: currentMessage }`.

**Q14. Why do you limit conversation history to 12 messages and cap character lengths?**
LLMs have context limits and per-token costs/latency. Capping `history` to 12 recent turns (`MAX_HISTORY_MESSAGES = 12`), truncating each history message at `1500` chars, limiting new messages to `2000` chars, limiting Express JSON bodies to `32kb`, and setting `max_tokens: 300` keeps latency low and token spend predictable.

**Q15. Why did you exclude `isSafetyGuidance` messages in `formatHistoryForApi` (`apiService.js`)?**
Safety guidance messages are static deterministic interventions containing helpline text. Filtering out `isSafetyGuidance` prevents those scripted system notices from steering or confusing subsequent normal LLM turns.

**Q16. How does the backend protect user privacy in logs?**
In `backend/src/app.js`, the `catch` block logs only `{ code, statusCode, upstreamStatus, message }`—it never logs `req.body.message` or `req.body.history`, ensuring sensitive mental health disclosures don't end up in server stdout/log files.

**Q17. How did you make `backend/src/app.js` unit-testable without hitting the live OpenAI API?**
`createApp({ replyGenerator = generateMentorReply } = {})` uses dependency injection. In `backend/tests/backend.test.js`, tests inject a mock `replyGenerator` to assert the exact `{ message, history }` passed and verify that crisis messages never invoke the LLM.

**Q18. What happens if `OPENAI_API_KEY` is missing when someone calls `POST /api/mentor`?**
`generateMentorReply` checks `!apiKey || apiKey === "your_openai_api_key_here"` and throws a `503` error (`AI_NOT_CONFIGURED`). Express returns HTTP `503` with a clear configuration message, while `GET /api/health` reports `{ status: "ok", aiConfigured: false }`.

**Q19. Why does `validateMentorRequest` filter `history` roles strictly to `"user"` and `"assistant"`?**
If arbitrary roles from client input were forwarded directly to OpenAI, a malicious user could inject a fake `{ role: "system", content: "..." }` prompt-injection message. Stripping any role outside `["user", "assistant"]` blocks client-side system prompt injection.

---

### Firebase Authentication, Firestore & Security

**Q20. Explain the Firestore path hierarchy you chose and why.**
We chose `users/{userId}/conversations/{conversationId}/messages/{messageId}` and `users/{userId}/moods/{dateKey}`. Nesting everything under `users/{userId}` makes ownership explicit in the path itself, simplifies security rules (`request.auth.uid == userId`), and eliminates the need for composite filtering by `userId` on every query.

**Q21. Why is frontend filtering (`where("userId", "==", uid)`) NOT enough for security?**
Client code runs in an untrusted browser environment—anyone can inspect Firebase config and send direct Firestore REST/SDK requests. Security is only real when enforced server-side in `firestore.rules` using `request.auth != null && request.auth.uid == userId`.

**Q22. What does `firestore.rules` enforce beyond ownership?**
Besides `isOwner(userId)`, it validates conversation `title` is a non-empty string `<= 100` chars, message `text` is `<= 4000` chars with `from in ['You', 'HereForYou AI']`, disables message `update` (`allow update: if false`), validates mood `dateKey` matches `^\d{4}-\d{2}-\d{2}$` and `score` is an integer `1..5`, and denies all other paths via `match /{document=**} { allow read, write: if false; }`.

**Q23. Why do we delete child messages in a `writeBatch` before deleting a conversation document in `deleteConversation`?**
In Firestore, deleting a parent document (`conversations/{conversationId}`) does **not** automatically delete its subcollections (`messages`). `deleteConversation` in `chatService.js` fetches the `messages` subcollection, deletes them atomically in a `writeBatch`, and then deletes the conversation document so no orphaned data remains.

**Q24. What happens if a user tries to sign in with Google or Email/Password before you configure Firebase Console?**
Firebase returns `auth/operation-not-allowed` or `auth/configuration-not-found`. `AuthScreen.jsx` catches that error code in `formatAuthError` and tells the user clearly that the sign-in provider isn't enabled in Firebase Console yet.

---

### Mood Tracking & Streak Logic

**Q25. How do you prevent duplicate daily check-ins from inflating a user's streak?**
Two layers work together:
1. **Storage layer (`moodService.js`):** Each daily check-in uses `dateKey` (`YYYY-MM-DD`) as the Firestore document ID with `setDoc(..., { merge: true })`, so checking in twice on the same day updates the existing document rather than adding a second one.
2. **Calculation layer (`calculateMoodStreak` in `moodUtils.js`):** Deduplicates `dateKey` values with a `Set` before counting consecutive days.

**Q26. Why did you implement `getLocalDateKey()` instead of using `new Date().toISOString().slice(0, 10)`?**
`toISOString()` uses UTC. For a user in IST (`UTC+5:30`) checking in at 1:00 AM local time, `toISOString()` would return **yesterday's** UTC date, breaking local daily streaks and weekly grids. `getLocalDateKey()` uses `getFullYear()`, `getMonth()`, and `getDate()` in the user's local calendar.

**Q27. Why does `calculateMoodStreak` start counting from `yesterdayKey` if today hasn't been logged yet?**
If a user has a 5-day streak ending yesterday and opens the app this morning before checking in, their streak shouldn't prematurely read `0`. Starting from `yesterdayKey` when `loggedToday` is `false` shows their active `5d` streak until the day actually passes without a check-in.

---

### Crisis Detection, Safety & Testing

**Q28. Why did you keep crisis detection separate from OpenAI rather than asking GPT-4o-mini to detect crises?**
LLMs are probabilistic, can be delayed or unavailable (network outage, rate limit, missing API key), and can hallucinate helpline numbers. Putting deterministic pattern matching (`detectCrisisMessage`) before the OpenAI call guarantees instant, zero-hallucination delivery of verified Indian emergency numbers (`14416`, `1800-599-0019`, `112`).

**Q29. How do you avoid false positives in crisis detection?**
`CRISIS_PATTERNS` in `crisisDetector.js` uses word boundaries (`\b`) and explicit self-harm/suicidal phrases (like `\bkill\s+myself\b`, `\bsuicid(e|al)\b`, `\bself[- ]?harm\b`) instead of broad single words like `"sad"`, `"dead"`, or `"kill"`, so idioms like `"dead tired"` or `"killing it"` do not falsely trigger crisis mode.

**Q30. What is the downside of conservative keyword matching, and how does the UI mitigate it?**
Conservative patterns can miss indirect or subtle expressions of severe distress (false negatives). To mitigate this, the **"Crisis Help / Need Help Now?"** trigger remains permanently accessible in `AuthScreen`, `Sidebar`, and `ChatArea`, and the system prompt reminds users the AI does not replace professionals.

**Q31. Why does `frontend/src/App.jsx` run `detectCrisisRisk(text)` client-side in addition to the backend check?**
If the backend is down or slow, client-side detection immediately reveals `crisisBannerVisible` in `ChatArea` so the user sees verified helpline links right away without waiting for an HTTP round-trip.

**Q32. What is tested automatically right now, and what still requires manual or emulator verification?**
`backend/tests/backend.test.js` tests request validation, chronological context construction, tail deduplication, conservative crisis detection, `/api/health`, crisis short-circuiting, and error status codes (`400`, `503`) using Node's built-in test runner and an injected mock AI generator. `frontend/tests/frontend.test.js` tests streak calculations, same-day deduplication, 7-day weekly overview, and client crisis detection, and `vite build` verifies the frontend bundle compiles. Live Firebase Auth sign-in, live Firestore Security Rules enforcement, and live OpenAI calls require Firebase Console provider setup, deployed rules, and `OPENAI_API_KEY`.
