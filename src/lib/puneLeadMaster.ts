import { FollowUp, Lead, LeadSource, PuneZone, StageId, User } from '@/types';
import { addDays, formatISO, subDays } from 'date-fns';

export type ConnectFilterState =
  | 'all'
  | 'started_connect'
  | 'awaiting_connect'
  | 'followup_overdue'
  | 'followup_today'
  | 'no_followup';

export interface LeadConnectAndFollowUpSummary {
  hasStartedConnect: boolean;
  connectState: 'connected' | 'awaiting' | 'won' | 'lost';
  connectLabel: string;
  lastOutcomeLabel: string;
  nextFollowUp: FollowUp | null;
  nextFollowUpDate: string | null;
  followupStatus: 'overdue' | 'due_today' | 'upcoming' | 'none';
  followupLabel: string;
  pendingCount: number;
  completedCount: number;
}

const PRE_CONNECT_STAGES = new Set<StageId>(['new_lead', 'not_contacted']);
const WON_STAGES = new Set<StageId>([
  'booking_token',
  'design_contract',
  'production_execution',
  'installation_finishing',
  'handover',
  'post_handover',
]);
const LOST_STAGES = new Set<StageId>(['lost', 'not_interested']);

/**
 * Classifies whether outreach / connection has started for a lead and
 * computes live follow-up tracking metadata (overdue / due today / upcoming / done count).
 */
export function getLeadConnectAndFollowUpSummary(
  lead: Lead,
  leadFollowUps: FollowUp[],
  todayIso?: string
): LeadConnectAndFollowUpSummary {
  const today = todayIso || formatISO(new Date(), { representation: 'date' });

  const pendingFollowUps = leadFollowUps
    .filter((f) => f.status === 'pending' || f.status === 'missed' || f.status === 'rescheduled')
    .sort((a, b) => `${a.dueDate}T${a.time || '23:59'}`.localeCompare(`${b.dueDate}T${b.time || '23:59'}`));

  const completedFollowUps = leadFollowUps.filter((f) => f.status === 'done');
  const nextFollowUp = pendingFollowUps[0] || null;
  const nextFollowUpDate = nextFollowUp?.dueDate || lead.nextFollowUpDate || null;

  const isWon = WON_STAGES.has(lead.stage);
  const isLost = LOST_STAGES.has(lead.stage);

  // A lead has "Started Connect" if:
  // 1) firstContactedAt is recorded, OR
  // 2) lead progressed beyond untouched new_lead / not_contacted, OR
  // 3) a non-pending call/meeting interaction outcome is recorded or a follow-up was completed.
  const hasStartedConnect =
    Boolean(lead.firstContactedAt) ||
    (!PRE_CONNECT_STAGES.has(lead.stage) && !isLost) ||
    Boolean(
      lead.lastInteractionOutcome &&
        lead.lastInteractionOutcome !== 'Pending Outreach'
    ) ||
    completedFollowUps.length > 0;

  let connectState: LeadConnectAndFollowUpSummary['connectState'] = 'awaiting';
  let connectLabel = 'Awaiting Connect';

  if (isWon) {
    connectState = 'won';
    connectLabel = 'Booked / Active';
  } else if (isLost) {
    connectState = 'lost';
    connectLabel = 'Closed';
  } else if (hasStartedConnect) {
    connectState = 'connected';
    connectLabel =
      lead.firstResponseMinutes !== undefined
        ? `Connected (${lead.firstResponseMinutes}m)`
        : 'Started Connect';
  }

  let followupStatus: LeadConnectAndFollowUpSummary['followupStatus'] = 'none';
  let followupLabel = 'No follow-up';

  if (!isLost && nextFollowUpDate) {
    if (nextFollowUpDate < today) {
      followupStatus = 'overdue';
      const timeLabel = nextFollowUp?.dueDate === nextFollowUpDate && nextFollowUp?.time ? ` · ${nextFollowUp.time}` : '';
      followupLabel = `Overdue (${nextFollowUpDate}${timeLabel})`;
    } else if (nextFollowUpDate === today) {
      followupStatus = 'due_today';
      const timeLabel = nextFollowUp?.time ? ` · ${nextFollowUp.time}` : '';
      followupLabel = `Due Today${timeLabel}`;
    } else {
      followupStatus = 'upcoming';
      const typeLabel =
        nextFollowUp?.type === 'site_visit'
          ? 'Visit'
          : nextFollowUp?.type === 'meeting'
            ? 'Meet'
            : nextFollowUp?.type === 'whatsapp'
              ? 'WA'
              : 'Call';
      followupLabel = `${nextFollowUpDate} · ${typeLabel}`;
    }
  }

  const lastOutcomeLabel =
    lead.lastInteractionOutcome ||
    lead.latestRemarkSummary ||
    (completedFollowUps[0]?.outcomeSummary || '');

  return {
    hasStartedConnect,
    connectState,
    connectLabel,
    lastOutcomeLabel,
    nextFollowUp,
    nextFollowUpDate,
    followupStatus,
    followupLabel,
    pendingCount: pendingFollowUps.length,
    completedCount: completedFollowUps.length,
  };
}

