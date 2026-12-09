import { StageConfig, StageId, PipelinePhase } from '@/types';

export const PIPELINE_PHASES: { id: PipelinePhase; name: string; description: string; stageIds: StageId[] }[] = [
  {
    id: 'enquiry',
    name: 'Enquiry & Qualification',
    description: 'Initial intake, qualification, contact attempts & consultation',
    stageIds: ['new_lead', 'not_contacted', 'contact_attempted', 'connected', 'qualified', 'consultation_scheduled', 'contacted'],
  },
  {
    id: 'design',
    name: 'Design & Site Visit',
    description: 'Site visits, laser measurements, space planning & 3D visualization',
    stageIds: ['site_visit_scheduled', 'site_visit_done', 'requirement_discussion', 'design_concept'],
  },
  {
    id: 'sales',
    name: 'Quotation & Closure',
    description: 'BOQ calculation, quotation presentation, negotiation & booking',
    stageIds: ['quotation_preparation', 'quotation_sent', 'negotiation', 'booking_token'],
  },
  {
    id: 'delivery',
    name: 'Execution & Handover',
    description: 'Contract, modular factory production, site fit-out & handover',
    stageIds: ['design_contract', 'production_execution', 'installation_finishing', 'handover', 'post_handover'],
  },
];

export const STAGES: StageConfig[] = [
  // 1. Enquiry Phase
  {
    id: 'new_lead',
    name: 'New Lead',
    phase: 'enquiry',
    order: 1,
    color: '#A47551', // Bronze
    description: 'Fresh lead captured from Meta Ads, Instagram, Website or Walk-in',
  },
  {
    id: 'not_contacted',
    name: 'Not Contacted',
    phase: 'enquiry',
    order: 2,
    color: '#9C6F4D',
    description: 'Pending initial outreach by sales executive',
  },
  {
    id: 'contact_attempted',
    name: 'Contact Attempted',
    phase: 'enquiry',
    order: 3,
    color: '#8C6242',
    description: 'Call attempted, ringing/busy or WhatsApp introduction sent',
  },
  {
    id: 'connected',
    name: 'Connected',
    phase: 'enquiry',
    order: 4,
    color: '#7D5638',
    description: 'Client spoken with; initial interest established',
  },
  {
    id: 'qualified',
    name: 'Qualified',
    phase: 'enquiry',
    order: 5,
    color: '#6F4B30',
    description: 'Budget, floor plan, possession date & interior scope confirmed',
  },
  {
    id: 'consultation_scheduled',
    name: 'Consultation Scheduled',
    phase: 'enquiry',
    order: 6,
    color: '#624128',
    description: 'Studio meeting or online video consultation locked in calendar',
  },
  {
    id: 'contacted',
    name: 'Contacted',
    phase: 'enquiry',
    order: 7,
    color: '#8C6242',
    description: 'First call made or introductory message sent',
  },

  // 2. Design Phase
  {
    id: 'site_visit_scheduled',
    name: 'Site Visit Scheduled',
    phase: 'design',
    order: 8,
    color: '#5B7C99', // Slate blue
    description: 'On-site measurement & inspection confirmed with homeowner',
  },
  {
    id: 'site_visit_done',
    name: 'Site Visit Completed',
    phase: 'design',
    order: 9,
    color: '#4B6A85',
    description: 'Laser dimensions taken, civil inspection complete & photos logged',
  },
  {
    id: 'requirement_discussion',
    name: 'Design Discussion',
    phase: 'design',
    order: 10,
    color: '#3B5872',
    description: 'Floor plan received, scope and wishlist discussed',
  },
  {
    id: 'design_concept',
    name: '3D Concept & Moodboards',
    phase: 'design',
    order: 11,
    color: '#2B4660',
    description: 'Moodboards, 3D renders, and material samples presented',
  },

  // 3. Sales Phase
  {
    id: 'quotation_preparation',
    name: 'Quotation Preparation',
    phase: 'sales',
    order: 12,
    color: '#D4AF37', // Gold
    description: 'BOQ calculation in progress using master rate card',
  },
  {
    id: 'quotation_sent',
    name: 'Quotation Sent',
    phase: 'sales',
    order: 13,
    color: '#C9A227', // Ochre
    description: 'BOQ with room-wise estimate sent for client review',
  },
  {
    id: 'negotiation',
    name: 'Negotiation',
    phase: 'sales',
    order: 14,
    color: '#B08C1E',
    description: 'Scope revision, material options & commercial discussion',
  },
  {
    id: 'booking_token',
    name: 'Booking Confirmed',
    phase: 'sales',
    order: 15,
    color: '#6B8F71', // Sage green (celebratory)
    description: 'Initial booking token received; project initiated',
  },

  // 4. Delivery Phase
  {
    id: 'design_contract',
    name: 'Design Contract Signoff',
    phase: 'delivery',
    order: 16,
    color: '#587A5E',
    description: 'GFC drawings signed, colors approved, agreement executed',
  },
  {
    id: 'production_execution',
    name: 'Project In Progress',
    phase: 'delivery',
    order: 17,
    color: '#46664C',
    description: 'Factory modular cutting & civil/electrical site work',
  },
  {
    id: 'installation_finishing',
    name: 'Installation & Finishing',
    phase: 'delivery',
    order: 18,
    color: '#36533C',
    description: 'Carcass assembly, stone work, painting & lighting fit-out',
  },
  {
    id: 'handover',
    name: 'Project Completed',
    phase: 'delivery',
    order: 19,
    color: '#26402C',
    description: 'Deep clean, snag-list closure & keys handed to homeowner',
  },
  {
    id: 'post_handover',
    name: 'Post-Handover / Referral',
    phase: 'delivery',
    order: 20,
    color: '#1B2F20',
    description: 'Warranty certificate issued, photoshoot done & referral sought',
  },

  // Side / Special States
  {
    id: 'lost',
    name: 'Lost',
    phase: 'special',
    order: 97,
    color: '#B5533C', // Clay red
    description: 'Opportunity closed lost with documented reason',
  },
  {
    id: 'not_interested',
    name: 'Not Interested',
    phase: 'special',
    order: 98,
    color: '#A04732',
    description: 'Customer explicitly declined or opted out',
  },
  {
    id: 'future_followup',
    name: 'Future Follow-up',
    phase: 'special',
    order: 99,
    color: '#7A746B',
    description: 'Possession delayed > 6 months or long-term nurture',
  },
  {
    id: 'on_hold',
    name: 'On Hold',
    phase: 'special',
    order: 100,
    color: '#7A746B',
    description: 'Possession delayed or client temporarily unresponsive',
  },
];

