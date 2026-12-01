# HereForYou — AI Mental Health Support Companion

HereForYou is a full-stack mental health support web application built with **React + Vite**, **Node.js + Express**, **Firebase (Authentication & Cloud Firestore)**, and the **OpenAI Chat Completions API (`gpt-4o-mini`)**.

> **Important Disclaimer:** HereForYou is a supportive AI wellness companion. It does **not** diagnose, treat, or replace licensed mental health professionals or emergency medical services.

---

## Features

- **Firebase Authentication (`frontend/src/components/AuthScreen.jsx`):**
  - Email/Password sign-in and registration (with optional display name) and Google Sign-In (`signInWithPopup`).
  - Protected chat and mood routes with sign-out support.
- **Context-Aware AI Conversations (`backend/src/utils/promptBuilder.js`, `backend/src/services/openaiService.js`):**
  - Sends recent conversation history (up to the last 12 messages) in chronological order alongside a supportive, non-clinical system prompt.
  - Token-bounded (`OPENAI_MAX_TOKENS`, default `300`) to balance conversational continuity and cost.
- **User-Isolated Multi-Conversation Storage (`frontend/src/services/chatService.js`, `firestore.rules`):**
  - Real-time Firestore `onSnapshot` listeners under `users/{userId}/conversations/{conversationId}/messages/{messageId}`.
  - Create, switch, auto-title, and delete conversations per authenticated user.
  - Enforced server-side via Firestore Security Rules (`request.auth.uid == userId`).
- **Genuine Daily Mood Tracking & Streaks (`frontend/src/components/MoodDashboard.jsx`, `frontend/src/utils/moodUtils.js`):**
  - Five daily mood choices (`Great`, `Okay`, `Tired`, `Low`, `Anxious`) plus optional reflection notes.
  - Stored in `users/{userId}/moods/{YYYY-MM-DD}` using the local calendar date as the document ID so same-day updates never duplicate streak counts.
  - Displays a rolling 7-day overview, recent mood history, current streak, and best streak.
  - Syncs the chat header avatar with today's recorded mood.
- **Crisis Support & Conservative Safety Detection (`backend/src/utils/crisisDetector.js`, `frontend/src/components/CrisisModal.jsx`):**
  - Always-accessible **"Crisis Help / Need Help Now?"** modal and inline safety guidance banner with verified Indian emergency resources (**Tele-MANAS `14416` / `1800-89-14416`**, **KIRAN `1800-599-0019`**, **Emergency `112`**).
  - Deterministic, conservative pattern matching runs separately from OpenAI inference so explicit self-harm/suicidal expressions immediately trigger static safety resources without relying on an LLM.

---

## Technology Stack

- **Frontend:** React 18, Vite 5, Firebase Web SDK v11 (`firebase/app`, `firebase/auth`, `firebase/firestore`)
- **Backend:** Node.js (ESM), Express 5, Axios, CORS, dotenv
- **AI Provider:** OpenAI Chat Completions API (`gpt-4o-mini`)
- **Database & Auth:** Firebase Authentication & Cloud Firestore

---

## Architecture Summary

1. **React/Vite Frontend (`frontend/`)** handles authentication, UI state, real-time Firestore subscriptions/writes for user-isolated conversations and moods, and sends chat context to the backend.
2. **Express Backend (`backend/`)** validates payloads, checks deterministic crisis rules first, keeps `OPENAI_API_KEY` private on the server, constructs the chronological OpenAI `messages` array, and returns structured JSON responses.
3. **Cloud Firestore (`firestore.rules`)** stores user-scoped conversations, messages, and mood check-ins while denying cross-user or unauthenticated access.

See [ARCHITECTURE.md](./ARCHITECTURE.md) for detailed component explanations and Mermaid diagrams.

---

## Project Structure

