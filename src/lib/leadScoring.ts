import { Lead } from '@/types';

export interface LeadScoreBreakdown {
  totalScore: number; // 0 to 100
  tier: 'A+ Ultra-VIP' | 'A High Intent' | 'B Qualified' | 'C Low Priority';
  badgeColor: string;
  factors: {
    label: string;
    score: number;
    maxScore: number;
    reason: string;
  }[];
}

/**
 * Intelligent Lead Scoring Engine for Luxury Interior Design Inquiries
 * Calculates intent, property scale, budget velocity, and project feasibility.
 */
export function calculateLeadScore(lead: Partial<Lead>): LeadScoreBreakdown {
  const factors: LeadScoreBreakdown['factors'] = [];

  // 1. Budget Factor (Max 35 points)
  let budgetScore = 5;
  const budget = lead.budget || 0;
  if (budget >= 5000000) {
    // 50L+ (High Luxury)
    budgetScore = 35;
  } else if (budget >= 2500000) {
    // 25L - 50L (Premium Home)
    budgetScore = 28;
  } else if (budget >= 1500000) {
    // 15L - 25L (Standard 2/3 BHK)
    budgetScore = 20;
  } else if (budget >= 700000) {
    budgetScore = 12;
  }
  factors.push({
    label: 'Capital Budget',
    score: budgetScore,
    maxScore: 35,
    reason: `₹${(budget / 100000).toFixed(1)}L planned investment`,
  });

  // 2. Property Type & Carpet Scale (Max 25 points)
  let propertyScore = 10;
  const prop = lead.propertyType || '';
  const area = lead.carpetArea || 0;

  if (prop.includes('Penthouse') || prop.includes('Villa') || prop.includes('Bespoke')) {
    propertyScore = 25;
  } else if (prop.includes('4 BHK') || prop.includes('4.5 BHK') || area >= 2000) {
    propertyScore = 22;
  } else if (prop.includes('3 BHK') || area >= 1300) {
    propertyScore = 18;
  } else if (prop.includes('2 BHK') || area >= 800) {
    propertyScore = 14;
  }
  factors.push({
    label: 'Property Scale',
    score: propertyScore,
    maxScore: 25,
    reason: `${prop || 'Residential'} (~${area || 1000} sq ft)`,
  });

  // 3. Stage & Velocity Factor (Max 25 points)
  let stageScore = 5;
  const stage = lead.stage || 'new_lead';
  switch (stage) {
    case 'booking_token':
    case 'design_contract':
      stageScore = 25;
      break;
    case 'negotiation':
    case 'quotation_sent':
      stageScore = 22;
      break;
    case 'design_concept':
    case 'site_visit_done':
      stageScore = 18;
      break;
    case 'site_visit_scheduled':
      stageScore = 15;
      break;
    case 'requirement_discussion':
    case 'contacted':
      stageScore = 10;
      break;
    case 'new_lead':
      stageScore = 6;
      break;
    case 'lost':
    case 'on_hold':
      stageScore = 2;
      break;
  }
  factors.push({
    label: 'Pipeline Momentum',
    score: stageScore,
    maxScore: 25,
    reason: `Stage: ${stage.replace(/_/g, ' ')}`,
  });

  // 4. Source & Channel Quality (Max 15 points)
  let sourceScore = 8;
  const source = lead.source || 'Other';
  if (source === 'Referral' || source === 'Architect Partner') {
    sourceScore = 15;
  } else if (source === 'Instagram' || source === 'Website' || source === 'Walk-in') {
    sourceScore = 12;
  } else if (source === 'Google') {
    sourceScore = 10;
  }
  factors.push({
    label: 'Acquisition Channel',
    score: sourceScore,
    maxScore: 15,
    reason: `Inbound via ${source}`,
  });

  const totalScore = factors.reduce((sum, f) => sum + f.score, 0);

  let tier: LeadScoreBreakdown['tier'] = 'C Low Priority';
  let badgeColor = '#7A746B'; // Slate

  if (totalScore >= 80) {
    tier = 'A+ Ultra-VIP';
    badgeColor = '#D4AF37'; // Gold
  } else if (totalScore >= 65) {
    tier = 'A High Intent';
    badgeColor = '#6B8F71'; // Sage
  } else if (totalScore >= 45) {
    tier = 'B Qualified';
    badgeColor = '#C9A227'; // Ochre
  }

  return {
    totalScore,
    tier,
    badgeColor,
    factors,
  };
}

/**
 * Auto-assignment routing strategies
 */
export type AssignmentStrategy = 'round_robin' | 'by_workload' | 'by_budget_tier';

export function selectAssignee(
  users: { id: string; name: string; role: string; status?: string }[],
  existingLeads: { assignedTo: string; stage: string }[],
  leadBudget: number,
  strategy: AssignmentStrategy = 'by_workload'
): string {
  // Filter active sales executives & designers
  const eligibleUsers = users.filter(
    (u) =>
      u.status !== 'inactive' &&
      (u.role === 'sales_executive' || u.role === 'designer' || u.role === 'manager')
  );

  if (eligibleUsers.length === 0) {
    return users[0]?.id || 'user-0';
  }

  if (strategy === 'by_budget_tier' && leadBudget >= 4000000) {
    // High-value mandates (>= 40L) assign to Studio Founder / Senior Manager
    const senior = users.find((u) => u.role === 'owner' || u.role === 'manager');
    if (senior) return senior.id;
  }

  if (strategy === 'by_workload') {
    // Count active pipeline items (excluding lost and completed)
    const workloadMap = new Map<string, number>();
    eligibleUsers.forEach((u) => workloadMap.set(u.id, 0));

    existingLeads.forEach((l) => {
      if (l.stage !== 'lost' && l.stage !== 'post_handover') {
        const current = workloadMap.get(l.assignedTo) || 0;
        workloadMap.set(l.assignedTo, current + 1);
      }
    });

    // Find the user with minimum active leads
    let minUser = eligibleUsers[0];
    let minCount = workloadMap.get(minUser.id) ?? 999;

    for (const u of eligibleUsers) {
      const count = workloadMap.get(u.id) ?? 0;
      if (count < minCount) {
        minCount = count;
        minUser = u;
      }
    }
    return minUser.id;
  }

  // Fallback: simple deterministic index pick
  const index = Math.floor(Math.random() * eligibleUsers.length);
  return eligibleUsers[index].id;
}