export const PUNE_LOCALITY_CHIPS: ReadonlyArray<{
  locality: string;
  zone: PuneZone;
  societies: string[];
}> = [
  {
    locality: 'Baner',
    zone: 'West Pune (Baner/Hinjewadi)',
    societies: ['Rohan Ekam', 'Teerth Towers', 'Panchshil Yoopune Annex'],
  },
  {
    locality: 'Wakad',
    zone: 'West Pune (Baner/Hinjewadi)',
    societies: ['Kolte Patil Pink City', 'Mont Vert Tropez', 'Kalpataru Splendour'],
  },
  {
    locality: 'Hinjewadi',
    zone: 'West Pune (Baner/Hinjewadi)',
    societies: ['Blue Ridge Township', 'Kolte Patil Life Republic', 'Godrej 24'],
  },
  {
    locality: 'Kharadi',
    zone: 'East Pune (KP/Kharadi)',
    societies: ['Panchshil Towers', 'Gera Song of Joy', 'Yoo Villas', 'Eon Homes'],
  },
  {
    locality: 'Viman Nagar',
    zone: 'East Pune (KP/Kharadi)',
    societies: ['Clover Acropolis', 'Konark Campus', 'Marvel Ritz'],
  },
  {
    locality: 'Koregaon Park',
    zone: 'East Pune (KP/Kharadi)',
    societies: ['Yoo Pune', 'Marvel Sangria', 'Lane 7 Boutique Villas'],
  },
  {
    locality: 'Hadapsar / Magarpatta',
    zone: 'East Pune (KP/Kharadi)',
    societies: ['Amanora Park Town', 'Magarpatta Cybercity Jasminium'],
  },
  {
    locality: 'Pimple Saudagar',
    zone: 'PCMC / Pimple Saudagar',
    societies: ['Roseland Residency', 'Kunal Icon', 'Planet Millennium'],
  },
  {
    locality: 'Kothrud',
    zone: 'Central Pune (Kothrud/Prabhat Rd)',
    societies: ['Mahatma Society', 'Karve Nagar Heights', 'Kumar Karishma'],
  },
];

export const PUNE_ZONE_OPTIONS: PuneZone[] = [
  'West Pune (Baner/Hinjewadi)',
  'East Pune (KP/Kharadi)',
  'Central Pune (Kothrud/Prabhat Rd)',
  'PCMC / Pimple Saudagar',
  'Expressway (Lodha Belmondo)',
];

/**
 * Infers Pune micro-market zone from a typed locality or society string.
 */
export function inferPuneZone(locality?: string): PuneZone | undefined {
  const s = (locality || '').toLowerCase();
  if (!s) return undefined;
  if (
    s.includes('baner') ||
    s.includes('balewadi') ||
    s.includes('wakad') ||
    s.includes('hinjewadi') ||
    s.includes('pashan') ||
    s.includes('sus') ||
    s.includes('bavdhan')
  ) {
    return 'West Pune (Baner/Hinjewadi)';
  }
  if (
    s.includes('kharadi') ||
    s.includes('viman') ||
    s.includes('koregaon') ||
    s.includes('kp') ||
    s.includes('kalyani') ||
    s.includes('hadapsar') ||
    s.includes('amanora') ||
    s.includes('magarpatta') ||
    s.includes('wagholi') ||
    s.includes('nibm') ||
    s.includes('mundhwa')
  ) {
    return 'East Pune (KP/Kharadi)';
  }
  if (
    s.includes('pimple') ||
    s.includes('pcmc') ||
    s.includes('ravet') ||
    s.includes('punawale') ||
    s.includes('tathawade') ||
    s.includes('moshi') ||
    s.includes('chinchwad') ||
    s.includes('akurdi')
  ) {
    return 'PCMC / Pimple Saudagar';
  }
  if (s.includes('belmondo') || s.includes('expressway') || s.includes('gahunj')) {
    return 'Expressway (Lodha Belmondo)';
  }
  if (
    s.includes('kothrud') ||
    s.includes('aundh') ||
    s.includes('prabhat') ||
    s.includes('shivajinagar') ||
    s.includes('karve') ||
    s.includes('sinhagad') ||
    s.includes('deccan') ||
    s.includes('camp')
  ) {
    return 'Central Pune (Kothrud/Prabhat Rd)';
  }
  return undefined;
}

