import { Lead, User } from '@/types';
import { STAGES } from './pipeline';

export interface MonthlySourceStat {
  source: string;
  leads: number;
  sharePercent: number;
  value: number;
  siteVisits: number;
  bookings: number;
  conversionRate: number;
}

export interface MonthlySalespersonStat {
  userId: string;
  name: string;
  role: string;
  leadsAssigned: number;
  siteVisits: number;
  bookings: number;
  conversionRate: number;
  totalPipelineValue: number;
  wonValue: number;
  avgResponseMins: number;
}

export interface MonthlyPropertyStat {
  propertyType: string;
  count: number;
  percentage: number;
  totalValue: number;
}

export interface MonthSummary {
  monthKey: string; // YYYY-MM
  monthLabel: string; // e.g. "Nov 2026"
  monthFullLabel: string; // e.g. "November 2026"
  totalLeads: number;
  totalValue: number;
  avgBudget: number;
  hotCount: number;
  warmCount: number;
  coldCount: number;
  siteVisitsCount: number;
  siteVisitRate: number; // siteVisits / totalLeads
  bookingsCount: number;
  wonValue: number;
  lostCount: number;
  conversionRate: number; // bookings / totalLeads
  avgResponseMinutes: number;
  sources: MonthlySourceStat[];
  salespeople: MonthlySalespersonStat[];
  propertyTypes: MonthlyPropertyStat[];
  stageCounts: { stageId: string; stageName: string; count: number }[];
  momLeadsGrowth: number; // % vs previous month
  momValueGrowth: number; // % vs previous month
  momBookingsGrowth: number; // % vs previous month
}

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'
];

const MONTH_SHORT = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'
];

export function getLeadMonthKey(lead: Lead): string {
  const dateStr = lead.createdAt || lead.updatedAt || new Date().toISOString();
  try {
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return new Date().toISOString().slice(0, 7);
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    return `${year}-${month}`;
  } catch {
    return new Date().toISOString().slice(0, 7);
  }
}

export function formatMonthKeyLabel(monthKey: string, short = true): string {
  const [yearStr, monthStr] = monthKey.split('-');
  const monthIdx = parseInt(monthStr, 10) - 1;
  const year = yearStr || '2026';
  if (monthIdx >= 0 && monthIdx < 12) {
    return short ? `${MONTH_SHORT[monthIdx]} ${year}` : `${MONTH_NAMES[monthIdx]} ${year}`;
  }
  return monthKey;
}

/**
 * Calculates complete month-by-month and single-month analytics across all lead mandates.
 */
