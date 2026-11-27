# ✦ EUS Haute Atelier CRM — Ultra-Luxury Architecture & Interior Design CRM

A production-grade, enterprise-scale CRM built for **EUS Haute Atelier** — a premier interior architecture studio headquartered in Pune, India. Engineered for high-net-worth client relationship management, bespoke architectural estimations, site execution tracking, and live pipeline analytics.

---

## 🏛️ Quick Start — Running via Console

> **Note:** This workspace runs on **Bun** (located at `C:\Users\elite\.bun\bin\bun.exe`).

Open your terminal (PowerShell or CMD) in the project folder and run:

```bash
# Start local development server
C:\Users\elite\.bun\bin\bun.exe run dev

# Or if bun is in your system PATH:
bun run dev
```

Then navigate to: **[http://localhost:5173/](http://localhost:5173/)**

### Other Useful Commands

```bash
# Run full production build (TypeCheck + Vite bundling)
C:\Users\elite\.bun\bin\bun.exe run build

# Run unit tests
C:\Users\elite\.bun\bin\bun.exe test
```

---

## 🌟 Key Features & Architectural Capabilities

### 1. Lead Management & Intelligent Scoring
- **Bespoke Runway**: Visual Kanban board and high-density tabular view with real-time portfolio valuations.
- **Lead Scoring Engine (`src/lib/leadScoring.ts`)**:
  - Computes 0–100 score and tier (`★ A+ Ultra-VIP`, `A High Intent`, `B Qualified`, `C Low Priority`).
  - Evaluates capital budget (₹50L+ = +35pts), property scale (Penthouse/Villa = +25pts), pipeline velocity, and acquisition channel.
- **Smart Auto-Assignment**: Workload-balanced routing, budget-tier routing (₹40L+ mandates routed to Studio Owner/Manager), and round-robin.
- **Batch CSV / Excel Ingestion**: Drag-and-drop file upload with column auto-matching and pre-import duplicate phone detection.
- **Live Google Sheets Synchronization**: Bi-directional sync with Pune studio Google Sheet (`1AcxqO7egu1jXvA7wIfafBZenUEbVUdF4KoSXpUm7qJw`).

### 2. Follow-Up Engine & Audit Trail (Full Client History)
- **Zero Silent Completions**: Completing any interaction mandates capturing discussion outcomes and optional next cadence.
- **Permanent Audit Trail**: Every follow-up records:
  - **Who performed it** (`completedByName`)
  - **Stage at completion** (`stageAtCompletion`)
  - **Recorded outcome summary** (`outcomeSummary`)
  - **Exact timestamp** (`completedAt`)
- Follow-ups remain stored and visible in the client dossier throughout the life of the mandate until marked as lost.

### 3. Room-by-Room Architectural Scope Intake
- **Structured Scope Matrix**: Replaces free-text notes with structured deliverables across:
  - Living & Dining (False ceiling grids, TV paneling, Italian marble)
  - Modular Kitchen (Hafele/Hettich hardware, Acrylic/PU finishes, Quartz countertops)
  - Master Suite (Smoked glass wardrobes, velvet headboards, floating vanities)
  - Kids/Guest Bedroom, Bathrooms, and Home Automation
- Real-time scope valuation updates directly into the lead's budget.

### 4. Interactive BOQ & Client Proposal Builder
- Room-by-room line item breakdown with live calculations.
- Material Specification Tiers: Standard (Commercial Ply), Premium (BWP Marine), and Haute Luxury (PU/Veneer + Hafele).
- Discount concessions with role-based approval limits.
- Integrated 18% GST (CGST 9% + SGST 9%) calculations.
- Printable / PDF export view with studio letterhead, execution terms, and payment milestones.

### 5. Turnkey Project Commissioning & Execution
- **One-Click Lead → Active Project Conversion**: Automatically commissions active execution projects when a client pays a booking token.
- **6 Architectural Milestones**:
  1. 3D Concept & Walkthrough Sign-off
  2. GFC Working Drawings & Swatch Approvals
  3. Chakan MIDC Modular Factory Production
  4. On-Site Civil, False Ceiling & Electrical Fit-Out
  5. Modular Assembly, Quartz Countertop & Royale Painting
  6. Snag-List Closure, Deep Clean & Handover
- **4-Stage Payment Milestone Schedule**: 10% Booking Token (received), 40% Design Release, 40% Material Dispatch, 10% Handover.

---

## 📂 Architecture & Folder Structure

```
Lead_Tracker/
├── src/
│   ├── components/            # Shared UI and specialized modals
│   │   ├── followups/         # FollowUpDetailModal (Interaction log)
│   │   ├── layout/            # AppLayout, DesktopSidebar, ExecutiveHeader, etc.
│   │   ├── leads/             # MonogramAvatar, StageBadges, CsvImportModal, etc.
│   │   ├── quotations/        # BoqBuilderModal
│   │   └── ui/                # Core accessible primitives (Button, Input)
│   ├── config/                # Centralized app configuration (appConfig.ts)
│   ├── data/                  # Real seed data (62 Pune studio leads)
│   ├── features/              # Feature-based architecture slices
│   │   ├── analytics/         # Dashboard & Reports
│   │   ├── followups/         # Follow-up engine & Calendar
│   │   ├── leads/             # Pipeline runway & Lead Dossier
│   │   ├── projects/          # Site execution & Milestones
│   │   └── quotations/        # BOQ builder & Pricing
│   ├── hooks/                 # Custom React hooks (usePermission)
│   ├── lib/                   # Utility libraries & business logic engines
│   │   ├── leadScoring.ts     # Lead scoring & auto-assignment
│   │   ├── logger.ts          # Centralized diagnostic logger
│   │   ├── pipeline.ts        # 16-stage architectural pipeline definitions
│   │   ├── projectConversion.ts # Lead to Project conversion engine
│   │   └── utils.ts           # Currency conversion, formatting, daysSince
│   ├── pages/                 # Route-level views (Dashboard, Leads, etc.)
│   ├── schemas/               # Zod runtime validation schemas
│   ├── services/              # External services (googleSheetService.ts)
│   ├── store/                 # Zustand state stores with versioned persistence
│   ├── tests/                 # Unit tests (crm.test.ts)
│   ├── types/                 # TypeScript interfaces and domain models
│   ├── App.tsx                # Route registry with ErrorBoundary & Lazy Loading
│   ├── main.tsx               # Application bootstrap
│   └── index.css              # Global styles & design system tokens
├── AUDIT.md                   # Complete Phase 0 Technical Audit
├── CLEANUP.md                 # Complete Phase 1 Cleanup Log
├── CHANGELOG.md               # Master Project Changelog
├── package.json               # Package manifests & scripts
├── tailwind.config.js         # Design tokens & color extensions
├── tsconfig.json              # Strict TypeScript configuration
└── vite.config.ts             # Vite build & chunk splitting configuration
```

---

## 🛠️ How to Add a New Feature

Follow this standardized workflow to extend the CRM:

1. **Define Schema & Types**:
   - Add data interfaces in `src/types/index.ts`.
   - Add runtime validation schemas in `src/schemas/`.
2. **Update Store Slice**:
   - Add state and mutation methods to the relevant Zustand store in `src/store/`.
   - Increment storage version if modifying persisted structures.
3. **Build Feature Component**:
   - Place components in `src/components/<feature>/` or `src/features/<feature>/`.
   - Use design system tokens (`card-luxe`, `btn-gold-luxe`, `text-gold-gradient`).
4. **Write Unit Tests**:
   - Add tests to `src/tests/crm.test.ts`.
   - Verify with `bun test`.
5. **Verify Build**:
   - Run `bun run build` to confirm zero TypeScript or bundler errors.

---

## 🔒 Security & Data Integrity

- **Zod Runtime Validation**: All inbound leads, touchpoint outcomes, and quotations are validated at runtime against strict schemas.
- **Safe Persistence**: Stores use versioned migrations to prevent corrupted `localStorage` caches from breaking page renders.
- **Error Boundaries**: Root-level error boundary with automated cache-clearing recovery button.

---

## 📜 License & Ownership

Confidential & Proprietary to **EUS Haute Atelier Interior Design Studio**, Pune, Maharashtra, India.
All rights reserved © 2026.
