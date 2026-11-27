# EUS Haute Atelier CRM — Comprehensive Technical & Product Audit

**Version:** 1.0.0  
**Date:** November 2026  
**Author:** Senior Full-Stack Architect & Product Designer  
**Scope:** Architecture, Code Quality, Performance, Security, UI/UX, and Feature Gap Analysis vs. Top Interior Design CRMs (HubSpot, LeadMaster, Foyr, Ivy).

---

## 1. Executive Summary & Architecture Overview

The **EUS Haute Atelier CRM** is a single-page React 18 application built with Vite and TypeScript, designed for a luxury interior architecture & design studio in Pune, India. 

### Architecture Diagram

```mermaid
graph TD
    subgraph Client [Browser Client (React 18 + Vite)]
        Router[React Router v6]
        
        subgraph UI [UI & View Layer]
            AppLayout[AppLayout / Nav / Header]
            Dashboard[Dashboard View]
            Leads[Leads List & Kanban]
            LeadDetail[Lead Dossier & Detail]
            FollowUps[Follow-Up Engine]
            Quotations[BOQ & Quotations]
            Projects[Project Execution]
            Team[Team & Performance]
            Reports[Reports & Analytics]
            Calendar[Studio Calendar]
        end

        subgraph State [Zustand State Stores]
            useLeadStore[useLeadStore]
            useFollowUpStore[useFollowUpStore]
            useQuotationStore[useQuotationStore]
            useProjectStore[useProjectStore]
            useAuthStore[useAuthStore]
            useUiStore[useUiStore]
            useNotificationStore[useNotificationStore]
        end

        subgraph Storage [Persistence & Remote Services]
            LocalStorage[(Browser LocalStorage)]
            SheetService[googleSheetService.ts]
        end
    end

    subgraph External [External Services]
        GoogleSheet[(Google Sheets Live CSV Sync)]
        WhatsAppAPI[WhatsApp Click-to-Chat / Web]
    end

    Router --> AppLayout
    AppLayout --> UI
    UI --> State
    State --> LocalStorage
    useLeadStore <--> SheetService
    SheetService <--> GoogleSheet
    UI --> WhatsAppAPI
```

### Technology Stack Matrix

| Layer | Current Implementation | Target Production Grade |
|---|---|---|
| **Runtime & Bundler** | Bun 1.x / Vite 6.0.5 | Vite 6 + Bun (Production build optimized) |
| **Language & Typing** | TypeScript 5.7.2 (`strict: true`, but lax unused flags) | TypeScript Strict + Zod Runtime Validation |
| **Framework** | React 18.3.1 (SPA with React Router 6.28.1) | React 18.3.1 with Feature-Sliced Modules |
| **State Management** | Zustand 5.0.3 with `persist` to LocalStorage | Zustand 5 with structured slices & indexed cache |
| **Styling & Design System**| Tailwind CSS 3.4.17 + raw CSS variables (`tokens.css`) | Refined Tailwind Design System (Luxury Warm Bronze/Gold) |
| **UI Components** | Custom inline components + partial shadcn-like UI | Reusable Component Library (Button, Input, Modal, Table) |
| **Icons & Media** | Lucide React 0.469.0 | Lucide React |
| **Data Synchronization** | Unidirectional Google Sheets CSV parser (`tq?tqx=out:csv`) | Bi-directional Sync + CSV/Excel Import + Webhook API |
| **Authentication & RBAC**| Simulated client-side switch in `useAuthStore` | Session-based / JWT Mock Auth with robust RBAC guards |

---

## 2. Code Quality & Dead Code Audit

### A. Dead / Unused Files (Verified via Full Codebase Search)

1. **`src/services/leadService.ts` (1.7KB)**: 100% dead code. It is an unused abstraction wrapper around `useLeadStore.getState()`. No component imports it.
2. **`src/services/followUpService.ts` (0.8KB)**: 100% dead code. Wraps `useFollowUpStore.getState()`. Unused.
3. **`src/services/quotationService.ts` (1.1KB)**: 100% dead code. Wraps `useQuotationStore.getState()`. Unused.
4. **`src/services/projectService.ts` (1.2KB)**: 100% dead code. Wraps `useProjectStore.getState()`. Unused.
5. **`src/services/index.ts` (0.1KB)**: 100% dead code. Re-exports the unused services above.
6. **`src/components/ui/badge.tsx` (1.3KB)**: 100% dead code. Custom badges (`StageBadges.tsx`, `TemperatureBadge`) or inline Tailwind classes are used everywhere instead.

### B. Unused Dependencies in `package.json`

The following packages are installed in `package.json` and taking up space in `node_modules` / lockfile, but have **0 import statements** in `src/`:

