import { Lead } from '@/types';

export interface LeadSlaInfo {
  status: 'within_15m' | 'within_1h' | 'lagging' | 'breached' | 'contacted';
  label: string;
  badgeClass: string;
  elapsedMinutes: number;
  isBreached: boolean;
}

export interface LeadRottingInfo {
  isRotting: boolean;
  daysInactive: number;
  label: string;
  badgeClass: string;
  severity: 'none' | 'warning' | 'critical';
}

/**
 * Calculates Speed-to-Lead SLA response status.
 * - Under 15m: Fast response (best practice for Meta/Google ad leads)
 * - Under 1h: Good standard
 * - 1h-4h: Lagging
 * - > 4h: SLA Breached
 */
export function getLeadSlaInfo(lead: Lead): LeadSlaInfo {
  const isNew = lead.stage === 'new_lead';
  
  if (!isNew || lead.firstContactedAt) {
    const responseMins = lead.firstResponseMinutes;
    return {
      status: 'contacted',
      label: responseMins !== undefined ? `Responded in ${responseMins}m` : 'Contacted',
      badgeClass: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30',
      elapsedMinutes: responseMins || 0,
      isBreached: false,
    };
  }

  const createdTime = new Date(lead.createdAt || Date.now()).getTime();
  const elapsedMinutes = Math.max(0, Math.floor((Date.now() - createdTime) / (1000 * 60)));

  if (elapsedMinutes < 15) {
    return {
      status: 'within_15m',
      label: `⚡ Fast SLA (${elapsedMinutes}m)`,
      badgeClass: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/40 animate-pulse font-bold',
      elapsedMinutes,
      isBreached: false,
    };
  } else if (elapsedMinutes < 60) {
    return {
      status: 'within_1h',
      label: `⏱️ SLA Normal (${elapsedMinutes}m)`,
      badgeClass: 'bg-sky-500/15 text-sky-400 border-sky-500/40 font-medium',
      elapsedMinutes,
      isBreached: false,
    };
  } else if (elapsedMinutes < 240) {
    return {
      status: 'lagging',
      label: `⚠️ Lagging (${Math.floor(elapsedMinutes / 60)}h ${elapsedMinutes % 60}m)`,
      badgeClass: 'bg-amber-500/15 text-amber-400 border-amber-500/40 font-medium',
      elapsedMinutes,
      isBreached: false,
    };
  } else {
    const hours = Math.floor(elapsedMinutes / 60);
    return {
      status: 'breached',
      label: `🚨 SLA Breached (${hours}h+)`,
      badgeClass: 'bg-rose-500/20 text-rose-400 border-rose-500/50 font-bold animate-pulse',
      elapsedMinutes,
      isBreached: true,
    };
  }
}

/**
 * Calculates Lead Rotting / Stale status:
 * Highlights leads that have had no touchpoints for > 3 days (hot) or > 7 days (warm/others).
 */
export function getLeadRottingInfo(lead: Lead): LeadRottingInfo {
  // Closed leads or completed handovers don't rot
  if (lead.stage === 'lost' || lead.stage === 'booking_token' || lead.stage === 'post_handover') {
    return {
      isRotting: false,
      daysInactive: 0,
      label: '',
      badgeClass: '',
      severity: 'none',
    };
  }

  const lastActivityTime = new Date(lead.lastActivityAt || lead.updatedAt || lead.createdAt || Date.now()).getTime();
  const daysInactive = Math.max(0, Math.floor((Date.now() - lastActivityTime) / (1000 * 60 * 60 * 24)));

  if (lead.temperature === 'hot' && daysInactive >= 3) {
    return {
      isRotting: true,
      daysInactive,
      label: `🔥 Stale Hot Lead (${daysInactive}d no touch)`,
      badgeClass: 'bg-rose-500/20 text-rose-400 border-rose-500/50 font-bold animate-pulse',
      severity: 'critical',
    };
  } else if (daysInactive >= 7) {
    return {
      isRotting: true,
      daysInactive,
      label: `⚠️ Rotting (${daysInactive}d neglected)`,
      badgeClass: 'bg-orange-500/20 text-orange-400 border-orange-500/50 font-bold',
      severity: 'critical',
    };
  } else if (daysInactive >= 4) {
    return {
      isRotting: true,
      daysInactive,
      label: `⏱️ Inactive (${daysInactive}d)`,
      badgeClass: 'bg-amber-500/15 text-amber-400 border-amber-500/35',
      severity: 'warning',
    };
  }

  return {
    isRotting: false,
    daysInactive,
    label: '',
    badgeClass: '',
    severity: 'none',
  };
}