```text
HereForYou-MVP/
├── backend/
│   ├── index.js                      # Backend entry point (loads env & starts Express)
│   ├── package.json                  # Backend dependencies (express, cors, dotenv, axios)
│   ├── .env.example
│   ├── src/
│   │   ├── app.js                    # Express app, CORS, validation, /api/health, /api/mentor
│   │   ├── services/openaiService.js # OpenAI Chat Completions integration
│   │   └── utils/
│   │       ├── crisisDetector.js     # Deterministic crisis detection & Indian helplines
│   │       └── promptBuilder.js      # Request validation & chronological context builder
│   └── tests/backend.test.js         # Backend unit & HTTP integration tests
├── frontend/
│   ├── index.html
│   ├── package.json                  # Frontend dependencies (react, react-dom, firebase, vite)
│   ├── vite.config.js                # Vite config (reads root .env via envDir: "..")
│   ├── .env.example
│   ├── src/
│   │   ├── main.jsx
│   │   ├── App.jsx                   # Auth gate, Firestore subscriptions, view orchestration
│   │   ├── index.css                 # Responsive & accessible styles
│   │   ├── firebase.ts               # Firebase app, Auth, Google provider, Firestore db
│   │   ├── components/
│   │   │   ├── AuthScreen.jsx        # Login / Registration / Google sign-in
│   │   │   ├── ChatArea.jsx          # Chat header, quick mood prompts, typing indicator, input
│   │   │   ├── CrisisModal.jsx       # Accessible emergency helpline modal
│   │   │   ├── MessageBubble.jsx     # User, AI, and safety-guidance bubbles
│   │   │   ├── MoodDashboard.jsx     # Check-ins, 7-day overview, streak stats, history
│   │   │   └── Sidebar.jsx           # Conversation switcher, navigation, sign out
│   │   ├── services/
│   │   │   ├── apiService.js         # Calls POST /api/mentor with formatted history
│   │   │   ├── chatService.js        # Firestore conversations & messages CRUD/listeners
│   │   │   └── moodService.js        # Firestore daily mood check-in persistence
│   │   └── utils/
│   │       ├── crisisDetection.js    # Client-side immediate crisis check & resources
│   │       └── moodUtils.js          # Local date keys, streak math, 7-day overview
│   └── tests/frontend.test.js        # Pure utility tests (mood streaks & crisis detection)
├── firestore.rules                   # User-isolated Firestore Security Rules
├── .env.example                      # Combined placeholder template
├── package.json                      # Root helper scripts
├── README.md
├── ARCHITECTURE.md
└── INTERVIEW_PREPARATION.md
```

---

## Installation & Setup

### 1. Install Dependencies

From `HereForYou-MVP/`:

```bash
npm run install:all
```

Or install separately:

```bash
cd backend && npm install
cd ../frontend && npm install
```

### 2. Environment Configuration

- Copy `.env.example` values as needed (do **not** commit real secrets).
- **Backend** requires `OPENAI_API_KEY` in `backend/.env` or root `.env`:
  ```env
  PORT=5000
  CORS_ORIGIN=http://localhost:5173,http://127.0.0.1:5173
  OPENAI_API_KEY=your_openai_api_key_here
  OPENAI_MODEL=gpt-4o-mini
  OPENAI_MAX_TOKENS=300
  ```
- **Frontend** reads `VITE_FIREBASE_*` and optional `VITE_API_URL` from `frontend/.env` or root `.env` (`vite.config.js` sets `envDir: ".."`).

### 3. Firebase Console Setup (Manual Steps)

1. Open your Firebase project (`hereforyou-mvp`) in the [Firebase Console](https://console.firebase.google.com/).
2. Go to **Authentication → Sign-in method** and enable:
   - **Email/Password**
   - **Google** (configure a project support email)
3. Go to **Authentication → Settings → Authorized domains** and verify `localhost` is listed for local development.
4. Go to **Firestore Database → Rules** and deploy the contents of `firestore.rules` (or run `firebase deploy --only firestore:rules` if using Firebase CLI).

---

## Running the Application

Start the backend (Terminal 1):

```bash
cd backend
npm start
```

Start the frontend (Terminal 2):

```bash
cd frontend
npm run dev
```

Or from the root directory (`HereForYou-MVP`):

```bash
npm run start:backend
npm run dev:frontend
```

- Frontend: `http://localhost:5173`
- Backend health check: `http://localhost:5000/api/health`

### Running Tests & Build

```bash
npm test
npm run build:frontend
```

---

## Known Limitations

- **Firebase Auth & Rules Deployment:** Requires enabling Email/Password & Google providers and deploying `firestore.rules` in the Firebase Console.
- **OpenAI API Key Required:** Chat AI replies require a valid `OPENAI_API_KEY` in `backend/.env` or root `.env` (without it, `/api/mentor` returns HTTP `503` with a clear configuration error, though deterministic crisis detection still responds).
- **Keyword-Based Crisis Detection:** `crisisDetector.js` uses conservative phrase patterns rather than clinical assessment; subtle expressions of distress may not trigger automatically, which is why the manual Crisis Help button remains visible at all times.
- **Conversation Title & Context Window:** Context sends up to the 12 most recent messages per request (`MAX_HISTORY_MESSAGES = 12`) to bound token usage, so very long sessions do not retain older turns beyond that window.
- **No Automated Browser E2E Suite:** Unit and HTTP integration tests verify backend validation, prompt context building, crisis detection, and mood streak logic; full live Firebase Auth/Firestore flows require configured Firebase Console providers and browser verification.
