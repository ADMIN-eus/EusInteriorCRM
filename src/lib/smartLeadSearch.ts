import { Lead, User } from '@/types';
import { STAGES } from '@/lib/pipeline';
import { canSeeFullPhone, PhonePermissionContext } from '@/lib/phoneMasking';

export interface SmartSearchMatch {
  matched: boolean;
  score: number;
  matchedFields: string[];
}

const STAGE_LABEL_BY_ID = new Map(STAGES.map((s) => [s.id, s.name.toLowerCase()]));

/**
 * Bounded Damerau/Levenshtein-style edit distance with fast bailout for fuzzy matching.
 */
function isWithinEditDistanceOne(a: string, b: string): boolean {
  if (a === b) return true;
  const lenDiff = Math.abs(a.length - b.length);
  if (lenDiff > 1) return false;
  if (a.length < 4 || b.length < 4) return false;

  let i = 0;
  let j = 0;
  let edits = 0;

  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) {
      i++;
      j++;
      continue;
    }
    edits++;
    if (edits > 1) return false;

    if (a.length > b.length) {
      i++;
    } else if (b.length > a.length) {
      j++;
    } else {
      // Check adjacent transposition (e.g., banre <-> baner)
      if (i + 1 < a.length && j + 1 < b.length && a[i] === b[j + 1] && a[i + 1] === b[j]) {
        i += 2;
        j += 2;
      } else {
        i++;
        j++;
      }
    }
  }

  if (i < a.length || j < b.length) edits++;
  return edits <= 1;
}

/**
 * Parses natural-language budget tokens like "50l", ">40l", ">=1.5cr", "<25l", "20l-50l".
 */
function parseBudgetConstraint(token: string): { min?: number; max?: number } | null {
  const rangeMatch = token.match(/^(\d+(?:\.\d+)?)(k|l|lac|lakh|lakhs|cr|crore)?-(\d+(?:\.\d+)?)(k|l|lac|lakh|lakhs|cr|crore)?$/i);
  const toRupees = (numStr: string, unit?: string): number => {
    const n = parseFloat(numStr);
    const u = (unit || '').toLowerCase();
    if (u === 'k') return n * 1000;
    if (u.startsWith('cr')) return n * 10000000;
    if (u === 'l' || u.startsWith('lac') || u.startsWith('lakh')) return n * 100000;
    return n;
  };

  if (rangeMatch) {
    const min = toRupees(rangeMatch[1], rangeMatch[2] || rangeMatch[4]);
    const max = toRupees(rangeMatch[3], rangeMatch[4] || rangeMatch[2]);
    return { min, max };
  }

  const opMatch = token.match(/^(>=|<=|>|<)?(\d+(?:\.\d+)?)(k|l|lac|lakh|lakhs|cr|crore)(\+)?$/i);
  if (!opMatch) return null;

  const op = opMatch[1];
  const val = toRupees(opMatch[2], opMatch[3]);
  const plus = opMatch[4];

  if (op === '>' || op === '>=' || plus === '+') return { min: val };
  if (op === '<' || op === '<=') return { max: val };
  // Approximate +/- 20% window when searching exact amount like "45l"
  return { min: val * 0.8, max: val * 1.2 };
}

/**
 * Evaluates a single lead against a multi-token, fuzzy, phone-aware, and budget-aware smart query.
 */
