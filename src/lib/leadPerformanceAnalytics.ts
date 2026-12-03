import { Lead, Activity, FollowUp, Quotation, User, StageId } from '@/types';
import { STAGES } from '@/lib/pipeline';

export interface SourcePerformanceRow {
  source: string;
  totalLeads: number;
  sharePercent: number;
  connected: number;
  connectedPercent: number;
  notConnected: number;
  notConnectedPercent: number;
  untouched: number;
  attempted: number;
  siteVisitScheduled: number;
  siteVisited: number;
  siteVisitPercent: number;
  quoted: number;
  won: number;
  wonPercent: number;
  lost: number;
  lostPercent: number;
  pipelineValue: number;
  wonValue: number;
}

export interface AssigneePerformanceRow {
  userId: string;
  name: string;
  role: string;
  totalLeads: number;
  connected: number;
  connectedPercent: number;
  notConnected: number;
  siteVisited: number;
  siteVisitPercent: number;
  won: number;
  lost: number;
  pipelineValue: number;
}

export interface StageDistributionRow {
  stageId: StageId;
  stageName: string;
  color: string;
  count: number;
  percent: number;
  value: number;
}

export interface LostReasonRow {
  reason: string;
  count: number;
  percent: number;
  value: number;
}

export interface LeadPerformanceSummary {
  totalLeads: number;
  connectedCount: number;
  connectedPercent: number;
  notConnectedCount: number;
  notConnectedPercent: number;
  untouchedCount: number;
  attemptedCount: number;
  siteVisitScheduledCount: number;
  siteVisitedCount: number;
  siteVisitTotalFunnelCount: number;
  siteVisitPercent: number;
  quotedCount: number;
  quotedPercent: number;
  wonCount: number;
  wonPercent: number;
  lostCount: number;
  lostPercent: number;
  totalPipelineValue: number;
  wonValue: number;
  lostValue: number;
  bySource: SourcePerformanceRow[];
  byAssignee: AssigneePerformanceRow[];
  byStage: StageDistributionRow[];
  lostReasons: LostReasonRow[];
  classifiedLeads: Array<{
    lead: Lead;
    isConnected: boolean;
    isNotConnected: boolean;
    isSiteVisitScheduled: boolean;
    isSiteVisited: boolean;
    isQuoted: boolean;
    isWon: boolean;
    isLost: boolean;
  }>;
}

const NOT_CONNECTED_STAGES = new Set<StageId>(['new_lead', 'not_contacted', 'contact_attempted']);
const POST_VISIT_STAGES = new Set<StageId>([
  'site_visit_done',
  'requirement_discussion',
  'design_concept',
  'quotation_preparation',
  'quotation_sent',
  'negotiation',
  'booking_token',
  'design_contract',
  'production_execution',
  'installation_finishing',
  'handover',
  'post_handover',
]);
const QUOTED_STAGES = new Set<StageId>([
  'quotation_sent',
  'negotiation',
  'booking_token',
  'design_contract',
  'production_execution',
  'installation_finishing',
  'handover',
  'post_handover',
]);
const WON_STAGES = new Set<StageId>([
  'booking_token',
  'design_contract',
  'production_execution',
  'installation_finishing',
  'handover',
  'post_handover',
]);

function pct(part: number, total: number): number {
  if (!total || total <= 0) return 0;
  return Math.round((part / total) * 1000) / 10;
}

/**
 * Computes comprehensive lead performance telemetry across all lead sources (Meta Ads, Google Ads, etc.),
 * connectivity status (Connected vs Not Connected vs Lost), and Site Visit counts & conversion percentages.
 */
