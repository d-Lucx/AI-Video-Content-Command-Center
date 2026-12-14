# AI Video Content Command Center

A full-stack dark-mode production workspace engineered for the **Google AI Plus** vertical short-form video workflow (**Gemini Notebook / NotebookLM + Google Flow**), pre-configured for multi-channel creation across YouTube Shorts, TikTok, and Instagram Reels.

---

## Key Capabilities

### 1. Pre-Loaded Channels & Editable Niche Presets
Automatically seeds two production-ready vertical channels on first sign-in, with full edit support and the ability to add custom channels:
- **History Mysteries & Visual Storytelling**
  - **Style:** Cinematic dark-academia historical documentary, dramatic chiaroscuro candlelight, 35mm film grain, slow dolly push-in, 9:16 vertical.
  - **Host:** *The Archivist* — silhouetted historian holding a brass lantern inside a candlelit library of ancient maps and scrolls.
  - **Pacing:** Cold-open mystery hook (0–3s) → Historical context & twist (3–45s) → Unsolved lingering question (45–60s).
- **Tech Advancements & AI News**
  - **Style:** Sleek cyberpunk-minimalist tech studio, glowing cyan and amber volumetric lighting, macro neural processor shots, 9:16 vertical.
  - **Host:** Translucent glass-and-chrome humanoid AI core floating above a dark obsidian desk.
  - **Pacing:** Breakthrough stat/demo hook (0–3s) → Plain-English breakdown (3–40s) → Everyday life impact (40–60s).
  - **Live Grounding:** Google Search Grounding enabled to pull verified, breaking tech & AI stories.

### 2. One-Click AI Automation Pipeline (`/api/generate-package`)
Powered server-side by the `@google/genai` SDK (`gemini-4-hydrogen`) with optional **Google Search Grounding**:
- **Step 1 — Gemini Notebook Source Pack & Producer Notes:** 3–5 targeted NotebookLM search queries, clickable verified web source links (when grounded), and timecoded ~60s Producer Notes.
- **Step 2 — Google Flow 9:16 Hook & B-Roll Prompts:** 3 ready-to-paste vertical prompts for **Veo 3.1 Lite (4–8s)** and **Omni Flash 1.2**, blending each channel's Visual Style Preset and Recurring Host with the episode topic.
- **Step 3 — Upload Metadata:** High-CTR title, SEO caption, niche hashtags, and platform AI-disclosure reminders, each paired with a 1-click **Copy** button.

### 3. Google AI Plus Credit & Resource Tracker
- **Daily Flow Pool (50 credits/day):** Tracks usage with a live 24-hour countdown starting from the first credit-consuming generation (non-rollover).
- **Monthly Flow Bonus Pool (200 credits/month):** Automatically absorbs overflow after the daily pool is exhausted and resets on your configured billing cycle day.
- **Quick-Deduct Controls:**
  - `Veo 3.1 Lite (4–8s)`: `-10 credits`
  - `Omni Flash 1.2 720p`: `-3 credits/sec` (4s / 5s / 6s / 8s)
  - `Omni Flash 1.2 Extension`: `-3 credits/sec` (4s / 6s / 7s)
  - `1080p Upscale (1–10s)`: `0 credits`
- **Gemini Notebook Studio Counter:** Tracks up to 10–15 Video Overviews per day.
- **Evergreen B-Roll Saver:** Surfaces remaining non-rollover daily credits with 1-click evergreen loop clip banking before your 24h reset.

### 4. Alternating 7-Day Production Planner
Interactive weekly workflow alternating **History Mysteries** (Mon/Wed/Fri/Sun) and **Tech & AI** (Tue/Thu/Sat) with five persistent checkboxes per day:
1. Generate Package
2. Create Notebook Short MP4
3. Generate 3 Flow Clips (30 credits) + Free 1080p Upscale
4. Assemble in CapCut
5. Upload & Toggle AI Label

---

## Tech Stack & Architecture

- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS v4, Lucide Icons
- **Backend:** Express + Vite middleware (`server.ts`) running on port `3000`
- **AI Engine:** `@google/genai` (server-side proxy at `POST /api/generate-package` with Google Search Grounding)
- **Persistence & Auth:** Firebase Authentication (Google Sign-In) & Cloud Firestore (`/users/{userId}/channels`, `/packages`, `/creditState`, `/creditLogs`, `/plannerDays`) secured by `firestore.rules`

---

## Project Structure

```text
├── server.ts                         # Express + Vite server & /api/generate-package Gemini endpoint
├── firebase-blueprint.json           # Firestore entity schemas & collection path definitions
├── firestore.rules                   # Hardened per-owner Firestore security rules
├── firebase-applet-config.json       # Provisioned Firebase web & database configuration
├── src/
│   ├── App.tsx                       # Dark-mode dashboard shell & sidebar navigation
│   ├── defaults.ts                   # Pre-loaded History & Tech channels + 7-day planner template
│   ├── types.ts                      # Shared TypeScript interfaces
│   ├── context/
│   │   └── WorkspaceContext.tsx      # Auth state, atomic seeding, and real-time Firestore listeners
│   ├── lib/
│   │   ├── firebase.ts               # Firebase SDK initialization & connection check
│   │   ├── firestoreError.ts         # Structured Firestore error reporting
│   │   └── firestoreService.ts       # Firestore CRUD, credit pool accounting, and planner mutations
│   └── components/
│       ├── AuthGate.tsx              # Google Sign-In landing view
│       ├── CommandCenterTab.tsx      # One-click package generator & saved episode archive
│       ├── ChannelsTab.tsx           # Channel preset viewer, editor, and creator
│       ├── WeeklyPlannerTab.tsx      # Alternating 7-day checklist & topic planner
│       ├── CreditTrackerTab.tsx      # AI Plus daily/monthly pools, quick-deducts, and activity log
│       ├── CopyButton.tsx            # One-click clipboard copy button
│       └── ErrorBoundary.tsx         # Runtime & Firestore recovery boundary
└── package.json
```

---

## Local Development & Scripts

1. **Install dependencies:**
   ```bash
   npm install
   ```
2. **Environment variables:**
   Configure `GEMINI_API_KEY` in your runtime environment (or `.env` locally, never committed).
3. **Run development server (Express + Vite on port 3000):**
   ```bash
   npm run dev
   ```
4. **Type-check & build production bundle:**
   ```bash
   npm run lint
   npm run build
   ```
5. **Lint Firestore security rules:**
   ```bash
   npx eslint firestore.rules
   ```
