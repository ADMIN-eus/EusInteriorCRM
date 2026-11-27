# ✦ EUS INTERIOR — Complete CRM Audit & Gap Analysis Report

**Date:** November 2026  
**Auditor:** Senior CRM Product Architect & Full-Stack Developer  
**Target:** Production-Grade Interior Design CRM for EUS INTERIOR Pune  
**Scope:** Architecture, Frontend, Stores, Workflows, Client Remarks, Pipeline, and Integrations  

---

## 1. Feature-by-Feature Comprehensive Audit

Each requirement from your specification has been inspected against the live codebase:

```
Categories:
[1] Fully Implemented   [2] Partially Implemented   [3] Missing   [4] Not Working / Buggy   [5] Recommended Improvements
```

---

### Module A: Lead Management

| Feature Requirement | Status | Where it Exists in Codebase | Assessment & Detailed Findings |
|---|---|---|---|
| **Unique Lead ID** | [1] Fully Implemented | `src/types/index.ts:108-109`, `useLeadStore.ts:138-140` | Every lead has an internal `id` (`gs-lead-*` or `lead-*`) and an external studio code `leadCode` (`EUS-2401`). |
| **Customer Name** | [1] Fully Implemented | `Lead.name` (`types/index.ts:110`) | Rendered with Monogram avatar, searchable in list & kanban. |
| **Mobile & WhatsApp Number** | [2] Partially Implemented | `Lead.phone` (`types/index.ts:111`) | Only single `phone` string exists. WhatsApp uses the same number in `WhatsAppModal.tsx:51`. **Missing separate `whatsappNumber` field.** |
| **Email Address** | [1] Fully Implemented | `Lead.email` (`types/index.ts:112`) | Validated via `leadSchema.ts:48`. |
| **Location & Property Address** | [1] Fully Implemented | `Lead.locality`, `city`, `address`, `puneZone`, `builderSocietyName` | Comprehensive Pune micro-market tracking (Wakad, Baner, Kharadi, Hinjewadi, PCMC, etc.). |
| **Lead Creation Date/Time** | [1] Fully Implemented | `Lead.createdAt`, `updatedAt` | Auto-stamped with ISO 8601 strings. |
| **Lead Source Tracking** | [2] Partially Implemented | `Lead.source` (`types/index.ts:121`) | Tracks Google, Instagram, Referral, Partner, Walk-in. **Missing dedicated fields for Meta Ads, Facebook, Website, WhatsApp inbound.** |
| **Campaign, Ad Set & Ad Name** | [3] Missing | *None* | `Lead` model has no `campaignName`, `adSetName`, or `adName` properties. |
| **Assigned Sales Executive** | [1] Fully Implemented | `Lead.assignedTo` (`types/index.ts:131`), `useAuthStore.ts` | Linked to `SEED_USERS` (AP Singh, Rahul, Satyam, Anubhav, Vinita, Shambhavi). |
| **Lead Status & Stage** | [1] Fully Implemented | `Lead.stage` (`lib/pipeline.ts:30-150`) | Currently mapped across 16 stages with phase grouping. |
| **Lead Priority: Hot, Warm, Cold** | [1] Fully Implemented | `Lead.temperature` + `src/lib/leadScoring.ts` | Supported both manually and via algorithmic scoring (`★ A+ Ultra-VIP`, `A High Intent`). |
| **Duplicate Lead Detection** | [1] Fully Implemented | `useLeadStore.ts:120-128`, `CsvImportModal.tsx:57-61` | 10-digit phone number matcher prevents duplicates on manual entry, CSV import, and Google Sheets sync. |
| **Assignment & Reassignment** | [1] Fully Implemented | `usePermission.ts:25`, `StageTransitionModal.tsx` | Authorized users can reassign; includes auto-assignment engine in `src/lib/leadScoring.ts`. |
| **Lead Import & Export** | [1] Fully Implemented | `CsvImportModal.tsx`, `Leads.tsx:255` (`exportToCSV`) | Client-side CSV export and drag-and-drop CSV batch import with column auto-mapping. |
| **Search, Filters & Sorting** | [1] Fully Implemented | `Leads.tsx:189-235`, `CommandPalette.tsx` | Deferred real-time search by name, phone, locality, leadCode, plus phase/temperature/source filters. |