| Unused Dependency | Purpose | Status in Codebase |
|---|---|---|
| `@dnd-kit/core` | Drag & Drop | Installed, never imported (Kanban uses buggy native HTML5 drag) |
| `@dnd-kit/sortable` | Drag & Drop lists | Installed, never imported |
| `@dnd-kit/utilities` | Drag & Drop utils | Installed, never imported |
| `@hookform/resolvers` | React Hook Form Zod resolver | Installed, never imported |
| `react-hook-form` | Form state management | Installed, never imported (raw `useState` used in forms) |
| `zod` | Schema validation | Installed, never imported (no runtime validation) |
| `framer-motion` | Micro-animations | Installed, listed in `vite.config.ts` manual chunks, never imported |
| `@radix-ui/react-avatar` | Accessible avatar | Installed, never imported |
| `@radix-ui/react-dialog` | Accessible modal | Installed, never imported |
| `@radix-ui/react-dropdown-menu` | Dropdowns | Installed, never imported |
| `@radix-ui/react-popover` | Popovers | Installed, never imported |
| `@radix-ui/react-select` | Accessible select | Installed, never imported |
| `@radix-ui/react-separator` | Dividers | Installed, never imported |
| `@radix-ui/react-slot` | Polymorphic components | Installed, never imported |
| `@radix-ui/react-switch` | Toggle switch | Installed, never imported |
| `@radix-ui/react-tabs` | Tab panels | Installed, never imported |
| `@radix-ui/react-tooltip` | Tooltips | Installed, never imported |

> **Action Item**: We must leverage `zod`, `react-hook-form`, `@dnd-kit`, and `framer-motion` for Phase 1 & 2 instead of letting them sit as dead weight, and remove unused Radix primitives.

### C. Console Statements & Tech Debt

- **`AppLayout.tsx:24`**: `console.warn('Initial Google Sheet background sync notice:', e.message);` — Needs centralized logger or toast notification.
- **Encoding Bug (Mojibake) in `src/lib/utils.ts`**:
  Lines 46, 52, 60, 63, 67, 70 contain corrupted non-ASCII characters:
  - `return 'â‚¹0';` (corrupted Indian Rupee symbol `₹0`)
  - `return 'Ø¯.Ø¥ ...'` (corrupted UAE Dirham `د.إ`)
  - `return 'â‚¹${cr}Cr'` (corrupted Indian Rupee symbol `₹`)

---

## 3. Performance & Architecture Bottlenecks

1. **Monolithic Page Components**:
   - `src/pages/Team.tsx` is **53.5KB** in a single file with multiple modal dialogs, role permissions editors, and sales targets all inline.
   - `src/pages/FollowUps.tsx` is **36KB** with inline calendar strips, filters, card lists, and snooze popups.
   - `src/pages/LeadDetail.tsx` is **33.8KB** with 6 tab panels inline.
   - `src/pages/Dashboard.tsx` is **33.1KB** with all chart aggregations, metrics, and cards inline.
2. **Missing Pagination & Large Array Iteration**:
   - `leads.filter(...)` and `.map(...)` run repeatedly across all leads on every keystroke or tab switch.
   - While currently holding 62 leads, an active interior firm processes 500–5,000 inquiries annually. Without virtualized lists or pagination, rendering will experience frame drops.
3. **LocalStorage Quota Failure Risk**:
   - `localStorage` has a strict browser ceiling of **5MB** to **10MB**.
   - Storing all leads, full follow-up logs, quotation line-items, project milestones, site updates, and activity logs in `localStorage` keys (`eus_lead_storage`, `eus_followup_storage`, etc.) will eventually throw `QuotaExceededError`.
4. **Misconfigured Vite Bundle Chunks**:
   - In `vite.config.ts`, `vendor-motion: ['framer-motion']` creates an unnecessary chunk for an un-imported package.
   - CSS code splitting is enabled but several styles in `tokens.css` and `index.css` overlap with Tailwind utility classes.

---

## 4. Security & Data Integrity Audit

1. **Zero Server-Side Authentication**:
   - The app runs entirely in client-side memory and `localStorage`.
   - The "Login" page simply reads `users[0]` and writes to `useAuthStore`. Any user can open DevTools and grant themselves `owner` permissions (`useAuthStore.getState().switchRole('owner')`).
2. **Missing RBAC Enforcement**:
   - `usePermission` is purely decorative. It hides buttons (e.g. `canDeleteLead`), but the underlying store actions (`deleteLead`, `addLead`, `updateLead`) have zero validation on who is executing them.
3. **Unsanitized Inputs & Injection Vulnerability**:
   - Inputs in `QuickAddModal.tsx`, `LeadDetail.tsx`, and `FollowUpDetailModal.tsx` take raw text and store it directly without trim, sanitization, or Zod validation schemas.
4. **Hardcoded Google Sheet Credentials**:
   - Google Sheet ID `1AcxqO7egu1jXvA7wIfafBZenUEbVUdF4KoSXpUm7qJw` is committed directly in `googleSheetService.ts`.

---

## 5. UI/UX Consistency & Design System Audit

1. **Design Tokens vs. Hardcoded Values**:
   - Three competing color systems are in play:
     1. CSS Variables in `tokens.css` / `index.css` (`--ink`, `--surface`, `--bronze`, `--gold`).
     2. Hardcoded Tailwind classes (`text-gold`, `bg-gold/10`).
     3. Arbitrary hex codes (`#25D366` for WhatsApp, `#0C0C0E` in HTML meta, `#A47551` in pipeline stages).