export function computeLeadPerformanceAnalytics(input: {
  leads: Lead[];
  activities?: Activity[];
  followUps?: FollowUp[];
  quotations?: Quotation[];
  users?: User[];
}): LeadPerformanceSummary {
  const { leads, activities = [], followUps = [], quotations = [], users = [] } = input;

  const actsByLead = new Map<string, Activity[]>();
  for (const a of activities) {
    const arr = actsByLead.get(a.leadId) || [];
    arr.push(a);
    actsByLead.set(a.leadId, arr);
  }

  const fusByLead = new Map<string, FollowUp[]>();
  for (const f of followUps) {
    const arr = fusByLead.get(f.leadId) || [];
    arr.push(f);
    fusByLead.set(f.leadId, arr);
  }

  const quotesByLead = new Set<string>(quotations.map((q) => q.leadId));
  const userMap = new Map(users.map((u) => [u.id, u]));

  let connectedCount = 0;
  let notConnectedCount = 0;
  let untouchedCount = 0;
  let attemptedCount = 0;
  let siteVisitScheduledCount = 0;
  let siteVisitedCount = 0;
  let quotedCount = 0;
  let wonCount = 0;
  let lostCount = 0;
  let totalPipelineValue = 0;
  let wonValue = 0;
  let lostValue = 0;

  const sourceBuckets = new Map<
    string,
    {
      source: string;
      totalLeads: number;
      connected: number;
      notConnected: number;
      untouched: number;
      attempted: number;
      siteVisitScheduled: number;
      siteVisited: number;
      quoted: number;
      won: number;
      lost: number;
      pipelineValue: number;
      wonValue: number;
    }
  >();

  const assigneeBuckets = new Map<
    string,
    {
      userId: string;
      name: string;
      role: string;
      totalLeads: number;
      connected: number;
      notConnected: number;
      siteVisited: number;
      won: number;
      lost: number;
      pipelineValue: number;
    }
  >();

  const stageCounts = new Map<StageId, { count: number; value: number }>();
  const lostReasonBuckets = new Map<string, { count: number; value: number }>();

  const classifiedLeads: LeadPerformanceSummary['classifiedLeads'] = [];

  for (const lead of leads) {
    const leadActs = actsByLead.get(lead.id) || [];
    const leadFus = fusByLead.get(lead.id) || [];
    const budget = Number(lead.budget || 0);

    totalPipelineValue += budget;

    const existingStage = stageCounts.get(lead.stage) || { count: 0, value: 0 };
    existingStage.count += 1;
    existingStage.value += budget;
    stageCounts.set(lead.stage, existingStage);

    const isLost = lead.stage === 'lost';
    const isWon = WON_STAGES.has(lead.stage);

    const hasVisitedStage = POST_VISIT_STAGES.has(lead.stage);
    const hasCompletedVisitFollowUp = leadFus.some(
      (f) => f.type === 'site_visit' && f.status === 'done'
    );
    const hasVisitActivity = leadActs.some(
      (a) =>
        a.type === 'site_visit' &&
        (!a.outcome || a.outcome === 'connected' || a.outcome === 'rescheduled')
    );
    const isSiteVisited =
      hasVisitedStage ||
      lead.siteVisitStatus === 'completed' ||
      hasCompletedVisitFollowUp ||
      hasVisitActivity;

    const hasPendingVisitFollowUp = leadFus.some(
      (f) => f.type === 'site_visit' && f.status !== 'done'
    );
    const isSiteVisitScheduled =
      !isSiteVisited &&
      !isLost &&
      (lead.stage === 'site_visit_scheduled' ||
        (Boolean(lead.siteVisitDate) && lead.siteVisitStatus !== 'cancelled') ||
        hasPendingVisitFollowUp);

    const isQuoted = QUOTED_STAGES.has(lead.stage) || quotesByLead.has(lead.id);

    const hasConnectedActivity = leadActs.some(
      (a) =>
        a.outcome === 'connected' ||
        a.type === 'office_meeting' ||
        a.type === 'video_consultation' ||
        a.type === 'quotation_discussion' ||
        a.type === 'payment_discussion' ||
        a.type === 'site_visit'
    );
    const hasCompletedTouchpoint = leadFus.some((f) => f.status === 'done');

    const isStageNotConnected = NOT_CONNECTED_STAGES.has(lead.stage);
    const isConnected =
      isWon ||
      isSiteVisited ||
      isSiteVisitScheduled ||
      isQuoted ||
      (!isLost && !isStageNotConnected) ||
      hasConnectedActivity ||
      hasCompletedTouchpoint;

    const isNotConnected = !isConnected && !isLost;
    const isUntouched = isNotConnected && (lead.stage === 'new_lead' || lead.stage === 'not_contacted');
    const isAttempted = isNotConnected && lead.stage === 'contact_attempted';

    if (isConnected) connectedCount++;
    if (isNotConnected) notConnectedCount++;
    if (isUntouched) untouchedCount++;
    if (isAttempted) attemptedCount++;
    if (isSiteVisitScheduled) siteVisitScheduledCount++;
    if (isSiteVisited) siteVisitedCount++;
    if (isQuoted) quotedCount++;
    if (isWon) {
      wonCount++;
      wonValue += budget;
    }
    if (isLost) {
      lostCount++;
      lostValue += budget;
      const reason = (lead.lostReason || 'Not Specified').trim();
      const rb = lostReasonBuckets.get(reason) || { count: 0, value: 0 };
      rb.count += 1;
      rb.value += budget;
      lostReasonBuckets.set(reason, rb);
    }

    classifiedLeads.push({
      lead,
      isConnected,
      isNotConnected,
      isSiteVisitScheduled,
      isSiteVisited,
      isQuoted,
      isWon,
      isLost,
    });

    // Aggregate by Lead Type / Source
    const sourceKey = (lead.source || 'Unknown').trim() || 'Unknown';
    const sb = sourceBuckets.get(sourceKey) || {
      source: sourceKey,
      totalLeads: 0,
      connected: 0,
      notConnected: 0,
      untouched: 0,
      attempted: 0,
      siteVisitScheduled: 0,
      siteVisited: 0,
      quoted: 0,
      won: 0,
      lost: 0,
      pipelineValue: 0,
      wonValue: 0,
    };
    sb.totalLeads += 1;
    if (isConnected) sb.connected += 1;
    if (isNotConnected) sb.notConnected += 1;
    if (isUntouched) sb.untouched += 1;
    if (isAttempted) sb.attempted += 1;
    if (isSiteVisitScheduled) sb.siteVisitScheduled += 1;
    if (isSiteVisited) sb.siteVisited += 1;
    if (isQuoted) sb.quoted += 1;
    if (isWon) {
      sb.won += 1;
      sb.wonValue += budget;
    }
    if (isLost) sb.lost += 1;
    sb.pipelineValue += budget;
    sourceBuckets.set(sourceKey, sb);

    // Aggregate by Assignee
    const assigneeId = lead.assignedTo || 'unassigned';
    const assigneeObj = userMap.get(assigneeId);
    const ab = assigneeBuckets.get(assigneeId) || {
      userId: assigneeId,
      name: assigneeObj?.name || 'Unassigned',
      role: assigneeObj?.role || 'unassigned',
      totalLeads: 0,
      connected: 0,
      notConnected: 0,
      siteVisited: 0,
      won: 0,
      lost: 0,
      pipelineValue: 0,
    };
    ab.totalLeads += 1;
    if (isConnected) ab.connected += 1;
    if (isNotConnected) ab.notConnected += 1;
    if (isSiteVisited) ab.siteVisited += 1;
    if (isWon) ab.won += 1;
    if (isLost) ab.lost += 1;
    ab.pipelineValue += budget;
    assigneeBuckets.set(assigneeId, ab);
  }

  const totalLeads = leads.length;

  const bySource: SourcePerformanceRow[] = Array.from(sourceBuckets.values())
    .map((b) => ({
      ...b,
      sharePercent: pct(b.totalLeads, totalLeads),
      connectedPercent: pct(b.connected, b.totalLeads),
      notConnectedPercent: pct(b.notConnected, b.totalLeads),
      siteVisitPercent: pct(b.siteVisited, b.totalLeads),
      wonPercent: pct(b.won, b.totalLeads),
      lostPercent: pct(b.lost, b.totalLeads),
    }))
    .sort((a, b) => b.totalLeads - a.totalLeads || b.siteVisited - a.siteVisited);

  const byAssignee: AssigneePerformanceRow[] = Array.from(assigneeBuckets.values())
    .map((a) => ({
      ...a,
      connectedPercent: pct(a.connected, a.totalLeads),
      siteVisitPercent: pct(a.siteVisited, a.totalLeads),
    }))
    .sort((a, b) => b.totalLeads - a.totalLeads);

  const byStage: StageDistributionRow[] = STAGES.map((st) => {
    const entry = stageCounts.get(st.id) || { count: 0, value: 0 };
    return {
      stageId: st.id,
      stageName: st.name,
      color: st.color,
      count: entry.count,
      percent: pct(entry.count, totalLeads),
      value: entry.value,
    };
  }).filter((row) => row.count > 0);

  const lostReasons: LostReasonRow[] = Array.from(lostReasonBuckets.entries())
    .map(([reason, val]) => ({
      reason,
      count: val.count,
      percent: pct(val.count, lostCount),
      value: val.value,
    }))
    .sort((a, b) => b.count - a.count);

  return {
    totalLeads,
    connectedCount,
    connectedPercent: pct(connectedCount, totalLeads),
    notConnectedCount,
    notConnectedPercent: pct(notConnectedCount, totalLeads),
    untouchedCount,
    attemptedCount,
    siteVisitScheduledCount,
    siteVisitedCount,
    siteVisitTotalFunnelCount: siteVisitedCount + siteVisitScheduledCount,
    siteVisitPercent: pct(siteVisitedCount, totalLeads),
    quotedCount,
    quotedPercent: pct(quotedCount, totalLeads),
    wonCount,
    wonPercent: pct(wonCount, totalLeads),
    lostCount,
    lostPercent: pct(lostCount, totalLeads),
    totalPipelineValue,
    wonValue,
    lostValue,
    bySource,
    byAssignee,
    byStage,
    lostReasons,
    classifiedLeads,
  };
}