---

### Module B: Customer Qualification

| Feature Requirement | Status | Where it Exists in Codebase | Assessment & Detailed Findings |
|---|---|---|---|
| **Property Type (1/2/3/4 BHK, Villa)** | [1] Fully Implemented | `types/index.ts:63-74`, `leadSchema.ts:35-45` | Supports 1 BHK, 2 BHK, 3 BHK, 4 BHK, 4.5 BHK, Penthouse, Villa, Bungalow. |
| **Carpet Area (sq ft)** | [1] Fully Implemented | `Lead.carpetArea` (`types/index.ts:123`) | Stored in sq ft, displayed across cards, and used in lead scoring. |
| **Possession Status & Date** | [2] Partially Implemented | `Lead.possessionStatus`, `expectedPossessionDate` | Has `expectedPossessionDate` and niche statuses (`keys_received`, `delayed_by_builder`). **Missing standard "Ready to Move" vs "Under Construction" picker.** |
| **Property Location / Address** | [1] Fully Implemented | `Lead.locality`, `address`, `puneZone` | Complete Pune micro-market coverage. |
| **Full Home vs Partial Interior** | [2] Partially Implemented | `Lead.projectType` (`types/index.ts:76-81`) | Options: 'Full Home', 'Kitchen & Living', 'Renovation', 'Commercial Fit-Out'. Needs explicit `scopeType: 'Complete Home' | 'Partial Interior'`. |
| **Required Services Checklist** | [2] Partially Implemented | `src/types/interiorScope.ts`, `InteriorScopeEditor.tsx` | Room scope items exist (Kitchen, Ceiling, Paneling, Civil), but **missing quick multi-select tags on the main qualification form** (Modular Kitchen, Wardrobes, False Ceiling, Painting, Civil, Electrical). |
| **Expected Interior Budget** | [1] Fully Implemented | `Lead.budget` (`types/index.ts:125`) | Numeric in INR, formatted cleanly with compact Crores/Lakhs display. |
| **Expected Project Start Date** | [2] Partially Implemented | `Lead.expectedStartDate` (`types/index.ts:147`) | Defined in types but not exposed in `QuickAddModal.tsx`. |
| **Decision Maker Tracking** | [3] Missing | *None* | No field to indicate whether Decision Maker is Self, Spouse, Joint, or Family. |
| **Preferred Callback Time** | [3] Missing | *None* | No field to track client's preferred callback slot (Morning, Afternoon, Evening, Weekends). |
| **Client Wishlist & Requirements** | [1] Fully Implemented | `Lead.requirementsNotes`, `Lead.stylePreference` | Stored as text and style chips (Modern, Minimal, Japandi, etc.). |

---

### Module C: Client Remarks & Activity Timeline (VERY IMPORTANT)