2. **Light / Dark Mode Deficiencies**:
   - The application defaults to dark mode ("Obsidian & Gold"). When toggled to light mode, multiple cards retain dark gradients or unreadable high-contrast borders.
3. **Kanban Usability on Mobile**:
   - The Kanban board uses native HTML5 drag-and-drop (`onDragStart`, `onDrop`), which fails on mobile/tablet touch screens. Interior designers and site supervisors visiting project sites on iPads cannot drag cards.
4. **Broken Character Rendering**:
   - Corrupted currency symbols display `â‚¹` instead of `₹` on valuations, pipeline totals, and budgets.

---

## 6. Feature Gap Analysis (vs. Top Interior Design CRM)

| Feature | Current State | Top Interior CRM Standard (Foyr, Ivy, HubSpot) | Gap Severity |
|---|---|---|---|
| **Lead Capture** | Manual + Google Sheets CSV sync | Manual, CSV drag-and-drop, Website Webhooks, Meta Ads webhook, WhatsApp API | **HIGH** |
| **Duplicate Detection** | Basic 10-digit phone match | Phone, email, fuzzy name matching, merge duplicate tool | **MEDIUM** |
| **Lead Scoring** | Static manual temperature (Hot/Warm/Cold) | Dynamic algorithmic score (Budget, BHK, Timeline, Engagement velocity) | **HIGH** |
| **Auto-Assignment** | Round-robin in sheet service | Workload-based, Zone/City-based, Budget tier routing | **MEDIUM** |
| **Requirement Gathering** | Single free-text `requirementsNotes` field | Room-by-room scope checklist (Kitchen, Living, Bedrooms, Wardrobes, Civil, Automation) | **CRITICAL** |
| **BOQ / Quotation Builder** | Static mockup table | Room-wise line items, material finishes (Laminate/Acrylic/PU), GST calculation, versioning (v1, v2), branded PDF export | **CRITICAL** |
| **Follow-Up Management** | Improved in v3 store, but modal disconnected from quick actions | Cadence automation, "Today's Tasks" dashboard, full audit timeline with stage stamping | **HIGH** |
| **Project & Site Execution** | Static progress checklist | Milestones (Design, Civil, Modular, Handover), photo gallery updates, snag-list tracker | **HIGH** |
| **Payments & Invoicing** | Basic list in project store | Milestone payment schedules (10% token, 40% production, 40% dispatch, 10% handover), GST invoices | **HIGH** |
| **Design Attachments** | Mocked file list | 2D/3D render uploads, floor plan viewer, moodboards | **MEDIUM** |
| **Global Search** | Command palette matches basic strings | Fuzzy Cmd+K search across Leads, Follow-ups, Quotations, Phone numbers, Projects | **MEDIUM** |

---

## 7. Prioritized Implementation Roadmap

### 🔴 Phase 1: Cleanup, Modern Architecture & Foundation (P0)
1. **Clean Dead Code**: Delete unused services (`leadService.ts`, `followUpService.ts`, `projectService.ts`, `quotationService.ts`, `badge.tsx`), fix package dependencies.
2. **Fix Encoding Bug**: Restore clean UTF-8 currency symbols (`₹`, `$`, `AED`).
3. **Feature-Based Modular Structure**: Refactor `src/pages` into clean modular feature slices:
   - `src/features/leads` (list, kanban, detail, capture)
   - `src/features/followups` (engine, scheduler, history)
   - `src/features/quotations` (BOQ builder, pricing engine)
   - `src/features/projects` (execution, milestones, payments)
   - `src/features/analytics` (executive metrics, reports)
4. **Zod Runtime Validation**: Implement schemas for Lead, FollowUp, Quotation, and Project models.
5. **Centralized Error & Notification System**: Toast notifications, error boundaries, and safe storage handlers.

### 🟡 Phase 2: Core Interior CRM Features (P1)
1. **Full Follow-Up History & Tracking**: Fulfill user requirement — every touchpoint stores who performed it, at what stage, outcome details, and preserves complete history until lead is lost.
2. **Room-Wise Client Requirement Intake**: Structured form for BHK, room-wise scope (Modular Kitchen, Wardrobes, False Ceiling, Civil), style preferences.
3. **Interactive BOQ & Quotation Engine**: Room-by-room line item builder with material grades (Basic / Premium / Luxury), automatic GST calculation, version history, and print/PDF export.
4. **Kanban Modernization**: Touch-enabled drag-and-drop using `@dnd-kit`.
5. **Lead to Project Conversion**: One-click conversion of booked leads to active projects with milestone tracking and payment schedules.
6. **Smart CSV Import & Duplicate Prevention**: Clean CSV upload with auto-mapping.

### 🟢 Phase 3: Luxury UI/UX Overhaul & Production Polish (P2)
1. **Atelier Design System**: Refined Obsidian Gold / Warm Bronze palette, typography hierarchy, responsive touch navigation.
2. **Enhanced Dashboard**: Real-time conversion funnels, designer workload leaderboards, revenue forecasting.
3. **Performance Optimization**: Virtualized tables, memoized cards, sub-second route transitions.
4. **PWA & Field Readiness**: Offline indicator, responsive touch targets for site visits.

