export type UserRole = 'owner' | 'admin' | 'manager' | 'sales_executive' | 'designer';

export type PhoneVisibilityScope = 'all' | 'assigned_only' | 'none';

export interface UserPermissions {
  canViewAllLeads: boolean;
  canCreateLeads: boolean;
  canEditLeads: boolean;
  canDeleteLeads: boolean;
  canReassignLeads: boolean;
  canApproveDiscounts: boolean;
  maxDiscountPercent: number; // e.g. 25, 10, 5, 0
  canManageTeam: boolean;
  canConfigureSheets: boolean;
  canExportData: boolean;
  canImportData?: boolean;
  canViewFinancials: boolean;
  canViewOtherNumbers?: boolean;
  phoneVisibility?: PhoneVisibilityScope;
  assignedLeadTypes?: string[];
  canAccessDashboard?: boolean;
  canAccessProjects?: boolean;
  canAccessCalendar?: boolean;
  canAccessFollowups?: boolean;
  canAccessReports?: boolean;
}

export interface User {
  id: string;
  name: string;
  username?: string;
  email: string;
  role: UserRole;
  avatar?: string;
  signatureUrl?: string;
  phone: string;
  target: number; // monthly target in INR
  achieved: number; // current month achieved in INR
  teamId?: string;
  managerId?: string;
  title: string;
  status?: 'active' | 'inactive';
  permissions?: Partial<UserPermissions>;
  joinedAt?: string;
  password?: string;
  requireOtp?: boolean;
  currentSessionId?: string;
  lastLoginAt?: string;
}

export type PipelinePhase = 'enquiry' | 'design' | 'sales' | 'delivery';

export type StageId =
  | 'new_lead'
  | 'not_contacted'
  | 'contact_attempted'
  | 'connected'
  | 'qualified'
  | 'consultation_scheduled'
  | 'site_visit_scheduled'
  | 'site_visit_done'
  | 'requirement_discussion'
  | 'design_concept'
  | 'quotation_preparation'
  | 'quotation_sent'
  | 'negotiation'
  | 'booking_token'
  | 'design_contract'
  | 'production_execution'
  | 'installation_finishing'
  | 'handover'
  | 'post_handover'
  | 'lost'
  | 'not_interested'
  | 'future_followup'
  | 'on_hold'
  | 'contacted';

export interface StageConfig {
  id: StageId;
  name: string;
  phase: PipelinePhase | 'special';
  order: number;
  color: string;
  description: string;
}

export type LeadTemperature = 'hot' | 'warm' | 'cold';

export type LeadSource =
  | 'Meta Ads'
  | 'Google Ads'
  | 'Reference'
  | 'Personal reference'
  | 'BuyOut/Third-Party'
  | 'Instagram'
  | 'Facebook Ads'
  | 'Google'
  | 'Referral'
  | 'Walk-in'
  | 'Website'
  | 'Architect Partner'
  | 'Channel Partner'
  | 'Broker / Consultant'
  | 'Direct Inbound'
  | '99acres/Housing'
  | 'Excel / Import'
  | 'Google Sheets'
  | string;

export type PropertyType =
  | '1 BHK'
  | '1BHK'
  | '2 BHK'
  | '2BHK'
  | '3 BHK'
  | '3BHK'
  | '4 BHK'
  | '4BHK'
  | 'Banglow'
  | 'Bungalow'
  | 'Penthouse'
  | 'Villa'
  | 'Office'
  | 'Retail'
  | string;

export type ProjectType =
  | 'Full Home'
  | 'Modular Kitchen'
  | 'Wardrobes & Storage'
  | 'Living & Dining'
  | 'Commercial / Office';

export type LostReason =
  | 'Budget mismatch'
  | 'Competitor chosen'
  | 'Timeline delayed / on hold'
  | 'Not responding / invalid lead'
  | 'Location out of scope'
  | 'Other';

export type PuneZone =
  | 'West Pune (Baner/Hinjewadi)'
  | 'East Pune (KP/Kharadi)'
  | 'Central Pune (Kothrud/Prabhat Rd)'
  | 'PCMC / Pimple Saudagar'
  | 'Expressway (Lodha Belmondo)';