| Feature Requirement | Status | Where it Exists in Codebase | Assessment & Detailed Findings |
|---|---|---|---|
| **Chronological Activity Timeline** | [1] Fully Implemented | `LeadDetail.tsx:540-570`, `useLeadStore.ts:101` | Displays list of historical activities with timestamp, user, outcome, and remark text. |
| **Non-destructive (Never Overwrite)** | [1] Fully Implemented | `useLeadStore.ts:281` (`addActivity`) | Every remark prepends a new `Activity` object to the timeline array; previous entries are strictly preserved. |
| **Automatic Date & Time** | [1] Fully Implemented | `useLeadStore.ts:273` | Auto-stamped with ISO 8601 string via `date-fns/formatISO`. |
| **Automatic Executive Name** | [1] Fully Implemented | `LeadDetail.tsx:138`, `useLeadStore.ts:275` | Captures `currentUser.id` and `currentUser.name`. |
| **9 Activity Types** (Incoming, Outgoing, WhatsApp, Meeting, Site Visit, Video Consultation, Quote Discussion, Payment, Other) | [2] Partially Implemented | `ActivityType` (`types/index.ts:150-158`) | Only 8 types exist (`call`, `whatsapp`, `meeting`, `site_visit`, `note`, `stage_change`, `quotation`, `payment`). **Missing differentiation between Incoming Call vs Outgoing Call, Office Meeting vs Video Consultation.** |
| **Customer Response Field** | [3] Missing | *None* | Activity only has `outcome?: string` and `remark: string`. Missing structured `customerResponse?: string`. |
| **Current Interest Level** | [3] Missing | *None* | Remarks form does not record the customer's interest level at the time of the interaction. |
| **Main Objection / Concern** | [3] Missing | *None* | No field to select the customer's objection (Pricing, Delayed Possession, Comparing Competitors, Need Family Approval). |
| **Next Action Required** | [3] Missing | *None* | No dedicated field on remarks for immediate next step action. |
| **Next Follow-up Date/Time Linked** | [2] Partially Implemented | `FollowUpDetailModal.tsx:101-113` | Supported in follow-up completion modal, but **missing from the inline "Add Remark" form on LeadDetail.tsx**. |
| **Optional Attachment / Image** | [3] Missing | *None* | Remarks cannot accept photo, floorplan, or document attachments. |
| **Prominent Latest Remark on Profile** | [2] Partially Implemented | `LeadDetail.tsx`, `FollowUps.tsx` | Follow-ups show latest outcome, but **Lead Profile header does not prominently highlight the latest remark summary**. |
| **Last Contacted Date Display** | [1] Fully Implemented | `LeadTableRow.tsx`, `LeadDetail.tsx:126` | Shows `daysSince(lead.lastActivityAt)` ("Today", "2d ago", "Stale"). |
| **Highlight Leads with No Remarks** | [1] Fully Implemented | `Leads.tsx:210-212`, `daysSince(lastActivityAt) >= 3` | Flags leads as "Stale Inactive" if no activity for 3+ days. |
| **Edit/Correct Remarks with Audit** | [3] Missing | *None* | Activities cannot be edited or corrected; no revision audit trail exists. |
| **Searchable Remarks** | [2] Partially Implemented | `Leads.tsx:203` | Global search searches lead requirements notes, but does not search through the deep activity timeline remarks. |

---

### Module D: Follow-up Management

| Feature Requirement | Status | Where it Exists in Codebase | Assessment & Detailed Findings |
|---|---|---|---|
| **Automatic Follow-up Creation** | [1] Fully Implemented | `FollowUpDetailModal.tsx:101-113`, `googleSheetService.ts` | Auto-schedules next cadence when completing a touchpoint or syncing new sheet leads. |
| **Follow-up Date and Time** | [1] Fully Implemented | `FollowUp.dueDate`, `FollowUp.time` | ISO date string (`YYYY-MM-DD`) and time string (`11:30`). |
| **Today's Follow-up List** | [1] Fully Implemented | `FollowUps.tsx:127-133`, `Dashboard.tsx:71` | Filter tab & dashboard card isolating today's scheduled tasks. |
| **Upcoming Follow-ups** | [1] Fully Implemented | `FollowUps.tsx:145-151` | Dedicated tab for future scheduled touches. |
| **Overdue Follow-ups** | [1] Fully Implemented | `FollowUps.tsx:135-143`, `ExecutiveHeader.tsx` | Red badge and dedicated tab for past-due actions. |
| **Missed Calls & No-Response Leads** | [2] Partially Implemented | `FollowUpDetailModal.tsx:76` | Preset "⚠️ Not Reachable / Switched Off" exists, but no dedicated filter bucket for "Unanswered Calls". |
| **Follow-up Completion Status** | [1] Fully Implemented | `FollowUp.status` (`'pending'`, `'done'`, `'rescheduled'`) | Complete status tracking. |
| **Reschedule Follow-ups** | [1] Fully Implemented | `useFollowUpStore.ts:58-72`, `FollowUps.tsx:628` | Snooze presets (4PM today, Tomorrow, In 3 Days, +14d) with `rescheduledCount` incremented. |
| **Executive-Wise Pending Follow-ups**| [1] Fully Implemented | `FollowUps.tsx:154`, `CalendarView.tsx:106` | Filterable by specific designer / sales executive. |
| **Notifications for Overdue Tasks** | [1] Fully Implemented | `DesktopSidebar.tsx:74`, `NotificationDrawer.tsx` | Visual pill badges and notification items. |