export function evaluateSmartLeadSearch(
  lead: Lead,
  rawQuery: string,
  userMap?: Map<string, User>,
  viewerContext?: { viewer?: User | null; perms?: PhonePermissionContext }
): SmartSearchMatch {
  const trimmed = (rawQuery || '').trim();
  if (!trimmed) {
    return { matched: true, score: 0, matchedFields: [] };
  }

  const normalized = trimmed.toLowerCase();
  const tokens = normalized.split(/\s+/).filter(Boolean);
  if (tokens.length === 0) {
    return { matched: true, score: 0, matchedFields: [] };
  }

  const nameLower = (lead.name || '').toLowerCase();
  const codeLower = (lead.leadCode || '').toLowerCase();
  const phoneDigits = (lead.phone || '').replace(/[^0-9]/g, '');
  const phoneTen = phoneDigits.length > 10 && phoneDigits.startsWith('91')
    ? phoneDigits.slice(2)
    : phoneDigits;
  const waDigits = (lead.whatsappNumber || '').replace(/[^0-9]/g, '');
  const localityLower = (lead.locality || '').toLowerCase();
  const cityLower = (lead.city || '').toLowerCase();
  const zoneLower = (lead.puneZone || '').toLowerCase();
  const societyLower = (lead.builderSocietyName || '').toLowerCase();
  const emailLower = (lead.email || '').toLowerCase();
  const sourceLower = (lead.source || '').toLowerCase();
  const propertyLower = (lead.propertyType || '').toLowerCase();
  const projectLower = (lead.projectType || '').toLowerCase();
  const tempLower = (lead.temperature || '').toLowerCase();
  const stageIdLower = (lead.stage || '').toLowerCase();
  const stageLabelLower = STAGE_LABEL_BY_ID.get(lead.stage) || '';
  const notesLower = `${lead.requirementsNotes || ''} ${lead.latestRemarkSummary || ''} ${lead.decisionMaker || ''}`.toLowerCase();
  const tagsLower = (lead.tags || []).map((t) => t.toLowerCase());
  const assigneeNameLower = (userMap?.get(lead.assignedTo)?.name || '').toLowerCase();

  // Compact property token matching (e.g. "3bhk" matches "3 bhk")
  const propertyCompact = propertyLower.replace(/\s+/g, '');

  const searchableWords = [
    ...nameLower.split(/\s+/),
    ...localityLower.split(/[\s,/]+/),
    ...societyLower.split(/[\s,/]+/),
    ...sourceLower.split(/[\s,/]+/),
    ...assigneeNameLower.split(/\s+/),
  ].filter((w) => w.length >= 4);

  let totalScore = 0;
  const matchedFields = new Set<string>();

  for (const token of tokens) {
    let tokenMatched = false;
    const tokenDigits = token.replace(/[^0-9]/g, '');
    const tokenCompact = token.replace(/\s+/g, '');

    // 1. Exact/partial phone match (only if viewer is authorized to see full phone number!)
    const phoneVisible = viewerContext?.viewer
      ? canSeeFullPhone(lead, viewerContext.viewer, viewerContext.perms)
      : true;
    if (
      phoneVisible &&
      tokenDigits.length >= 3 &&
      (phoneDigits.includes(tokenDigits) || phoneTen.includes(tokenDigits) || waDigits.includes(tokenDigits))
    ) {
      tokenMatched = true;
      matchedFields.add('Phone');
      totalScore += phoneTen === tokenDigits ? 120 : 85;
    }

    // 2. Lead code match (e.g. "EUS-2406" or "2406")
    if (codeLower.includes(token)) {
      tokenMatched = true;
      matchedFields.add('Code');
      totalScore += codeLower === token ? 110 : 80;
    }

    // 3. Budget constraint match (e.g. "50l", ">40l", "1.5cr", "20l-50l")
    const budgetRange = parseBudgetConstraint(token);
    if (budgetRange) {
      const budget = Number(lead.budget || 0);
      const inMin = budgetRange.min === undefined || budget >= budgetRange.min;
      const inMax = budgetRange.max === undefined || budget <= budgetRange.max;
      if (inMin && inMax) {
        tokenMatched = true;
        matchedFields.add('Budget');
        totalScore += 65;
      }
    }

    // 4. Client Name
    if (nameLower.includes(token)) {
      tokenMatched = true;
      matchedFields.add('Name');
      totalScore += nameLower.startsWith(token) ? 95 : 70;
    }

    // 5. Location / Society / Zone / City
    if (
      localityLower.includes(token) ||
      cityLower.includes(token) ||
      zoneLower.includes(token) ||
      societyLower.includes(token)
    ) {
      tokenMatched = true;
      matchedFields.add('Location');
      totalScore += 55;
    }

    // 6. Property / Project / Source / Stage / Temperature / Tags / Consultant / Notes
    if (
      propertyLower.includes(token) ||
      propertyCompact.includes(tokenCompact) ||
      projectLower.includes(token) ||
      sourceLower.includes(token)
    ) {
      tokenMatched = true;
      matchedFields.add('Property/Type');
      totalScore += 45;
    }

    if (tempLower === token || stageIdLower.includes(token) || stageLabelLower.includes(token)) {
      tokenMatched = true;
      matchedFields.add('Stage/Intent');
      totalScore += 45;
    }

    if (
      emailLower.includes(token) ||
      assigneeNameLower.includes(token) ||
      tagsLower.some((t) => t.includes(token)) ||
      notesLower.includes(token)
    ) {
      tokenMatched = true;
      matchedFields.add('Details');
      totalScore += 30;
    }

    // 7. Typo tolerance fallback (edit distance <= 1 on key words of length >= 4)
    if (!tokenMatched && token.length >= 4 && !/^\d+$/.test(token)) {
      if (searchableWords.some((w) => isWithinEditDistanceOne(token, w))) {
        tokenMatched = true;
        matchedFields.add('Fuzzy Match');
        totalScore += 20;
      }
    }

    if (!tokenMatched) {
      return { matched: false, score: 0, matchedFields: [] };
    }
  }

  return {
    matched: true,
    score: totalScore,
    matchedFields: Array.from(matchedFields),
  };
}

/**
 * Searches and ranks leads by relevance score for instant smart results.
 */
export function smartSearchLeads(
  leads: Lead[],
  rawQuery: string,
  users: User[] = [],
  viewerContext?: { viewer?: User | null; perms?: PhonePermissionContext }
): Array<{ lead: Lead; score: number; matchedFields: string[] }> {
  const userMap = new Map(users.map((u) => [u.id, u]));
  const results: Array<{ lead: Lead; score: number; matchedFields: string[] }> = [];

  for (const lead of leads) {
    const res = evaluateSmartLeadSearch(lead, rawQuery, userMap, viewerContext);
    if (res.matched) {
      results.push({ lead, score: res.score, matchedFields: res.matchedFields });
    }
  }

  if ((rawQuery || '').trim()) {
    results.sort((a, b) => b.score - a.score);
  }

  return results;
}
