# HireX

A fast, local-first **Job Application Tracker & Career Pipeline Dashboard** built with React, TypeScript, Vite, and Tailwind CSS. Designed for running a focused, multi-track job search (A/B resume variants, JD fit scoring, outreach generation, and Notion CSV import/export) without heavy backend or Docker setup.

---

## Features

- **Executive Dashboard**
  - Live KPI cards: **Active Pipeline**, **Tier 1 Focus**, **Follow-Ups Due Today**, and **Interview Rate**.
  - **Action Queue & Follow-Ups Due** with one-click status advancement (`Mark Applied` / `Mark Outreach`).
  - **Tier 1 Active Pipeline** with direct links to tailored portfolio case studies.
  - **Resume A/B Analytics**, **Channel/Source Breakdown**, and **Pipeline Stage Funnel**.
- **JD Fit Scorer (1–5) & Resume Recommender**
  - Paste any Job Description and click **Score JD & Auto-Fill** to score fit (`1–5`), auto-select **Version A** vs. **Version B**, set priority tier, and surface matched keywords & watchouts.
- **1-Click Outreach Generator**
  - Generate and copy a tailored LinkedIn/recruiter message referencing your matched case study and live link.
- **All Applications Table & Status Board**
  - Searchable, filterable table (`Tier`, `Resume`, `Status`) with inline status editing and a slide-over detail drawer for JD notes, contacts, and outreach notes.
  - Kanban **Status Board** (`To Apply` → `Applied` → `Outreach Sent` → `Screen` → `Portfolio Review` → `Final` → `Offer`).
- **Target Companies Watchlist**
  - Track direct company career pages, apply rules, check-due status (7-day cadence), and log new Tier 1 applications in one click.
- **Notion CSV Import & Export**
  - Cleanly imports Notion database CSV exports (filtering placeholder rows and normalizing sources/statuses) and exports your updated pipeline back to CSV.
  - Local-first persistence via `localStorage`.

---

## Project Structure

```text
hireX/
├── index.html
├── package.json
├── tsconfig.json
├── vite.config.ts
└── src/
    ├── main.tsx
    ├── App.tsx                     # Root state, localStorage sync, CSV import/export, tabs
    ├── index.css                   # Tailwind CSS v4 entry
    ├── types.ts                    # JobApplication, TargetCompany, status & tier types
    ├── vite-env.d.ts
    ├── data/
    │   └── seed.ts                 # Starter pipeline & target company watchlist
    ├── utils/
    │   ├── csv.ts                  # Notion CSV importer & CSV exporter
    │   ├── jdScorer.ts             # JD fit scorer (1–5) & A/B resume recommender
    │   └── outreach.ts             # Tailored recruiter/LinkedIn outreach generator
    └── components/
        ├── ApplicationModal.tsx    # Slide-over drawer, JD scorer & outreach copy
        ├── BoardView.tsx           # Kanban pipeline board
        ├── DashboardView.tsx       # KPIs, follow-ups due, A/B & source analytics
        ├── StatusBadge.tsx         # Status, Tier, and Resume badges
        ├── TableView.tsx           # Searchable, filterable table with inline status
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