---

### Module E: Lead Pipeline (18 Stages)

| Standard 18 Stage Name | Status | Current Codebase Equivalent | Assessment & Action Required |
|---|---|---|---|
| 1. **New Lead** | [1] Implemented | `new_lead` (Order 1, Enquiry phase) | Active in pipeline. |
| 2. **Not Contacted** | [2] Partial | *Merged with `new_lead`* | Needs distinct stage status. |
| 3. **Contact Attempted** | [3] Missing | *None* | Needs new stage for call made but no answer. |
| 4. **Connected** | [2] Partial | `contacted` (Order 2) | Rename / expand to distinguish connection. |
| 5. **Qualified** | [2] Partial | `requirement_discussion` (Order 3) | Map to explicit "Qualified" criteria. |
| 6. **Consultation Scheduled** | [3] Missing | *None* | Needs stage for Baner Studio / Zoom consultation. |
| 7. **Site Visit Scheduled** | [1] Implemented | `site_visit_scheduled` (Order 4, Design phase) | Active in pipeline. |
| 8. **Site Visit Completed** | [1] Implemented | `site_visit_done` (Order 5) | Active in pipeline. |
| 9. **Design Discussion** | [1] Implemented | `design_concept` (Order 6) | Active in pipeline. |
| 10. **Quotation Preparation** | [3] Missing | *None* | Currently jumps directly to "Quotation Sent". |
| 11. **Quotation Sent** | [1] Implemented | `quotation_sent` (Order 7, Sales phase) | Active in pipeline. |
| 12. **Negotiation** | [1] Implemented | `negotiation` (Order 8) | Active in pipeline. |
| 13. **Booking Confirmed** | [1] Implemented | `booking_token` (Order 9) | Active in pipeline. |
| 14. **Project In Progress** | [1] Implemented | `production_execution` (Order 11) | Active in pipeline. |
| 15. **Project Completed** | [1] Implemented | `handover` / `post_handover` (Orders 13-14) | Active in pipeline. |
| 16. **Lost** | [1] Implemented | `lost` (Order 99) | Active in pipeline with lost reasons. |
| 17. **Not Interested** | [2] Partial | *Flagged under `lostReason`* | Needs top-level pipeline stage option. |
| 18. **Future Follow-up** | [2] Partial | `on_hold` (Order 98) | Rename / expand to "Future Follow-up (Delayed Possession)". |

---

### Module F: Site Visit Management

| Feature Requirement | Status | Where it Exists in Codebase | Assessment & Detailed Findings |
|---|---|---|---|
| **Site Visit Date & Time** | [1] Fully Implemented | `Lead.siteVisitDate`, `CalendarView.tsx:66` | Extracted from notes / manual picker, synced to Studio Calendar. |
| **Property Location** | [1] Fully Implemented | `Lead.siteVisitAddress`, `Lead.locality` | Displayed on visit cards and calendar chips. |
| **Assigned Executive / Designer** | [1] Fully Implemented | `Lead.assignedDesignerId` / `assignedTo` | Linked to specific designer. |
| **Visit Status (Scheduled/Done/Cancelled)** | [2] Partially Implemented | `Lead.stage` (`site_visit_scheduled` vs `site_visit_done`) | Tracked as pipeline stages, but **no separate sub-status for "Cancelled" or "No-Show"**. |
| **Visit Completion Remarks** | [1] Fully Implemented | `FollowUpDetailModal.tsx:72`, `Activity.outcome` | Preset: "📐 Pune Site Measurement Booked / Completed". |
| **Customer Feedback & Next Action** | [2] Partially Implemented | `FollowUpDetailModal.tsx:59`, `Activity.remark` | Text field exists, but needs dedicated structured fields for Laser Measurements Upload and Feedback Score. |
| **Rescheduled/Cancelled Visit History**| [2] Partially Implemented | `useFollowUpStore.rescheduledCount` | Increments count, but needs a dedicated cancellation reason log. |

---

### Module G: Quotation & Sales Management