export function getStageConfig(stageId: StageId): StageConfig {
  return STAGES.find((s) => s.id === stageId) || STAGES[0];
}

export function getPhaseForStage(stageId: StageId): PipelinePhase {
  const stage = getStageConfig(stageId);
  if (stage.phase === 'special') {
    return 'enquiry';
  }
  return stage.phase;
}

export function getNextStage(currentStageId: StageId): StageId | null {
  const current = getStageConfig(currentStageId);
  if (current.phase === 'special' || current.order >= 20) return null;
  const next = STAGES.find((s) => s.order === current.order + 1);
  return next ? next.id : null;
}

export interface CorePipelineColumn {
  id: string;
  title: string;
  color: string;
  defaultStage: StageId;
  stageIds: StageId[];
  description: string;
}

export const CORE_PIPELINE_COLUMNS: CorePipelineColumn[] = [
  {
    id: 'new_untouched',
    title: 'New / Untouched',
    color: '#A47551',
    defaultStage: 'new_lead',
    stageIds: ['new_lead', 'not_contacted', 'contact_attempted'],
    description: 'Fresh enquiries & outreach attempts awaiting connection',
  },
  {
    id: 'connected_qualified',
    title: 'Connected & Ongoing',
    color: '#6B8F71',
    defaultStage: 'connected',
    stageIds: ['connected', 'contacted', 'qualified', 'consultation_scheduled', 'future_followup', 'on_hold'],
    description: 'Active conversations, budget discovery & studio consultations',
  },
  {
    id: 'site_visit',
    title: 'Site Visit & Design',
    color: '#5B7C99',
    defaultStage: 'site_visit_scheduled',
    stageIds: ['site_visit_scheduled', 'site_visit_done', 'requirement_discussion', 'design_concept'],
    description: 'On-site laser measurements, floor plans & 3D concepts',
  },
  {
    id: 'boq_sent',
    title: 'BOQ Sent & Negotiation',
    color: '#D4AF37',
    defaultStage: 'quotation_sent',
    stageIds: ['quotation_preparation', 'quotation_sent', 'negotiation'],
    description: 'Itemized BOQ proposals & commercial finalization',
  },
  {
    id: 'booked',
    title: 'Booking Confirmed',
    color: '#10B981',
    defaultStage: 'booking_token',
    stageIds: ['booking_token', 'design_contract'],
    description: 'Booking token received & design contract signed',
  },
  {
    id: 'execution',
    title: 'Execution & Handover',
    color: '#8B5CF6',
    defaultStage: 'production_execution',
    stageIds: ['production_execution', 'installation_finishing', 'handover', 'post_handover'],
    description: 'Factory joinery production, fit-out & final handover',
  },
  {
    id: 'lost',
    title: 'Lost / Not Interested',
    color: '#C05A46',
    defaultStage: 'lost',
    stageIds: ['lost', 'not_interested'],
    description: 'Closed lost or declined enquiries',
  },
];