export interface Lead {
  id: string;
  leadCode: string; // e.g. EUS-2401
  name: string;
  companyName?: string;
  phone: string;
  email: string;
  city: string;
  locality: string;
  puneZone?: PuneZone;
  builderSocietyName?: string;
  possessionStatus?: 'keys_received' | 'pre_possession_laser_allowed' | 'delayed_by_builder' | 'civil_noc_pending';
  targetFestival?: 'Diwali Griha Pravesh' | 'Ganesh Chaturthi' | 'Gudi Padwa' | 'Immediate' | 'Custom';
  societyWorkHours?: string;
  address?: string;
  source: LeadSource;
  propertyType: PropertyType;
  carpetArea: number; // in sq ft
  projectType: ProjectType;
  budget: number; // in INR
  expectedPossessionDate: string; // ISO date
  stylePreference: string[]; // e.g. ['Modern', 'Minimal', 'Japandi']
  temperature: LeadTemperature;
  stage: StageId;
  phase: PipelinePhase;
  assignedTo: string; // User ID
  createdAt: string; // ISO string
  updatedAt: string; // ISO string
  lastActivityAt: string; // ISO string
  expectedValue: number; // in INR
  winProbability: number; // 0 to 100 percentage
  tags: string[];
  lostReason?: LostReason;
  competitorName?: string;
  lostNotes?: string;
  requirementsNotes?: string;
  siteVisitDate?: string;
  siteVisitAddress?: string;
  siteVisitStatus?: 'scheduled' | 'completed' | 'rescheduled' | 'cancelled';
  siteVisitRemarks?: string;
  siteVisitFeedback?: string;
  siteVisitNextAction?: string;
  assignedDesignerId?: string;
  visitAttendeeId?: string;
  visitAttendeeName?: string;
  visitFeedback?: string;
  clientFeedback?: string;
  tokenAmount?: number;
  tokenPaymentMode?: string;
  expectedStartDate?: string;
  // --- Enhanced Qualification & Ad Tracking ---
  whatsappNumber?: string;
  campaignName?: string;
  adSetName?: string;
  adName?: string;
  decisionMaker?: string;
  preferredCallbackTime?: string;
  requiredServices?: string[];
  latestRemarkSummary?: string;
  latestRemarkDate?: string;
  latestRemarkExecutive?: string;
  latestInterestLevel?: 'ready_to_close' | 'high' | 'medium' | 'low';
  firstContactedAt?: string;
  firstResponseMinutes?: number;
  lastInteractionOutcome?: string;
  nextFollowUpDate?: string;
}

export type ActivityType =
  | 'call'
  | 'outgoing_call'
  | 'incoming_call'
  | 'whatsapp'
  | 'meeting'
  | 'office_meeting'
  | 'site_visit'
  | 'video_consultation'
  | 'quotation_discussion'
  | 'payment_discussion'
  | 'note'
  | 'stage_change'
  | 'quotation'
  | 'payment'
  | 'other';

export type InterestLevel = 'ready_to_close' | 'high' | 'medium' | 'low';
export type MainObjection =
  | 'price_budget'
  | 'competitor_comparing'
  | 'possession_delayed'
  | 'family_approval'
  | 'scope_clarity'
  | 'timeline'
  | 'none';

export interface Activity {
  id: string;
  leadId: string;
  type: ActivityType;
  userId: string;
  userName: string;
  timestamp: string; // ISO string
  outcome?: string;
  remark: string;
  // --- 10-Point Client Remark Fields ---
  customerResponse?: string;
  interestLevel?: InterestLevel;
  mainObjection?: MainObjection;
  nextAction?: string;
  nextFollowUpDate?: string;
  nextFollowUpTime?: string;
  attachmentName?: string;
  attachmentUrl?: string;
  metadata?: Record<string, any>;
}

export type FollowUpType = 'call' | 'whatsapp' | 'meeting' | 'site_visit' | 'quote_followup';
export type FollowUpStatus = 'pending' | 'done' | 'missed' | 'rescheduled';

export interface FollowUp {
  id: string;
  leadId: string;
  leadName: string;
  leadPhone: string;
  type: FollowUpType;
  dueDate: string; // YYYY-MM-DD
  time: string; // e.g. "14:30"
  note: string;
  status: FollowUpStatus;
  assignedTo: string;
  completedAt?: string;
  rescheduledCount?: number;
  priority?: 'urgent' | 'high' | 'normal';
  puneZone?: string;
  societyName?: string;
  outcomeSummary?: string;
  sentimentScore?: 'ready_to_close' | 'enthusiastic' | 'neutral' | 'skeptical';
  rescheduleReason?: string;
  // --- Follow-up tracking fields ---
  completedBy?: string;        // userId of who completed this follow-up
  completedByName?: string;    // name of who completed this follow-up
  stageAtCreation?: StageId;   // lead stage when follow-up was scheduled
  stageAtCompletion?: StageId; // lead stage when follow-up was completed
  createdAt?: string;          // ISO timestamp of when follow-up was created
  createdBy?: string;          // userId of who created/scheduled this follow-up
  createdByName?: string;      // name of who created this follow-up
  // --- Site Visit Specific Fields ---
  visitAttendeeId?: string;       // Who is going for visit (User ID)
  visitAttendeeName?: string;     // Who is going for visit (Name)
  visitFeedback?: string;         // Post-visit feedback
  clientFeedback?: string;        // Client's feedback and reaction
  siteObservations?: string;      // Measurements and structural notes
  measurementsTaken?: boolean;    // Laser measurements completed
  nextVisitAction?: string;       // Next steps agreed during visit
}