export function formatPossessionStatusLabel(status?: Lead['possessionStatus']): string {
  switch (status) {
    case 'keys_received':
      return 'Keys Received';
    case 'pre_possession_laser_allowed':
      return 'Pre-Possession (Laser OK)';
    case 'delayed_by_builder':
      return 'Possession Delayed';
    case 'civil_noc_pending':
      return 'Civil NOC Pending';
    default:
      return '';
  }
}

/**
 * Generates a realistic Pune interior design CRM sample dataset covering
 * Meta Ads, BuyOut/Third-Party, Google Ads, Channel Partner, and Reference leads
 * across Started Connect, Awaiting Connect, Due Today, Overdue, Site Visit, and BOQ Sent states.
 */
export function buildPuneRealScenarioPack(users: User[]): {
  leads: Array<Omit<Lead, 'id' | 'leadCode' | 'phase' | 'createdAt' | 'updatedAt' | 'lastActivityAt'> & { seedTag: string; followUpSpec?: { type: FollowUp['type']; dueDate: string; time: string; note: string; status: FollowUp['status']; outcomeSummary?: string } }>;
} {
  const salesMembers = users.filter((u) => u.status !== 'inactive' && u.role === 'sales_executive');
  const fallbackUser = users.find((u) => u.status !== 'inactive')?.id || 'user-3';
  const pickRep = (idx: number, preferredSource?: LeadSource) => {
    if (preferredSource) {
      const matched = salesMembers.find((u) =>
        (u.permissions?.assignedLeadTypes || []).some(
          (t) => t.toLowerCase() === preferredSource.toLowerCase()
        )
      );
      if (matched) return matched.id;
    }
    return salesMembers[idx % Math.max(1, salesMembers.length)]?.id || fallbackUser;
  };

  const today = formatISO(new Date(), { representation: 'date' });
  const yesterday = formatISO(subDays(new Date(), 1), { representation: 'date' });
  const tomorrow = formatISO(addDays(new Date(), 1), { representation: 'date' });
  const plus3Days = formatISO(addDays(new Date(), 3), { representation: 'date' });
  const possession30 = formatISO(addDays(new Date(), 30), { representation: 'date' });
  const possession75 = formatISO(addDays(new Date(), 75), { representation: 'date' });
  const nowIso = new Date().toISOString();

  return {
    leads: [
      {
        seedTag: 'pune-meta-fresh',
        name: 'Aarav Deshmukh',
        phone: '+91 9823011420',
        email: 'aarav.deshmukh@example.com',
        city: 'Pune',
        locality: 'Baner',
        puneZone: 'West Pune (Baner/Hinjewadi)',
        builderSocietyName: 'Rohan Ekam, Baner',
        possessionStatus: 'keys_received',
        targetFestival: 'Diwali Griha Pravesh',
        source: 'Meta Ads',
        propertyType: '3 BHK',
        carpetArea: 900,
        projectType: 'Full Home',
        budget: 2450000,
        expectedPossessionDate: possession30,
        stylePreference: ['Modern Warm Minimalist'],
        temperature: 'hot',
        stage: 'new_lead',
        assignedTo: pickRep(0, 'Meta Ads'),
        expectedValue: 2450000,
        winProbability: 65,
        tags: ['Baner 3 BHK', 'Full Home', 'Keys Received'],
        requirementsNotes: 'Looking for complete modular kitchen, 3 wardrobes & living room fluted panelling. Possession completed last week.',
        lastInteractionOutcome: 'Pending Outreach',
      },
      {
        seedTag: 'pune-connected-wakad',
        name: 'Snehal Kulkarni',
        phone: '+91 9850944120',
        email: 'snehal.kulkarni@example.com',
        city: 'Pune',
        locality: 'Hinjewadi / Wakad',
        puneZone: 'West Pune (Baner/Hinjewadi)',
        builderSocietyName: 'Kolte Patil Life Republic R4',
        possessionStatus: 'keys_received',
        targetFestival: 'Immediate',
        source: 'Meta Ads',
        propertyType: '2 BHK',
        carpetArea: 750,
        projectType: 'Full Home',
        budget: 1450000,
        expectedPossessionDate: possession30,
        stylePreference: ['Contemporary', 'Nordic'],
        temperature: 'hot',
        stage: 'contacted',
        assignedTo: pickRep(0, 'Meta Ads'),
        expectedValue: 1450000,
        winProbability: 70,
        tags: ['Life Republic', '2 BHK 750 sq ft', 'Call Connected'],
        firstContactedAt: nowIso,
        firstResponseMinutes: 9,
        lastInteractionOutcome: 'Connected — Positive, floor plan WhatsApped; wants Baner studio visit',
        latestRemarkSummary: 'Client liked sample 2BHK BWR ply finishes; requested call back at 4 PM with spouse.',
        nextFollowUpDate: today,
        requirementsNotes: 'L-shaped modular kitchen with tall unit + 2 hydraulic bed wardrobes.',
        followUpSpec: {
          type: 'call',
          dueDate: today,
          time: '16:00',
          note: 'Confirm Saturday Baner studio material selection slot with spouse',
          status: 'pending',
        },
      },
      {
        seedTag: 'pune-visit-kharadi',
        name: 'Rohan & Meera Patwardhan',
        phone: '+91 9822577890',
        email: 'rohan.patwardhan@example.com',
        city: 'Pune',
        locality: 'Kharadi',
        puneZone: 'East Pune (KP/Kharadi)',
        builderSocietyName: 'Panchshil Towers, Kharadi',
        possessionStatus: 'pre_possession_laser_allowed',
        targetFestival: 'Gudi Padwa',
        source: 'Google Ads',
        propertyType: '3 BHK',
        carpetArea: 1280,
        projectType: 'Full Home',
        budget: 3600000,
        expectedPossessionDate: possession75,
        stylePreference: ['Modern Luxe', 'Italian Marble'],
        temperature: 'hot',
        stage: 'site_visit_scheduled',
        siteVisitDate: tomorrow,
        siteVisitStatus: 'scheduled',
        siteVisitAddress: 'Tower B-1402, Panchshil Towers, Kharadi',
        assignedTo: pickRep(1, 'Google Ads'),
        expectedValue: 3600000,
        winProbability: 80,
        tags: ['Panchshil Towers', '3 BHK Luxe', 'Site Visit Booked'],
        firstContactedAt: nowIso,
        firstResponseMinutes: 14,
        lastInteractionOutcome: 'Laser Site Measurement Fixed for Tomorrow 11:30 AM',
        latestRemarkSummary: 'Builder pre-possession measurement gate pass arranged by homeowner.',
        nextFollowUpDate: tomorrow,
        requirementsNotes: 'Acoustic TV feature wall, walk-in wardrobe in master, false ceiling & profile lighting.',
        followUpSpec: {
          type: 'site_visit',
          dueDate: tomorrow,
          time: '11:30',
          note: 'On-site laser measurement & electrical civil check at Panchshil Towers B-1402',
          status: 'pending',
        },
      },
      {
        seedTag: 'pune-boq-pimplesaudagar',
        name: 'Vikramjit & Pooja Bhosale',
        phone: '+91 9765088211',
        email: 'vikram.bhosale@example.com',
        city: 'Pune',
        locality: 'Pimple Saudagar',
        puneZone: 'PCMC / Pimple Saudagar',
        builderSocietyName: 'Roseland Residency',
        possessionStatus: 'keys_received',
        source: 'Reference',
        propertyType: '3 BHK',
        carpetArea: 900,
        projectType: 'Full Home',
        budget: 2150000,
        expectedPossessionDate: possession30,
        stylePreference: ['Warm Wood', 'Classic Modern'],
        temperature: 'hot',
        stage: 'quotation_sent',
        assignedTo: pickRep(2),
        expectedValue: 2150000,
        winProbability: 85,
        tags: ['BOQ Sent', 'PCMC', 'Hettich Hardware'],
        firstContactedAt: nowIso,
        firstResponseMinutes: 18,
        lastInteractionOutcome: 'Itemized ₹21.4L BOQ V2 sent — negotiating acrylic vs PU finish',
        latestRemarkSummary: 'Comparing EUS quote with local contractor; loves 10-yr warranty & factory finish.',
        nextFollowUpDate: yesterday,
        requirementsNotes: 'Sent Premium BWR Ply + Hettich InnoTech BOQ. Decision expected this week.',
        followUpSpec: {
          type: 'quote_followup',
          dueDate: yesterday,
          time: '17:30',
          note: 'Final BOQ closing call: offer free shoe rack + glass crockery LED upgrade on token',
          status: 'pending',
        },
      },
      {
        seedTag: 'pune-buyout-vimannagar',
        name: 'Nikhil Malhotra',
        phone: '+91 9922033418',
        email: 'nikhil.malhotra@example.com',
        city: 'Pune',
        locality: 'Viman Nagar',
        puneZone: 'East Pune (KP/Kharadi)',
        builderSocietyName: 'Clover Acropolis, Viman Nagar',
        possessionStatus: 'keys_received',
        source: 'BuyOut/Third-Party',
        propertyType: '2 BHK',
        carpetArea: 750,
        projectType: 'Modular Kitchen',
        budget: 980000,
        expectedPossessionDate: possession30,
        stylePreference: ['Sleek Matte'],
        temperature: 'warm',
        stage: 'requirement_discussion',
        assignedTo: pickRep(1, 'BuyOut/Third-Party'),
        expectedValue: 980000,
        winProbability: 60,
        tags: ['BuyOut Lead', 'Kitchen + Wardrobes', 'Viman Nagar'],
        firstContactedAt: nowIso,
        firstResponseMinutes: 22,
        lastInteractionOutcome: 'Connected — Scope discussed for Kitchen + 2 Bedroom Wardrobes',
        latestRemarkSummary: 'Looking to finalize within ₹10L; wants 3D render before paying token.',
        nextFollowUpDate: plus3Days,
        requirementsNotes: 'Lived-in flat upgrade without heavy civil breakage.',
        followUpSpec: {
          type: 'meeting',
          dueDate: plus3Days,
          time: '15:00',
          note: 'Share 3D concept & tentative kitchen estimate',
          status: 'pending',
        },
      },
      {
        seedTag: 'pune-kp-luxury',
        name: 'Dr. Kavita & Sanjay Gokhale',
        phone: '+91 9890122300',
        email: 'kavita.gokhale@example.com',
        city: 'Pune',
        locality: 'Koregaon Park / Kothrud',
        puneZone: 'Central Pune (Kothrud/Prabhat Rd)',
        builderSocietyName: 'Mahatma Society Bungalow, Kothrud',
        possessionStatus: 'keys_received',
        source: 'Architect Partner',
        propertyType: '4 BHK',
        carpetArea: 1850,
        projectType: 'Full Home',
        budget: 5800000,
        expectedPossessionDate: possession75,
        stylePreference: ['Bespoke Veneer', 'Quiet Luxury'],
        temperature: 'hot',
        stage: 'negotiation',
        assignedTo: pickRep(0),
        expectedValue: 5800000,
        winProbability: 90,
        tags: ['VIP Bungalow', '₹58L Mandate', 'Kothrud'],
        firstContactedAt: nowIso,
        firstResponseMinutes: 6,
        lastInteractionOutcome: 'BoQ V3 Approved in Principle — Token signing scheduled',
        latestRemarkSummary: 'Approved natural veneer & brass inlay palette at Baner Studio.',
        nextFollowUpDate: today,
        requirementsNotes: 'Complete villa turnkey interiors including puja room carved jali & home theatre acoustics.',
        followUpSpec: {
          type: 'meeting',
          dueDate: today,
          time: '18:00',
          note: 'Collect 10% booking token cheque & sign Design Agreement',
          status: 'pending',
        },
      },
    ],
  };
}
