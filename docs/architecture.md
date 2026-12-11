# Vritti Siddhi — Project Folder Architecture

This project is organized into five clear architectural domains while preserving all runtime entry points, Firebase configurations, and Vite/Express conventions:

## Folder Overview

- **`frontend/`** — React 19 + TypeScript + Tailwind CSS UI layer:
  - `main.tsx`, `App.tsx`, `index.css`
  - `components/` — All dashboard, job discovery, AI resume analyzer, smart application modal, application tracker, skill-gap, learning resources, and mock interview UI components.
  - `context/AppContext.tsx` — Centralized client state and Firebase Auth/Firestore orchestration.
  - `lib/appMode.ts` — Standalone PWA/mobile viewport mode detector.
- **`backend/`** — Node.js + Express backend & Gemini AI server:
  - `server.ts` — Express API server, Firebase Admin ID token verification, `.pdf`/`.docx`/`.txt` resume parsing, and Gemini AI endpoints (`/api/ai/*`, `/api/opportunities/*`, `/api/applications/*`, `/api/jobs/*`).
  - `jobSources.ts` — Real-time external job/internship feed aggregator (Greenhouse, Lever, Arbeitnow, Remotive, Jobicy, Himalayas, RemoteOK, Adzuna) and portal capability detector.
- **`database/`** — Client-side Firebase Firestore, Storage & reference data layer:
  - `firebase.ts` — Firebase initialization (`firebase-applet-config.json`), Auth, Storage upload helpers, and owner-scoped Firestore CRUD operations.
  - `mockData.ts` — Curated learning resources and baseline career-role skill references.
- **`shared/`** — Cross-layer TypeScript interfaces shared between `frontend/`, `backend/`, and `database/`:
  - `types.ts` — Canonical domain models (`Opportunity`, `ApplicationItem`, `UserProfile`, `ResumeRecord`, `MockInterviewSession`, `SkillGapReport`, etc.).
- **`docs/`** — Project documentation and architecture visuals:
  - `architecture.md` — Folder architecture and root entry-point documentation.
  - `security_spec.md` — Security rules and validation specification.
  - `images/` — System architecture & workflow diagrams.

## Files Intentionally Preserved at Root (`/`)

Moving the following files out of project root would break Vite, npm scripts, or Firebase CLI/RPC tooling:

- `server.ts` — Thin entry wrapper (`import './backend/server'`) preserving `"dev": "tsx server.ts"` and `"start": "tsx server.ts"`.
- `index.html` — Vite SPA HTML entry point serving `/frontend/main.tsx`.
- `public/` — Static public assets served at `/` (`/assets/aistudio/...`, `/favicon.ico`).
- `package.json`, `tsconfig.json`, `vite.config.ts`, `eslint.config.js`, `.env.example`, `metadata.json` — Standard workspace build, TypeScript, lint, and environment configs.
- `firebase-applet-config.json`, `firebase-blueprint.json`, `firestore.rules`, `storage.rules` — Expected at repository root by Firebase CLI, `@firebase/eslint-plugin-security-rules`, and `DeployRules` RPC.