export interface QuoteRoomItem {
  id: string;
  room: string; // e.g. "Master Bedroom"
  item: string; // e.g. "Walk-in Wardrobe with Fluted Glass"
  specification: string;
  dimension?: string;
  length?: number;
  width?: number;
  unit: string;
  quantity: number;
  rate: number;
  amount: number;
}

export type QuotationStatus =
  | 'draft'
  | 'pending_approval'
  | 'approved'
  | 'sent'
  | 'accepted'
  | 'rejected';

export interface Quotation {
  id: string;
  leadId: string;
  leadName: string;
  version: number;
  title: string;
  lineItems: QuoteRoomItem[];
  discountPercent: number;
  discountAmount: number;
  discountApprovalStatus?: 'not_needed' | 'pending' | 'approved' | 'rejected';
  discountApprovedBy?: string;
  discountRequestedNote?: string;
  gstPercent: number;
  gstAmount: number;
  subtotal: number;
  total: number;
  status: QuotationStatus;
  validUntil: string;
  createdAt: string;
  createdBy: string;
  pdfUrl?: string;
  authorizedSignatoryName?: string;
  authorizedSignatureUrl?: string;
  includeSignature?: boolean;
}

export interface ProjectMilestone {
  id: string;
  title: string;
  phase: string;
  targetDate: string;
  completedDate?: string;
  status: 'pending' | 'in_progress' | 'completed' | 'delayed';
  deliverables: string[];
}

export interface PaymentScheduleItem {
  id: string;
  stageName: string;
  percent: number;
  amount: number;
  dueDate: string;
  status: 'pending' | 'due' | 'received' | 'overdue';
  paidDate?: string;
  paymentMode?: string;
  referenceNo?: string;
}

export interface SiteUpdate {
  id: string;
  date: string;
  title: string;
  note: string;
  author: string;
  stage: string;
  tags: string[];
}

export interface DailyWorkLog {
  id: string;
  date: string; // YYYY-MM-DD
  time?: string;
  engineerName: string;
  workDescription: string;
  progressPercent: number;
  materialsArrived?: string;
  siteObservations?: string;
  workerCount?: number;
  tags?: string[];
  images?: string[];
}

export interface Project {
  id: string;
  leadId: string;
  leadCode: string;
  clientName: string;
  clientPhone: string;
  propertyType: PropertyType;
  carpetArea: number;
  location: string;
  contractValue: number;
  tokenReceived: number;
  totalPaid: number;
  startDate: string;
  conversionDate?: string;
  handoverCountdownDays?: number; // 60 days turnkey countdown
  targetHandoverDate: string;
  actualHandoverDate?: string;
  siteEngineer: string;
  leadDesigner: string;
  status: 'planning' | 'execution' | 'finishing' | 'handover_ready' | 'completed';
  progressPercent: number;
  milestones: ProjectMilestone[];
  payments: PaymentScheduleItem[];
  siteUpdates: SiteUpdate[];
  dailyWorkLogs?: DailyWorkLog[];
  checklist: Array<{ id: string; item: string; checked: boolean; category: string }>;
}

export type NotificationDateBucket = 'overdue' | 'today' | 'tomorrow' | 'upcoming';

export interface NotificationItem {
  id: string;
  type: 'followup' | 'assigned' | 'approval_request' | 'approval_result' | 'stale_lead' | 'stage_change' | 'site_visit' | 'handover';
  title: string;
  message: string;
  timestamp: string;
  read: boolean;
  leadId?: string;
  followUpId?: string;
  linkUrl?: string;
  dueDate?: string;
  dueTime?: string;
  dateBucket?: NotificationDateBucket;
  categoryLabel?: string;
}

export interface LeadFilters {
  search: string;
  stage: StageId | 'all';
  phase: PipelinePhase | 'all';
  source: LeadSource | 'all';
  temperature: LeadTemperature | 'all';
  assignedTo: string | 'all';
  propertyType: PropertyType | 'all';
  minBudget?: number;
  maxBudget?: number;
  sortBy: 'createdAt' | 'updatedAt' | 'budget' | 'expectedValue' | 'temperature';
  sortOrder: 'asc' | 'desc';
  savedView?: 'all' | 'hot_this_week' | 'untouched_3days' | 'site_visits_pending' | 'high_value' | 'my_leads';
}

// -----------------------------------------------------------------------------
// System Audit Logs (Admin Only)
// -----------------------------------------------------------------------------
export type AuditAction = 'create' | 'update' | 'delete' | 'auth' | 'export' | 'import' | 'sync' | 'security';
export type AuditCategory = 'lead' | 'followup' | 'quotation' | 'project' | 'auth' | 'system';
export type AuditSeverity = 'info' | 'warning' | 'danger' | 'success';

export interface AuditLog {
  id: string;
  timestamp: string;
  action: AuditAction;
  category: AuditCategory;
  severity: AuditSeverity;
  actorId: string;
  actorName: string;
  actorRole: string;
  title: string;
  description: string;
  targetId?: string;
  targetName?: string;
  metadata?: Record<string, any>;
  ipOrDevice?: string;
}