export type LeadWorkspaceTab = 'all' | 'ongoing' | 'site_visits' | 'boq_sent' | 'booked' | 'lost';

const BOOKED_STAGE_SET = new Set<StageId>([
  'booking_token',
  'design_contract',
  'production_execution',
  'installation_finishing',
  'handover',
  'post_handover',
]);
const LOST_STAGE_SET = new Set<StageId>(['lost', 'not_interested']);
const SITE_VISIT_STAGE_SET = new Set<StageId>(['site_visit_scheduled', 'site_visit_done']);
const BOQ_SENT_STAGE_SET = new Set<StageId>(['quotation_preparation', 'quotation_sent', 'negotiation']);

export function matchesLeadWorkspaceTab(
  lead: { id: string; stage: StageId; siteVisitDate?: string; siteVisitStatus?: string },
  tab: LeadWorkspaceTab,
  quotedLeadIds: Set<string>,
  siteVisitFollowUpLeadIds: Set<string>
): boolean {
  if (tab === 'all') return true;
  if (tab === 'lost') return LOST_STAGE_SET.has(lead.stage);
  if (tab === 'booked') return BOOKED_STAGE_SET.has(lead.stage);
  if (tab === 'site_visits') {
    return (
      !LOST_STAGE_SET.has(lead.stage) &&
      (SITE_VISIT_STAGE_SET.has(lead.stage) ||
        (Boolean(lead.siteVisitDate) && lead.siteVisitStatus !== 'cancelled') ||
        siteVisitFollowUpLeadIds.has(lead.id))
    );
  }
  if (tab === 'boq_sent') {
    return (
      !LOST_STAGE_SET.has(lead.stage) &&
      (BOQ_SENT_STAGE_SET.has(lead.stage) || quotedLeadIds.has(lead.id))
    );
  }
  // 'ongoing': all active sales leads not yet booked/won or lost
  return !LOST_STAGE_SET.has(lead.stage) && !BOOKED_STAGE_SET.has(lead.stage);
}

export function getPrevStage(currentStageId: StageId): StageId | null {
  const current = getStageConfig(currentStageId);
  if (current.phase === 'special' || current.order <= 1) return null;
  const prev = STAGES.find((s) => s.order === current.order - 1);
  return prev ? prev.id : null;
}
