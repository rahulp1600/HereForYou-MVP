# HereForYou — System Architecture

This document describes the implemented architecture of **HereForYou** after upgrading the original hackathon MVP into a multi-user, context-aware, Firebase-secured web application.

---

## 1. High-Level Architecture

```mermaid
flowchart LR
    U[User Browser] --> FE[React + Vite Frontend]
    FE -->|Auth: Email/Password & Google| FAuth[Firebase Authentication]
    FE -->|Real-time onSnapshot / CRUD| FS[(Cloud Firestore)]
    FE -->|POST /api/mentor with message + history| BE[Express Backend]
    BE -->|Deterministic check first| Crisis[Crisis Detector]
    BE -->|Safe non-crisis turns| OAI[OpenAI Chat Completions gpt-4o-mini]
```

**Design Separation:**
- **Frontend (`frontend/`):** Owns UI state, Firebase Auth session, Firestore real-time listeners, mood streak calculations, and immediate client-side crisis banner checks.
- **Backend (`backend/`):** Stateless Express API proxy on port `5000`. Protects `OPENAI_API_KEY`, validates incoming payloads, enforces CORS, runs deterministic crisis checks, and builds bounded OpenAI message arrays.
- **Firebase (`firebase.ts`, `firestore.rules`):** Provides identity (`auth.uid`) and user-isolated document storage (`users/{userId}/...`).

---

## 2. Frontend Architecture

Entry point: `frontend/src/main.jsx` mounts `frontend/src/App.jsx`.

- **`App.jsx` (Container & State Orchestrator):**
  - Listens to `onAuthStateChanged(auth, ...)` to gate the app between `AuthScreen` and the authenticated workspace.
  - Subscribes to `subscribeToConversations` and `subscribeToMoods` for the signed-in `user.uid`.
  - Subscribes to `subscribeToMessages` for `activeConversationId`.
  - Coordinates `handleSendMessage` (client crisis check -> Firestore user write -> Express `/api/mentor` call -> Firestore AI write).
- **UI Components (`frontend/src/components/`):**
  - `AuthScreen.jsx`: Login/Registration tabs, Google Sign-In, Firebase Auth error translation, and accessible Crisis Modal trigger.
  - `Sidebar.jsx`: Responsive navigation drawer (`Chat Companion` / `Mood Tracker`), `+ New Chat`, conversation list with delete action, streak pill, Crisis Help button, and Sign Out.
  - `ChatArea.jsx`: Header with mood-synced dynamic avatar, inline crisis guidance banner, dismissible error banner, quick mood prompt bar (`Okay`, `Low`, `Anxious`), message feed with typing indicator, and message form.
  - `MessageBubble.jsx`: Renders user (`#7F7FD5`), AI (`#ffffff`), and safety-guidance (`#fff8eb`) bubbles with timestamps.
  - `MoodDashboard.jsx`: 5-choice daily mood selector, optional note, current/longest streak stats, 7-day visual overview, and recent mood history.
  - `CrisisModal.jsx`: Keyboard-accessible (`Escape` + backdrop close) modal with verified Indian helplines (`14416`, `1800-89-14416`, `1800-599-0019`, `112`).

---

## 3. Backend Architecture

Entry point: `backend/index.js` loads `backend/.env` (and falls back to root `../.env` without overwriting) and starts `createApp()` from `backend/src/app.js`.

- **Middleware:**
  - `cors(...)` restricting origins to `CORS_ORIGIN` (defaults to `http://localhost:5173,http://127.0.0.1:5173`) while permitting non-browser tools with no `Origin` header.
  - `express.json({ limit: "32kb" })` bounding payload size.
- **Endpoints:**
  - `GET /api/health` — Returns `{ status: "ok", aiConfigured: boolean }`.
  - `POST /api/mentor` — Validates `{ message, history }`, checks `detectCrisisMessage(message)`, and if non-crisis calls `generateMentorReply({ message, history })`.
- **Privacy-Aware Logging:** Backend error logs record `code`, `statusCode`, and `upstreamStatus`, never user message text.

---

## 4. Authentication & Data Isolation Flow