| Feature Requirement | Status | Where it Exists in Codebase | Assessment & Detailed Findings |
|---|---|---|---|
| **Quotation Number** | [1] Fully Implemented | `Quotation.id`, `title` (e.g. `EUS-EST-4821`) | Auto-generated unique quote code. |
| **Quotation Creation Date** | [1] Fully Implemented | `Quotation.createdAt` | Auto-stamped with ISO timestamp. |
| **Quotation Amount & Subtotal** | [1] Fully Implemented | `Quotation.subtotal`, `total` | Real-time calculation based on room deliverables. |
| **Discount & Approval Governance** | [1] Fully Implemented | `Quotation.discountPercent`, `discountAmount`, `usePermission.ts:37` | Role-based limits: Sales Exec max 3%, Manager max 10%, Owner max 25%. Auto-triggers "pending_approval" if exceeded. |
| **Final Amount (with 18% GST)** | [1] Fully Implemented | `Quotation.gstAmount`, `Quotation.total` | Exact 18% GST calculation (CGST 9% + SGST 9%). |
| **Quotation Status** | [1] Fully Implemented | `QuotationStatus` | `'draft' \| 'pending_approval' \| 'approved' \| 'sent' \| 'accepted' \| 'rejected'`. |
| **Quotation Sent Date** | [2] Partially Implemented | `Quotation.validUntil`, `createdAt` | Has valid until date (30 days); needs explicit `sentAt?: string`. |
| **Customer Approval Status** | [1] Fully Implemented | `Quotation.status === 'accepted'` | Status toggleable in store. |
| **Lost Quotation Reason** | [2] Partially Implemented | `Lead.lostReason` | Tracked at lead level (`pricing`, `competitor`); needs tracking at quote revision level. |
| **Booking Amount & Payments Received**| [1] Fully Implemented | `Project.tokenReceived`, `totalPaid`, `PaymentScheduleItem` | 4-stage milestone schedule with receipt numbers (`EUS-REC-*`). |
| **Outstanding Amount** | [1] Fully Implemented | `Project.contractValue - Project.totalPaid` | Real-time calculation. |
| **Invoice / Agreement Attachments** | [2] Partially Implemented | `Quotation.pdfUrl`, `window.print()` | Printable letterhead proposal view exists; needs direct file attachment link. |

---

### Module H: Project Management

| Feature Requirement | Status | Where it Exists in Codebase | Assessment & Detailed Findings |
|---|---|---|---|
| **Project Name & ID** | [1] Fully Implemented | `Project.id`, `clientName`, `leadCode` | E.g., `proj-1731481234567`. |
| **Customer Details & Address** | [1] Fully Implemented | `Project.clientName`, `clientPhone`, `location` | Inherited seamlessly from lead on conversion. |
| **Property Type & Area** | [1] Fully Implemented | `Project.propertyType`, `carpetArea` | Carried over from lead qualification. |
| **Project Budget & Total Paid** | [1] Fully Implemented | `Project.contractValue`, `tokenReceived`, `totalPaid` | Tracked in real time. |
| **Responsible Personnel** | [1] Fully Implemented | `Project.leadDesigner`, `siteEngineer` | Tracks both senior designer and site supervisor. |
| **Interior Milestones** (Design, 3D, Production, Civil, Electrical, Painting, Handover) | [1] Fully Implemented | `src/lib/projectConversion.ts:25-83`, `ProjectMilestone[]` | 6 comprehensive milestones with targeted dates and status (`pending`, `in_progress`, `completed`). |
| **Task Status & Progress %** | [1] Fully Implemented | `Project.progressPercent`, `useProjectStore.ts:48-69` | Auto-recalculates progress % when milestones are checked complete. |
| **Snag Checklist** | [1] Fully Implemented | `Project.checklist` (`types/index.ts:301`) | Interactive checklist with permits, floor protection, laser dimensions, snagging audit. |
| **Site Photo & Status Updates** | [1] Fully Implemented | `Project.siteUpdates` (`types/index.ts:269-277`) | Chronological updates with author, stage, and tags. |

---

### Module I: Dashboard & Analytics

