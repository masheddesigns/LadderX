# LadderX

[![Live App](https://img.shields.io/badge/Live_App-ladderx.vercel.app-4f46e5?style=flat-square)](https://ladderx.vercel.app/)
[![React](https://img.shields.io/badge/React-19-61dafb?style=flat-square&logo=react&logoColor=black)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-Strict-3178c6?style=flat-square&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-v4-06b6d4?style=flat-square&logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![PWA Ready](https://img.shields.io/badge/PWA-Installable-10b981?style=flat-square)](https://ladderx.vercel.app/)

**Live App:** [ladderx.vercel.app](https://ladderx.vercel.app/)

> **Open-source ATS Resume Builder, Cover Letter Studio, Screenshot/Text Job Importer, Career Ladder & Job Application Tracker** — 100% client-side PWA with optional private Google Drive sync.

A fast, mobile-first career workspace built with React, TypeScript, Vite, Tailwind CSS, Framer Motion, Tesseract.js, and `@react-pdf/renderer`. Designed for any job seeker (engineers, designers, product managers, analysts, operations, healthcare, finance) to build ATS-ready resumes, generate tailored cover letters, import jobs from screenshots/links/text, and track their pipeline—with zero third-party tracking.

---

## Key Features

### 1. Google Docs-Style Resume Builder & Vector PDF Export
- **Import Old Resumes (`.pdf`, `.docx`, `.txt`, or Paste):** Extracts text and **embedded hyperlink URLs** (LinkedIn, GitHub, Portfolio, project links, credentials) directly in the browser using `pdfjs-dist` and `mammoth`.
- **6 ATS-Friendly Templates:**
  - `Google Docs Classic` · `OpenResume (Top Bar)` · `Modern Accent (Reactive)` · `RenderCV (Centered)` · `Two-Column Sidebar` · `Compact 1-Page`
- **Full Section & Layout Control:**
  - Independent, reorderable (`↑` / `↓`), hideable (`👁`), and renameable sections: **Summary**, **Core Skills**, **Languages**, **Work Experience**, **Projects**, **Education**, **Certifications**, and **Custom Sections** (with 1-click presets for *Awards*, *Publications*, *Volunteer*, *Interests*, and *References*).
  - **Select Text → Turn into Link (`⌘K` / `Ctrl+K`):** Highlight any text in bullets, certifications, or custom sections to convert it into a clickable link.
  - **Typography & Page Controls:** Font family (`Sans` / `Serif`), accent color, font size, line spacing, page margins, zoom, and live multi-page A4 preview.
- **1-Click Vector `.pdf` Download:** Generates selectable, clickable multi-page A4 PDFs via `@react-pdf/renderer`, plus clean `@media print` support.

### 2. Universal ATS Rating, Bullet Coach & Cover Letter Studio
- **OpenResume + Resume-Matcher ATS Rubric (`0–100`):** Audits Contact & Links, Headline & Summary, Impact & Action-Verb Openers, Skills/Projects/Education, and Layout Safety with a visual **ATS Score Ring** and 5 section progress bars.
- **Inline Work Experience Bullet Coach:** Flags passive openers, missing action-verb starters, missing metrics (`%`, `$`, users), and >40-word bullets as you type.
- **Resume Improvement & Recognition Coach:** Cross-references your active resume against all saved Job Descriptions in your tracker, showing section-by-section advice, 1-click `+ Add from JDs` skill chips, and recognition tips.
- **Cover Letter Studio:** Generates tailored cover letters in 4 frameworks (**Impact & Metrics**, **Startup Builder**, **Senior / Exec**, **Short / Referral**) with JD keyword weaving, email subject line, and matching **A4 PDF export**.
- **Share with HR Pack:** Generates a zero-backend read-only `#share=...` resume link + editable HR intro message.

### 3. Smart Application Tracker, Quick Import & Career Ladder
- **Quick Import (Text, Multi-Screenshot OCR, Posters & 1-Click Bookmarklet):** Paste LinkedIn/Naukri/Indeed text, scan single or multiple screenshots (`tesseract.js` with dark-mode preprocessing), extract hiring posters (including `www.` URLs, HR emails, and split-line titles), parse relative dates (`2 days ago`) & multi-currency salaries (`LPA`, `USD`, `GBP`, `EUR`, `AED`), or grab open jobs in 1 click with the **Send to LadderX** bookmarklet.
- **Regional Job Boards & Duplicate Protection:** Grouped presets for **India, US, UK, UAE & Global** portals, plus automatic duplicate detection with **Open Existing** and **Merge & Update**.
- **Executive Dashboard, Digest & Career Ladder:** Live **Job Search Digest** (`Day N`, daily goal, streak, pace), **Career Ladder & Income Growth** (4-stage interactive unlock checklist, readiness breakdown, target role goal), **Candidate Profile & Workspace Audit**, and color-coded **Pipeline Stages**.
- **Table, Bulk Actions & Kanban Board:** Bulk-select checkboxes, **21d+ Stale** badges, **45-day Auto-Expire Ghosted** (configurable `30d / 45d / 60d / Never`), Status Timeline, and a color-coded **Board** with status sub-tabs, sort controls, and web drag-and-drop.
- **Target Companies Watchlist & Goal-Based Onboarding:** Track direct career pages with 7-day check reminders, plus a first-visit onboarding flow that routes resume-only or full-pipeline users straight to their goal.

### 4. Private Google Drive Sync, Auto-Save & Mobile-First PWA
- **Google Sign-In & Drive Cloud Sync:** Optional OAuth sign-in syncs resumes, applications, and watchlist privately to your own Google Drive (`drive.appdata` hidden app folder) across desktop and mobile.
- **Instant Auto-Save & Spring Animations:** All resume edits auto-save locally with a sticky editor status bar (`Saved changes` / `All changes auto-saved`) and Framer Motion transitions (`prefers-reduced-motion` aware).
- **Mobile-First PWA & Settings:** Installable on iOS/Android with a sliding bottom navigation bar, mobile **Edit / A4 Preview** switcher, persistent field labels, editable app version badge, one-tap **Delete All**, full `.json` backup/restore, Notion-compatible `.csv` import/export, and built-in **Privacy Policy** (`/privacy`) & **Terms** (`/terms`).

---

## Project Structure

```text
ladderX/
├── index.html
├── package.json
├── vercel.json
    ├── vite.config.ts                  # Vite + Tailwind v4 + PWA manifest & share_target
    ├── public/
    │   └── logo.png                    # LadderX app & PWA icon
    └── src/
        ├── App.tsx                     # Root state, onboarding, auto-expire, toast & Drive sync
        ├── index.css                   # Theme tokens, PWA safe-area rules, A4 @media print
        ├── types.ts                    # ResumeDocument, JobApplication, TargetCompany types
        ├── data/
        │   ├── jobSources.ts           # India, US, UK, UAE & Global job boards + URL matcher
        │   └── seed.ts                 # Blank resume factory & optional demo data
        ├── utils/
        │   ├── applicationParser.ts    # Text, multi-screenshot OCR, poster & URL parser + dedup
        │   ├── atsScorer.ts            # OpenResume/Resume-Matcher ATS rubric & bullet coach
        │   ├── careerLadder.ts         # 4-stage Career Ladder, skill gaps & profile audit
        │   ├── coverLetter.ts          # 4-tone Cover Letter generator & matching A4 PDF export
        │   ├── csv.ts                  # Notion CSV importer (with dedup) & CSV exporter
        │   ├── googleDriveSync.ts      # Google OAuth & private Drive appDataFolder sync
        │   ├── jdScorer.ts             # Unified Application JD fit scorer (1-5)
        │   ├── outreach.ts             # Tailored recruiter outreach generator
        │   ├── pdfExport.tsx           # @react-pdf/renderer multi-page A4 vector PDF export
        │   ├── resumeParser.ts         # PDF/DOCX text & coordinate-matched link extractor
        │   └── shareResume.ts          # Compressed #share=... URL encoder & HR intro pack
        └── components/
            ├── ApplicationModal.tsx    # Quick Import, duplicate merge, salary, timeline & JD scorer
            ├── BoardView.tsx           # Color-coded Kanban with status sub-tabs, sort & D&D
            ├── CoverLetterModal.tsx    # Cover Letter Studio with 4 frameworks & A4 PDF export
            ├── DashboardView.tsx       # Job Search Digest, KPIs, Career Ladder & Profile Audit
            ├── GoogleIcon.tsx          # Official multi-color Google G icon
            ├── OnboardingModal.tsx     # Goal-based first-visit onboarding router
            ├── PrivacyModal.tsx        # In-app Privacy Policy (/privacy)
            ├── ResumePreview.tsx       # Live auto-scaled multi-page A4 preview
            ├── ResumesView.tsx         # Resume builder, ATS ring, bullet coach & sticky auto-save
            ├── ShareResumeModal.tsx    # Read-only share link & HR intro pack modal
            ├── SharedResumeView.tsx    # Public read-only shared resume viewer
            ├── StatusBadge.tsx         # Stage color system, status, tier & resume badges
            ├── SupportModal.tsx        # Settings, Drive sync, version edit, auto-expire & Delete All
            ├── TableView.tsx           # Searchable table, 21d+ stale flags & bulk actions
            ├── TermsModal.tsx          # In-app Terms of Service (/terms)
            └── WatchlistView.tsx       # Target companies watchlist & weekly check tracker
```

---

## Getting Started

```bash
# Install dependencies
bun install   # or npm install

# Start local dev server
bun run dev   # or npm run dev

# Type-check and build for production
bun run build # or npm run build
```

### Optional: Enable Google Drive Cloud Sync Locally
Create a `.env` file (or set in Vercel Environment Variables) with your Google OAuth Web Client ID:
```bash
VITE_GOOGLE_CLIENT_ID=your-google-oauth-client-id.apps.googleusercontent.com
```