export function computeMonthlyLeadStats(leads: Lead[], users: User[]): {
  availableMonths: { monthKey: string; label: string; count: number }[];
  allMonthsTrend: {
    monthKey: string;
    monthLabel: string;
    leads: number;
    siteVisits: number;
    bookings: number;
    pipelineValueLakhs: number;
    wonValueLakhs: number;
    conversionRate: number;
  }[];
  getMonthSummary: (monthKey?: string) => MonthSummary;
} {
  const userMap = new Map<string, User>(users.map((u) => [u.id, u]));

  // Group leads by YYYY-MM
  const monthMap = new Map<string, Lead[]>();

  leads.forEach((l) => {
    const key = getLeadMonthKey(l);
    if (!monthMap.has(key)) {
      monthMap.set(key, []);
    }
    monthMap.get(key)!.push(l);
  });

  // Always ensure current month exists in the map
  const currentKey = new Date().toISOString().slice(0, 7);
  if (!monthMap.has(currentKey)) {
    monthMap.set(currentKey, []);
  }

  // Sorted list of months (chronological)
  const sortedMonthKeys = Array.from(monthMap.keys()).sort();

  const availableMonths = sortedMonthKeys
    .map((key) => ({
      monthKey: key,
      label: formatMonthKeyLabel(key, false),
      count: monthMap.get(key)!.length,
    }))
    .reverse(); // newest first for selection dropdown

  // Compute 12-month Trend Chart Data
  const allMonthsTrend = sortedMonthKeys.map((key) => {
    const mLeads = monthMap.get(key) || [];
    const leadsCount = mLeads.length;
    let siteVisits = 0;
    let bookings = 0;
    let totalValue = 0;
    let wonValue = 0;

    mLeads.forEach((l) => {
      totalValue += l.budget || 0;
      if (l.stage === 'site_visit_scheduled' || l.stage === 'site_visit_done') {
        siteVisits++;
      }
      if (l.stage === 'booking_token' || l.stage === 'design_contract' || l.stage === 'post_handover') {
        bookings++;
        wonValue += l.budget || 0;
      }
    });

    return {
      monthKey: key,
      monthLabel: formatMonthKeyLabel(key, true),
      leads: leadsCount,
      siteVisits,
      bookings,
      pipelineValueLakhs: Math.round((totalValue / 100000) * 10) / 10,
      wonValueLakhs: Math.round((wonValue / 100000) * 10) / 10,
      conversionRate: leadsCount > 0 ? Math.round((bookings / leadsCount) * 100) : 0,
    };
  });

  const getMonthSummary = (targetMonthKey?: string): MonthSummary => {
    const activeKey = targetMonthKey && targetMonthKey !== 'all' ? targetMonthKey : currentKey;
    const mLeads = targetMonthKey === 'all' ? leads : (monthMap.get(activeKey) || []);
    const totalLeads = mLeads.length;

    let totalValue = 0;
    let wonValue = 0;
    let hotCount = 0;
    let warmCount = 0;
    let coldCount = 0;
    let siteVisitsCount = 0;
    let bookingsCount = 0;
    let lostCount = 0;
    let responseMinutesSum = 0;
    let responseCount = 0;

    const sourceStatsMap = new Map<string, { leads: number; value: number; siteVisits: number; bookings: number }>();
    const salespersonMap = new Map<string, { leads: number; siteVisits: number; bookings: number; pipeline: number; won: number; respSum: number; respCount: number }>();
    const propertyTypeMap = new Map<string, { count: number; value: number }>();
    const stageCountsMap = new Map<string, number>();

    // Initialise stage map
    STAGES.forEach((s) => stageCountsMap.set(s.id, 0));

    mLeads.forEach((lead) => {
      const budget = lead.budget || 0;
      totalValue += budget;

      if (lead.temperature === 'hot') hotCount++;
      else if (lead.temperature === 'warm') warmCount++;
      else coldCount++;

      if (lead.stage === 'site_visit_scheduled' || lead.stage === 'site_visit_done') {
        siteVisitsCount++;
      }
      if (lead.stage === 'booking_token' || lead.stage === 'design_contract' || lead.stage === 'post_handover') {
        bookingsCount++;
        wonValue += budget;
      }
      if (lead.stage === 'lost') {
        lostCount++;
      }

      // SLA response
      if (lead.firstResponseMinutes !== undefined && lead.firstResponseMinutes > 0) {
        responseMinutesSum += lead.firstResponseMinutes;
        responseCount++;
      }

      // Stage counts
      stageCountsMap.set(lead.stage, (stageCountsMap.get(lead.stage) || 0) + 1);

      // Sources
      const src = lead.source || 'Other';
      if (!sourceStatsMap.has(src)) {
        sourceStatsMap.set(src, { leads: 0, value: 0, siteVisits: 0, bookings: 0 });
      }
      const sObj = sourceStatsMap.get(src)!;
      sObj.leads++;
      sObj.value += budget;
      if (lead.stage === 'site_visit_scheduled' || lead.stage === 'site_visit_done') sObj.siteVisits++;
      if (lead.stage === 'booking_token' || lead.stage === 'design_contract' || lead.stage === 'post_handover') sObj.bookings++;

      // Salesperson
      const assigneeId = lead.assignedTo || 'unassigned';
      if (!salespersonMap.has(assigneeId)) {
        salespersonMap.set(assigneeId, { leads: 0, siteVisits: 0, bookings: 0, pipeline: 0, won: 0, respSum: 0, respCount: 0 });
      }
      const pObj = salespersonMap.get(assigneeId)!;
      pObj.leads++;
      pObj.pipeline += budget;
      if (lead.stage === 'site_visit_scheduled' || lead.stage === 'site_visit_done') pObj.siteVisits++;
      if (lead.stage === 'booking_token' || lead.stage === 'design_contract' || lead.stage === 'post_handover') {
        pObj.bookings++;
        pObj.won += budget;
      }
      if (lead.firstResponseMinutes) {
        pObj.respSum += lead.firstResponseMinutes;
        pObj.respCount++;
      }

      // Property type
      const pType = lead.propertyType || '2 BHK';
      if (!propertyTypeMap.has(pType)) {
        propertyTypeMap.set(pType, { count: 0, value: 0 });
      }
      const ptObj = propertyTypeMap.get(pType)!;
      ptObj.count++;
      ptObj.value += budget;
    });

    // Calculate MoM Growth vs Previous Month
    let momLeadsGrowth = 0;
    let momValueGrowth = 0;
    let momBookingsGrowth = 0;

    if (targetMonthKey !== 'all') {
      const currentIdx = sortedMonthKeys.indexOf(activeKey);
      if (currentIdx > 0) {
        const prevKey = sortedMonthKeys[currentIdx - 1];
        const prevLeads = monthMap.get(prevKey) || [];
        const prevLeadsCount = prevLeads.length;
        const prevValue = prevLeads.reduce((s, l) => s + (l.budget || 0), 0);
        const prevBookings = prevLeads.filter((l) => l.stage === 'booking_token' || l.stage === 'design_contract').length;

        if (prevLeadsCount > 0) {
          momLeadsGrowth = Math.round(((totalLeads - prevLeadsCount) / prevLeadsCount) * 100);
        }
        if (prevValue > 0) {
          momValueGrowth = Math.round(((totalValue - prevValue) / prevValue) * 100);
        }
        if (prevBookings > 0) {
          momBookingsGrowth = Math.round(((bookingsCount - prevBookings) / prevBookings) * 100);
        }
      }
    }

    const sources: MonthlySourceStat[] = Array.from(sourceStatsMap.entries())
      .map(([source, s]) => ({
        source,
        leads: s.leads,
        sharePercent: totalLeads > 0 ? Math.round((s.leads / totalLeads) * 100) : 0,
        value: s.value,
        siteVisits: s.siteVisits,
        bookings: s.bookings,
        conversionRate: s.leads > 0 ? Math.round((s.bookings / s.leads) * 100) : 0,
      }))
      .sort((a, b) => b.leads - a.leads);

    const salespeople: MonthlySalespersonStat[] = Array.from(salespersonMap.entries())
      .map(([uId, s]) => {
        const user = userMap.get(uId);
        return {
          userId: uId,
          name: user ? user.name : 'Unassigned',
          role: user ? user.role : 'Staff',
          leadsAssigned: s.leads,
          siteVisits: s.siteVisits,
          bookings: s.bookings,
          conversionRate: s.leads > 0 ? Math.round((s.bookings / s.leads) * 100) : 0,
          totalPipelineValue: s.pipeline,
          wonValue: s.won,
          avgResponseMins: s.respCount > 0 ? Math.round(s.respSum / s.respCount) : 0,
        };
      })
      .sort((a, b) => b.leadsAssigned - a.leadsAssigned);

    const propertyTypes: MonthlyPropertyStat[] = Array.from(propertyTypeMap.entries())
      .map(([pType, pt]) => ({
        propertyType: pType,
        count: pt.count,
        percentage: totalLeads > 0 ? Math.round((pt.count / totalLeads) * 100) : 0,
        totalValue: pt.value,
      }))
      .sort((a, b) => b.count - a.count);

    const stageCounts = STAGES.filter((s) => s.phase !== 'special').map((s) => ({
      stageId: s.id,
      stageName: s.name,
      count: stageCountsMap.get(s.id) || 0,
    }));

    return {
      monthKey: activeKey,
      monthLabel: formatMonthKeyLabel(activeKey, true),
      monthFullLabel: targetMonthKey === 'all' ? 'All Time (Cumulative)' : formatMonthKeyLabel(activeKey, false),
      totalLeads,
      totalValue,
      avgBudget: totalLeads > 0 ? Math.round(totalValue / totalLeads) : 0,
      hotCount,
      warmCount,
      coldCount,
      siteVisitsCount,
      siteVisitRate: totalLeads > 0 ? Math.round((siteVisitsCount / totalLeads) * 100) : 0,
      bookingsCount,
      wonValue,
      lostCount,
      conversionRate: totalLeads > 0 ? Math.round((bookingsCount / totalLeads) * 100) : 0,
      avgResponseMinutes: responseCount > 0 ? Math.round(responseMinutesSum / responseCount) : 0,
      sources,
      salespeople,
      propertyTypes,
      stageCounts,
      momLeadsGrowth,
      momValueGrowth,
      momBookingsGrowth,
    };
  };

  return {
    availableMonths,
    allMonthsTrend,
    getMonthSummary,
  };
}
