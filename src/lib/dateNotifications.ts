import { Lead, FollowUp, Project, NotificationItem, NotificationDateBucket, User } from '@/types';
import { format, addDays, parseISO } from 'date-fns';
import { getVisiblePhone } from '@/lib/phoneMasking';

function normalizeYmd(raw?: string | null): string | null {
  if (!raw || typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  const match = trimmed.match(/^(\d{4}-\d{2}-\d{2})/);
  if (match) return match[1];
  const parsed = new Date(trimmed);
  if (!isNaN(parsed.getTime())) {
    return format(parsed, 'yyyy-MM-dd');
  }
  return null;
}

function classifyDateBucket(ymd: string, todayYmd: string, tomorrowYmd: string): {
  bucket: NotificationDateBucket;
  humanLabel: string;
} {
  if (ymd < todayYmd) {
    return { bucket: 'overdue', humanLabel: `Overdue (${format(parseISO(ymd), 'd MMM')})` };
  }
  if (ymd === todayYmd) {
    return { bucket: 'today', humanLabel: 'Today' };
  }
  if (ymd === tomorrowYmd) {
    return { bucket: 'tomorrow', humanLabel: 'Tomorrow' };
  }
  return { bucket: 'upcoming', humanLabel: format(parseISO(ymd), 'EEE, d MMM') };
}

function formatFollowUpCategory(type: FollowUp['type']): string {
  switch (type) {
    case 'site_visit':
      return 'Site Visit';
    case 'call':
      return 'Call Follow-Up';
    case 'whatsapp':
      return 'WhatsApp Follow-Up';
    case 'meeting':
      return 'Studio Meeting';
    case 'quote_followup':
      return 'Quote Follow-Up';
    default:
      return 'Follow-Up';
  }
}

export interface GenerateDateNotificationInput {
  leads: Lead[];
  followUps: FollowUp[];
  projects?: Project[];
  referenceDate?: Date;
  readIds?: string[];
  dismissedIds?: string[];
  lookaheadDays?: number;
  viewer?: User | null;
}

/**
 * Deterministically generates date-wise notifications for scheduled site visits,
 * pending/rescheduled follow-ups, and upcoming project handovers.
 * Stable IDs prevent duplicate notification spam across real-time refreshes.
 */
export function generateDateWiseNotifications({
  leads,
  followUps,
  projects = [],
  referenceDate = new Date(),
  readIds = [],
  dismissedIds = [],
  lookaheadDays = 14,
  viewer,
}: GenerateDateNotificationInput): NotificationItem[] {
  const todayYmd = format(referenceDate, 'yyyy-MM-dd');
  const tomorrowYmd = format(addDays(referenceDate, 1), 'yyyy-MM-dd');
  const horizonYmd = format(addDays(referenceDate, lookaheadDays), 'yyyy-MM-dd');

  const readSet = new Set(readIds);
  const dismissedSet = new Set(dismissedIds);
  const items: NotificationItem[] = [];
  const coveredVisitLeadDates = new Set<string>();

  const leadMap = new Map(leads.map((l) => [l.id, l]));

  // 1. All pending & rescheduled follow-ups (includes scheduled site visits, calls, quotes, meetings)
  for (const fu of followUps) {
    if (fu.status === 'done') continue;
    const dueYmd = normalizeYmd(fu.dueDate);
    if (!dueYmd || dueYmd > horizonYmd) continue;

    const parentLead = leadMap.get(fu.leadId);
    if (parentLead?.stage === 'lost') continue;

    if (fu.type === 'site_visit') {
      coveredVisitLeadDates.add(`${fu.leadId}::${dueYmd}`);
    }

    const { bucket, humanLabel } = classifyDateBucket(dueYmd, todayYmd, tomorrowYmd);
    const id = `dw-fu-${fu.id}-${dueYmd}`;
    if (dismissedSet.has(id)) continue;

    const catLabel = formatFollowUpCategory(fu.type);
    const timePart = fu.time ? ` at ${fu.time}` : '';
    const locPart = parentLead?.locality ? ` • ${parentLead.locality}` : '';
    const rawPhone = fu.leadPhone || parentLead?.phone || '';
    const displayPhone = viewer
      ? getVisiblePhone(
          { phone: rawPhone, assignedTo: fu.assignedTo || parentLead?.assignedTo, source: parentLead?.source },
          viewer
        ).displayPhone
      : rawPhone;

    items.push({
      id,
      type: fu.type === 'site_visit' ? 'site_visit' : 'followup',
      title:
        bucket === 'overdue'
          ? `${catLabel} Overdue: ${fu.leadName}`
          : bucket === 'today'
            ? `${catLabel} Today${timePart}: ${fu.leadName}`
            : `${catLabel} (${humanLabel}): ${fu.leadName}`,
      message: `${fu.note || `${catLabel} scheduled`}${timePart}${locPart} (${displayPhone})`.trim(),
      timestamp: `${dueYmd}T${fu.time && /^\d{2}:\d{2}/.test(fu.time) ? fu.time.slice(0, 5) : '09:00'}:00`,
      read: readSet.has(id),
      leadId: fu.leadId,
      followUpId: fu.id,
      dueDate: dueYmd,
      dueTime: fu.time || undefined,
      dateBucket: bucket,
      categoryLabel: catLabel,
    });
  }

  // 2. Direct Site Visits scheduled on Leads (if not already represented by a FollowUp on that same date)
  for (const lead of leads) {
    if (lead.stage === 'lost' || lead.stage === 'handover') continue;
    if (!lead.siteVisitDate || lead.siteVisitStatus === 'completed' || lead.siteVisitStatus === 'cancelled') {
      continue;
    }

    const visitYmd = normalizeYmd(lead.siteVisitDate);
    if (!visitYmd || visitYmd > horizonYmd) continue;
    if (coveredVisitLeadDates.has(`${lead.id}::${visitYmd}`)) continue;

    const { bucket, humanLabel } = classifyDateBucket(visitYmd, todayYmd, tomorrowYmd);
    const id = `dw-visit-${lead.id}-${visitYmd}`;
    if (dismissedSet.has(id)) continue;

    const addrPart = lead.siteVisitAddress || lead.locality;
    const visitDisplayPhone = viewer ? getVisiblePhone(lead, viewer).displayPhone : lead.phone;
    items.push({
      id,
      type: 'site_visit',
      title:
        bucket === 'overdue'
          ? `Site Visit Overdue: ${lead.name}`
          : bucket === 'today'
            ? `Site Visit Scheduled Today: ${lead.name}`
            : `Site Visit (${humanLabel}): ${lead.name}`,
      message: `${lead.propertyType} at ${addrPart}${lead.siteVisitRemarks ? ` — ${lead.siteVisitRemarks}` : ''} (${visitDisplayPhone})`,
      timestamp: `${visitYmd}T10:00:00`,
      read: readSet.has(id),
      leadId: lead.id,
      dueDate: visitYmd,
      dateBucket: bucket,
      categoryLabel: 'Site Visit',
    });
  }

  // 3. Project Execution Target Handover Reminders
  for (const proj of projects) {
    if (proj.status === 'completed') continue;
    const targetYmd = normalizeYmd(proj.targetHandoverDate);
    if (!targetYmd || targetYmd > horizonYmd) continue;

    const { bucket, humanLabel } = classifyDateBucket(targetYmd, todayYmd, tomorrowYmd);
    const id = `dw-handover-${proj.id}-${targetYmd}`;
    if (dismissedSet.has(id)) continue;

    items.push({
      id,
      type: 'handover',
      title:
        bucket === 'overdue'
          ? `Handover Target Passed: ${proj.clientName}`
          : `Handover Due (${humanLabel}): ${proj.clientName}`,
      message: `${proj.leadCode} • ${proj.propertyType} (${proj.progressPercent}% complete) — ${proj.location}`,
      timestamp: `${targetYmd}T11:00:00`,
      read: readSet.has(id),
      leadId: proj.leadId,
      linkUrl: `/projects?projectId=${proj.id}`,
      dueDate: targetYmd,
      dateBucket: bucket,
      categoryLabel: 'Handover',
    });
  }

  // Sort: Overdue first -> Today -> Tomorrow -> Upcoming (earliest date first)
  const bucketRank: Record<NotificationDateBucket, number> = {
    overdue: 0,
    today: 1,
    tomorrow: 2,
    upcoming: 3,
  };

  items.sort((a, b) => {
    const rDiff = bucketRank[a.dateBucket || 'upcoming'] - bucketRank[b.dateBucket || 'upcoming'];
    if (rDiff !== 0) return rDiff;
    return (a.dueDate || a.timestamp).localeCompare(b.dueDate || b.timestamp);
  });

  return items;
}