```mermaid
sequenceDiagram
    participant U as User
    participant FE as React App
    participant FA as Firebase Auth
    participant FS as Firestore + Rules

    U->>FE: Submit Email/Password or Google Sign-In
    FA-->>FE: Authenticated User (uid)
    FE->>FS: onSnapshot(users/{uid}/conversations)
    FS->>FS: Verify request.auth != null && request.auth.uid == uid
    FS-->>FE: User-scoped conversations & moods
```

- Every Firestore query path begins with `users/{userId}/...`.
- `firestore.rules` enforces `request.auth != null && request.auth.uid == userId` on all reads/writes and denies all paths outside `users/{userId}` (including the legacy global `chats` collection).

---

## 5. Firestore Data Structure

```text
users/
  {userId}/
    conversations/
      {conversationId}/
        title: string (<= 100 chars)
        lastMessagePreview: string
        createdAt: timestamp
        updatedAt: timestamp
        messages/
          {messageId}/
            text: string (<= 4000 chars)
            from: "You" | "HereForYou AI"
            isSafetyGuidance: boolean
            timestamp: timestamp
    moods/
      {YYYY-MM-DD}/                  # Local dateKey as document ID
        dateKey: string
        moodId: "great" | "okay" | "tired" | "low" | "anxious"
        label: string
        emoji: string
        score: int (1..5)
        note: string
        updatedAt: timestamp
```

---

## 6. AI Request-Response & Context Management Flow

```mermaid
sequenceDiagram
    participant FE as ChatArea / App.jsx
    participant FS as Firestore
    participant BE as Express /api/mentor
    participant OAI as OpenAI gpt-4o-mini

    FE->>FE: Snapshot prior messages (up to last 12)
    FE->>FS: addChatMessage(from: "You")
    FE->>BE: POST /api/mentor { message, history }
    BE->>BE: validateMentorRequest() + detectCrisisMessage()
    alt Crisis Triggered
        BE-->>FE: { crisisDetected: true, reply, safetyResources }
    else Normal Conversation
        BE->>BE: buildOpenAIMessages(systemPrompt + history + message)
        BE->>OAI: POST /v1/chat/completions (max_tokens: 300)
        OAI-->>BE: AI reply
        BE-->>FE: { crisisDetected: false, reply }
    end
    FE->>FS: addChatMessage(from: "HereForYou AI")
```

**How Context Is Bounded (`backend/src/utils/promptBuilder.js`):**
1. `frontend/src/services/apiService.js` filters out `isSafetyGuidance` messages, maps `"You"` -> `"user"` and `"HereForYou AI"` -> `"assistant"`, and slices the last 12 messages in chronological order.
2. `validateMentorRequest` trims text, restricts `message` to `2000` characters, and truncates each `history` item to `1500` characters.
3. `buildOpenAIMessages` slices `history.slice(-12)`, deduplicates if the caller passed the current message at the tail, and prepends `SYSTEM_PROMPT`.

---

## 7. Mood Tracking Flow

1. `MoodDashboard.jsx` calls `recordDailyMood(user.uid, moodOption, note)`.
2. `moodService.js` computes `dateKey = getLocalDateKey()` (`YYYY-MM-DD` in local time) and writes with `setDoc(..., { merge: true })` to `users/{uid}/moods/{dateKey}`.
3. Using `dateKey` as the Firestore document ID guarantees **at most one mood document per calendar day**, preventing duplicate same-day check-ins from inflating streaks.
4. `calculateMoodStreak` deduplicates `dateKey` values, counts consecutive days backward from `today` (or `yesterday` if today has not been logged yet), and computes `currentStreak`, `longestStreak`, and `totalDaysLogged`.

---

## 8. Crisis Support Architecture

- **Always-Available Manual Access:** `CrisisModal.jsx` is accessible from `AuthScreen`, `Sidebar`, and `ChatArea` header at any time.
- **Deterministic Detection Layer:** Both `frontend/src/utils/crisisDetection.js` (for instant UI banner display) and `backend/src/utils/crisisDetector.js` (to short-circuit before OpenAI) evaluate conservative phrase patterns.
- **Separation from LLM:** Crisis responses never rely on OpenAI to generate helpline numbers or clinical advice; verified Indian government resources (`14416` / `1800-89-14416`, `1800-599-0019`, `112`) are returned from static, verified constants.
