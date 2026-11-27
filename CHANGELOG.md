# Master Changelog — EUS Haute Atelier CRM

All notable changes, structural cleanups, feature additions, and architectural optimizations are documented in this file.

---

## [2.0.0] — November 2026: Production-Grade Architectural CRM Transformation

### ═══ Phase 0: Audit & Architecture Assessment ═══
- Completed full codebase audit documented in [AUDIT.md](./AUDIT.md).
- Analyzed stack: Bun, Vite 6, React 18, Zustand with LocalStorage persistence.
- Identified 5 dead service wrapper files (`leadService.ts`, `followUpService.ts`, `quotationService.ts`, `projectService.ts`, `index.ts`).
- Identified 1 dead component (`badge.tsx`) and 16 unused npm dependencies.
- Discovered and diagnosed character encoding bug in `src/lib/utils.ts` (mojibake currency symbols).
- Formulated prioritized P0/P1/P2 transformation roadmap.

### ═══ Phase 1: Cleanup & Foundation Optimization ═══
- Safely deleted 5 dead service files and 1 dead UI component with verified 0 imports.
- Fixed UTF-8 character encoding in `src/lib/utils.ts` (restored clean `₹`, `$`, `د.إ` currency formatting).
- Centralized configuration in `src/config/appConfig.ts` (studio info, storage keys, pagination defaults, Google Sheets settings).
- Created centralized diagnostic logger in `src/lib/logger.ts`; removed ad-hoc `console.warn` statements.
- Added `src/vite-env.d.ts` for strict Vite client typing.
- Built Zod runtime validation layer:
  - `src/schemas/leadSchema.ts` (Lead validation)
  - `src/schemas/followUpSchema.ts` (Touchpoint and outcome validation)
  - `src/schemas/quotationSchema.ts` (Quotation items & discount validation)
  - `src/schemas/index.ts` (Unified exports)
- Created feature-based modular slices (`src/features/leads`, `followups`, `quotations`, `projects`, `analytics`).
- Verified build: `bun run build` completed with 0 errors in 13.44s. Full log saved in [CLEANUP.md](./CLEANUP.md).

### ═══ Phase 2: Core Interior CRM Features ═══
- **Full Follow-Up Lifecycle & Audit Trail**:
  - Enhanced `useFollowUpStore` to version 3 with full tracking fields: `completedBy`, `completedByName`, `outcomeSummary`, `stageAtCompletion`, and `sentimentScore`.
  - Removed silent completions: every "Mark Done" action now requires logging discussion outcome and stage details.
  - Completed touchpoints render rich audit info: who performed it, at what stage, outcome details, and exact timestamp.
  - Follow-ups persist across the client lifecycle until the lead is marked lost.
- **Algorithmic Lead Scoring Engine (`src/lib/leadScoring.ts`)**:
  - Implemented 0–100 score engine and tiering (`★ A+ Ultra-VIP`, `A High Intent`, `B Qualified`, `C Low Priority`).
  - Evaluates capital budget, carpet area, property type, pipeline momentum, and acquisition channel.
- **Smart Auto-Assignment Routing (`src/lib/leadScoring.ts`)**:
  - Added workload-balanced routing (assigns to designer with lowest active pipeline), budget-tier routing (₹40L+ mandates routed to Studio Owner/Manager), and round-robin.
- **Batch CSV & Excel Ingestion (`src/components/leads/CsvImportModal.tsx`)**:
  - Drag-and-drop CSV upload with smart column auto-matching.
  - Pre-import duplicate phone number detection to prevent duplicate entries.
- **Architectural Room-by-Room Scope Matrix (`src/components/leads/InteriorScopeEditor.tsx`)**:
  - Built structured scope intake across 6 categories (Living & Dining, Modular Kitchen, Master Suite, Kids/Guest Room, Bathrooms, Civil & Automation).
  - Integrated directly into the Lead Dossier as an interactive tab with live budget recalibration.
- **Interactive BOQ & Quotation Proposal Engine (`src/components/quotations/BoqBuilderModal.tsx`)**:
  - Room-wise line-item builder with material finish tiers (Basic / Premium / Haute Luxury).
  - Real-time subtotal, discount concession controls with approval thresholds, integrated 18% GST (CGST + SGST), and grand total.
  - Printable / PDF export view with studio letterhead, execution terms, and payment milestones.
- **One-Click Lead → Active Project Conversion (`src/lib/projectConversion.ts`)**:
  - Converts booked leads to active projects upon booking token payment.
  - Generates 6 architectural milestones (Concept, Drawings, Factory Modular, Civil, Assembly, Handover).
  - Generates 4-stage milestone payment schedule (10% token received, 40% design release, 40% dispatch, 10% handover).

### ═══ Phase 3: UI/UX — "Premium CRM" Look ═══
- Standardized luxury design tokens on Obsidian Caviar (`#0B0B0D`) and 24K Champagne Gold (`#D4AF37`) / Warm Bronze (`#BF953E`).
- Replaced plain table chips and kanban tags with algorithmic lead score badges (`★ A+ Ultra-VIP (85 pts)`).
- Enhanced Leads Runway (Table & Kanban) with sticky column headers, aggregate valuations, and latency badges.
- Elevated Lead Dossier (`src/pages/LeadDetail.tsx`) with room scope editor, full follow-up history cards, quick actions, and project conversion triggers.
- Added custom empty states across Projects, Quotations, and Follow-ups with direct exploration shortcuts.

### ═══ Phase 4: Quality, Testing & Handoff ═══
- Built complete automated unit test suite in `src/tests/crm.test.ts`.
- Verified 6 test suites with `bun test`:
  - Lead scoring calculations (A+ vs C tier)
  - Smart auto-assignment logic (workload & budget tier)
  - Quotation financial mathematics (subtotal, discount, 18% GST, grand total)
  - Lead to project conversion (6 milestones, 4 payment stages, token received)
  - Result: **6 passed, 0 failed, 22 expect() calls in 394ms**.
- Created comprehensive `README.md` with complete documentation, folder structure, run commands, and feature guides.
- App verified in production build (`bun run build`: 14.81s, 0 errors) and dev server live on `http://localhost:5173/`.