| Feature Requirement | Status | Where it Exists in Codebase | Assessment & Detailed Findings |
|---|---|---|---|
| **Total & New Leads Metrics** | [1] Fully Implemented | `Dashboard.tsx:64-99` | Live cards for Gross Pipeline Valuation, Active Mandates, Hot VIPs. |
| **Contacted vs Uncontacted** | [1] Fully Implemented | `Dashboard.tsx:80-84` | Identifies hot untouched leads created within 24h. |
| **Lead Priority Breakdown (Hot/Warm/Cold)** | [1] Fully Implemented | `Dashboard.tsx:280-320` | Visual Intent Breakdown chart. |
| **Today's & Overdue Follow-ups** | [1] Fully Implemented | `Dashboard.tsx:71-78` | Focus cards for immediate daily action plan. |
| **Site Visits Scheduled vs Done** | [1] Fully Implemented | `Dashboard.tsx:86-90`, `CalendarView.tsx` | Calendar integration with site visit markers. |
| **Quotations Sent & Bookings Confirmed** | [1] Fully Implemented | `Dashboard.tsx`, `Reports.tsx` | Tracked in pipeline funnel and executive leaderboards. |
| **Conversion Funnel Visualization** | [1] Fully Implemented | `Dashboard.tsx:350-400` | Recharts Bar & Area charts mapping Enquiry → Design → Sales → Delivery. |
| **Revenue, Payments & Outstanding** | [1] Fully Implemented | `Dashboard.tsx:98`, `Projects.tsx` | Pipeline valuation and total paid tracking. |
| **Executive Performance Leaderboard** | [1] Fully Implemented | `Dashboard.tsx:430-480`, `Team.tsx` | Monthly targets vs achieved revenue with % progress bars per executive. |
| **Lead Source Performance & Quality** | [1] Fully Implemented | `Reports.tsx:110-160` | Compares Instagram, Google, Referral, Partner channels. |
| **Cost per Lead / Cost per Booking** | [3] Missing | *None* | Ad spend input not currently tracked; cannot compute CAC / cost per lead. |
| **Daily, Weekly, Monthly Horizon Filter** | [1] Fully Implemented | `Dashboard.tsx:61` | Switcher for Month / Quarter / Year views. |

---

### Module J: Sales Executive Management

| Feature Requirement | Status | Where it Exists in Codebase | Assessment & Detailed Findings |
|---|---|---|---|
| **Individual Login & Role Access** | [1] Fully Implemented | `Login.tsx`, `useAuthStore.ts`, `usePermission.ts` | 6 role profiles: Owner, Admin, Manager, Sales Executive, Designer. |
| **Assigned Leads Isolation** | [1] Fully Implemented | `usePermission.ts:58-62`, `Leads.tsx:193` | Sales executives only see their own assigned leads; Owners & Managers see all. |
| **Calling Activity & Follow-up Logs** | [1] Fully Implemented | `FollowUps.tsx`, `LeadDetail.tsx` | Filterable by specific executive. |
| **Target vs Achieved Tracking** | [1] Fully Implemented | `Team.tsx`, `DesktopSidebar.tsx:51` | Visual progress bars (e.g. Shambhavi ₹32L / ₹40L achieved). |

---

### Module K: WhatsApp & Meta Lead Integration

| Feature Requirement | Status | Where it Exists in Codebase | Assessment & Detailed Findings |
|---|---|---|---|
| **WhatsApp Direct Messaging** | [1] Fully Implemented | `WhatsAppModal.tsx` | One-click `wa.me` deep link with pre-filled luxury Pune templates (including Marathi/English). |
| **Communication History Logging** | [1] Fully Implemented | `WhatsAppModal.tsx:59` | Automatically adds a chronological activity entry to the lead timeline when a message is sent. |
| **AiSensy / Cloud API Integration** | [2] Partially Implemented | *UI Shell / Script Ready* | Uses WhatsApp Web links; backend webhook receiver script is generated in `GoogleSheetSyncModal.tsx`. Direct AiSensy API token setting is not yet wired to automated triggers. |
| **Meta Lead Forms Inbound** | [2] Partially Implemented | `googleSheetService.ts`, `CsvImportModal.tsx` | Meta leads currently flow in via Google Sheet webhook or CSV export import. Direct Facebook Graph API webhook endpoint is not yet connected to a live server. |

