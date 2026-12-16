# LadderX

**Live App:** [ladderx.vercel.app](https://ladderx.vercel.app/)

A fast, mobile-first **ATS Resume Builder, JD Matcher, and Job Application Tracker** built with React, TypeScript, Vite, Tailwind CSS, Framer Motion, and `@react-pdf/renderer`. Designed for any job seeker (engineers, designers, product managers, analysts, operations) to create tailored resumes, check ATS scores, and run an organized job search—100% locally in the browser.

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

### 2. Universal ATS Rating & JD Keyword Matcher
- **Live ATS Score (`0–100`):** Audits contact & links, summary length, quantified impact & action verbs, bullet hygiene (flags passive openers & overly long bullets), skills/education, and ATS layout safety.
- **JD Keyword Match (`%`):** Extracts 2-word phrases (bigrams), stemmed keywords, and cross-industry aliases from any pasted Job Description, weighting experience hits higher than skills-only hits.
- **1-Click Tailored Cover Letter:** Generates and copies a tailored cover letter from your active resume and target JD.

### 3. Job Application Tracker, Dashboard & Watchlist
- **Executive Dashboard:** Live KPIs (`Active Pipeline`, `Tier 1 Focus`, `Follow-Ups Due`, `Interview Rate`), **Action Queue**, **Resume Performance**, **Channel Breakdown**, and **Pipeline Stages**.
- **Applications Table & Kanban Board:** Search, filter (`Tier`, `Resume`, `Status`), inline status updates, slide-over detail drawer with **Score JD vs Resume (`1–5`)** and **Generate & Copy Outreach**, and Kanban stage progression.
- **Target Companies Watchlist:** Track direct company career pages, 7-day check reminders, and 1-click **Log Apply**.
- **Mobile-First PWA & Backups:** Installable on iOS/Android with a bottom navigation bar, mobile **Edit / A4 Preview** switcher, full `.json` backup/restore, and Notion-compatible `.csv` import/export.

---

## Project Structure

```text
ladderX/
├── index.html
├── package.json
├── vercel.json
├── vite.config.ts                  # Vite + Tailwind v4 + PWA manifest
├── public/
│   └── logo.png                    # LadderX app & PWA icon
└── src/
    ├── App.tsx                     # Root state, MotionConfig, responsive nav, backup/CSV
    ├── index.css                   # Theme tokens, custom scrollbars, A4 @media print rules
    ├── types.ts                    # ResumeDocument, JobApplication, TargetCompany types
    ├── data/
    │   └── seed.ts                 # Blank resume factory & optional generic demo data
    ├── utils/
    │   ├── atsScorer.ts            # Universal ATS rating, bigram JD matcher & cover letter
    │   ├── csv.ts                  # Notion CSV importer & CSV exporter
    │   ├── jdScorer.ts             # Application JD fit scorer (1-5)
    │   ├── outreach.ts             # Tailored recruiter outreach generator
    │   ├── pdfExport.tsx           # @react-pdf/renderer multi-page A4 vector PDF export
    │   └── resumeParser.ts         # PDF/DOCX text & coordinate-matched link extractor
    └── components/
        ├── ApplicationModal.tsx    # Animated slide-over drawer, JD scorer & outreach copy
        ├── BoardView.tsx           # Kanban pipeline board
        ├── DashboardView.tsx       # KPIs, follow-ups due, resume & source analytics
        ├── ResumePreview.tsx       # Live auto-scaled multi-page A4 preview
        ├── ResumesView.tsx         # Resume builder, ATS panel, ⌘K links & mobile switcher
        ├── StatusBadge.tsx         # Status, Tier, and Resume badges
        ├── TableView.tsx           # Searchable table & mobile card list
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