---

## 2. Advanced Lead Intelligence Audit

- **Automatic Hot/Warm/Cold Classification**: **[1] Fully Implemented** via `src/lib/leadScoring.ts` (0–100 algorithmic score + manual override).
- **Lead Inactivity Alerts**: **[1] Fully Implemented** (`daysSince >= 3` triggers red "Stale" chip).
- **Leads Without Next Follow-up**: **[2] Partially Implemented** (Follow-up modal prompts for next step, but no dedicated filter preset for "Leads with 0 scheduled follow-ups").
- **High-Budget Mandate Identification**: **[1] Fully Implemented** (Preset: `💎 Penthouse & Villas (₹1Cr+)` in `Leads.tsx:408`).
- **Waiting for Possession Filter**: **[2] Partially Implemented** (Tracked in `possessionStatus` and notes, but lacks a 1-click filter button).
- **Lost Reason Analytics**: **[1] Fully Implemented** (Tracked in `Lead.lostReason` with competitor name and loss notes).

---

## 3. Prioritized Implementation Plan

Based on this audit, here is the prioritized action plan to turn the CRM into a flawless, production-grade system:

### 🔴 Priority 1: Essential Lead Qualification & Source Tracking
1. Add `whatsappNumber`, `campaignName`, `adSetName`, `adName` to the Lead model.
2. Add structured qualification fields: `decisionMaker` (Self, Spouse, Joint, Family), `preferredCallbackTime` (Morning, Afternoon, Evening, Weekend), and `scopeType` (Complete Home vs Partial Interior).
3. Update `QuickAddModal.tsx`, `CsvImportModal.tsx`, and `leadSchema.ts`.

### 🔴 Priority 2: Client Remarks & Comprehensive Activity Timeline (VERY IMPORTANT)
1. **Expand Activity Types**: Add `incoming_call`, `outgoing_call`, `whatsapp`, `office_meeting`, `site_visit`, `video_consultation`, `quotation_discussion`, `payment_discussion`, `other`.
2. **Add Missing Remark Fields**:
   - `customerResponse` (text)
   - `interestLevel` (Hot / Warm / Cold / Not Interested)
   - `objectionConcern` (Pricing, Delay in possession, Comparing competitors, Need family approval, Location, Scope mismatch)
   - `nextAction` (text)
   - `nextFollowUpDate` & time
3. **Build Dedicated "Add Remark" Modal**: Large text area with all 10 fields from your specification.
4. **Display Latest Remark Prominently**: Highlight latest remark on lead profile header and lead table.
5. **Timeline Search**: Make all historical remarks searchable across leads.

### 🟡 Priority 3: 18-Stage Sales Pipeline & Site Visit Manager
1. Update `src/lib/pipeline.ts` to support the full 18-stage workflow (New Lead → Not Contacted → Contact Attempted → Connected → Qualified → Consultation Scheduled → Site Visit Scheduled → Site Visit Completed → Design Discussion → Quotation Prep → Quotation Sent → Negotiation → Booking Confirmed → Project In Progress → Project Completed → Lost → Not Interested → Future Follow-up).
2. Create dedicated **Site Visit Completion Modal** capturing customer feedback, laser dimension status, and cancellation history.

### 🟡 Priority 4: Quotation & Sales Enhancements
1. Add `lostReason`, `bookingAmount`, `paymentHistory` to Quotation.
2. Allow saving and viewing PDF/print proposals directly from lead profile.

### 🟢 Priority 5: Advanced Intelligence Filters & Field Automation
1. Add filter presets: "Leads with No Next Follow-up", "Pending Family Approval", "Comparing Competitors", "Possession Delayed".
2. Add AiSensy / WhatsApp template quick-dispatch from the Remarks modal.

---

I am ready to implement these improvements in order of priority.
**Please confirm or type `continue` to start with Priority 1 & 2 (Enhanced Lead Qualification, Source Tracking, and the Complete Client Remarks Engine).**

