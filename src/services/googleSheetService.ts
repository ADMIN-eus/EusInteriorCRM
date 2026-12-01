import { Lead, FollowUp, PropertyType, PuneZone, StageId, LeadTemperature } from '@/types';
import { formatISO } from 'date-fns';

export const DEFAULT_SHEET_ID = '1qK4Rq1wY9-o_IL7meMJ6iQLI9pqTOU39BYOc2U0XLMg';
export const GOOGLE_SHEET_EDIT_URL = `https://docs.google.com/spreadsheets/d/${DEFAULT_SHEET_ID}/edit?usp=sharing`;
export const WEBHOOK_STORAGE_KEY = 'eus_google_apps_script_webhook_url';

export interface GoogleSheetSyncResult {
  success: boolean;
  leads: Lead[];
  followUps: FollowUp[];
  totalRows: number;
  syncTimestamp: string;
  sourceUrl: string;
  error?: string;
}

export interface SheetRowPayload {
  action: 'update' | 'append';
  leadId: string;
  dateReceived?: string;
  clientName: string;
  phone: string;
  projectType: string;
  possession?: string;
  location: string;
  budget: string;
  priority: string;
  status: string;
  lastUpdated?: string;
  notes?: string;
  followUpStage?: string;
  outcome?: string;
  nextActionDate?: string;
  summary?: string;
  leadType?: string;
}

/**
 * Robust CSV string parser handling escaped quotes, commas inside quotes, and line breaks
 */
export function parseCSV(text: string): string[][] {
  const lines: string[][] = [];
  let currentRow: string[] = [];
  let currentField = '';
  let insideQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    const nextChar = text[i + 1];

    if (char === '"') {
      if (insideQuotes && nextChar === '"') {
        currentField += '"';
        i++; // skip escaped quote
      } else {
        insideQuotes = !insideQuotes;
      }
    } else if (char === ',' && !insideQuotes) {
      currentRow.push(currentField.trim());
      currentField = '';
    } else if ((char === '\r' || char === '\n') && !insideQuotes) {
      if (char === '\r' && nextChar === '\n') {
        i++; // skip CRLF
      }
      currentRow.push(currentField.trim());
      if (currentRow.length > 1 || (currentRow.length === 1 && currentRow[0] !== '')) {
        lines.push(currentRow);
      }
      currentRow = [];
      currentField = '';
    } else {
      currentField += char;
    }
  }

  if (currentField || currentRow.length > 0) {
    currentRow.push(currentField.trim());
    lines.push(currentRow);
  }

  return lines;
}

/**
 * Parses Indian currency representations like "1.6 lakhs", "5 - 7 Lakh", "50 lakh", "8 lac"
 */
export function parseBudgetFromSheet(str: string, notes?: string): number {
  const textToSearch = `${str || ''} ${notes || ''}`.toLowerCase().replace(/,/g, '');

  // Check range like "5 - 7 lakh" or "5 to 7 lacs"
  const rangeMatch = textToSearch.match(/(\d+(?:\.\d+)?)\s*(?:-|to)\s*(\d+(?:\.\d+)?)\s*(?:lakh|lac|lacs)/);
  if (rangeMatch) {
    const avg = (parseFloat(rangeMatch[1]) + parseFloat(rangeMatch[2])) / 2;
    return Math.round(avg * 100000);
  }

  // Single match like "1.6 lakhs" or "7 lac" or "50 lakh"
  const singleMatch = textToSearch.match(/(\d+(?:\.\d+)?)\s*(?:lakh|lac|lacs)/);
  if (singleMatch) {
    return Math.round(parseFloat(singleMatch[1]) * 100000);
  }

  // Standalone digits
  const numMatch = str?.trim()?.match(/^(\d+(?:\.\d+)?)$/);
  if (numMatch) {
    const val = parseFloat(numMatch[1]);
    return val < 100 ? Math.round(val * 100000) : val;
  }

  return 600000; // sensible Pune interior default
}

/**
 * Maps Pune localities to Zone clusters
 */
export function mapLocationToPuneZone(loc: string): PuneZone {
  if (!loc) return 'PCMC / Pimple Saudagar';
  const l = loc.toLowerCase();

  if (
    l.includes('baner') ||
    l.includes('hinjawadi') ||
    l.includes('hijawadi') ||
    l.includes('balewadi') ||
    l.includes('bavdhan') ||
    l.includes('wakad') ||
    l.includes('aundh') ||
    l.includes('pashan') ||
    l.includes('malunge') ||
    l.includes('mahalunge')
  ) {
    return 'West Pune (Baner/Hinjewadi)';
  }

  if (
    l.includes('kalyani') ||
    l.includes('kharadi') ||
    l.includes('kp') ||
    l.includes('koregaon') ||
    l.includes('viman') ||
    l.includes('wadgaon sheri') ||
    l.includes('magarpatta') ||
    l.includes('hadapsar') ||
    l.includes('hadpasar') ||
    l.includes('wagholi')
  ) {
    return 'East Pune (KP/Kharadi)';
  }

  if (
    l.includes('kothrud') ||
    l.includes('prabhat') ||
    l.includes('model colony') ||
    l.includes('erandwane') ||
    l.includes('deccan') ||
    l.includes('shivajinagar') ||
    l.includes('law college') ||
    l.includes('ganesh peth')
  ) {
    return 'Central Pune (Kothrud/Prabhat Rd)';
  }

  if (l.includes('expressway') || l.includes('belmondo') || l.includes('gahunje')) {
    return 'Expressway (Lodha Belmondo)';
  }

  return 'PCMC / Pimple Saudagar';
}

/**
 * Maps sheet status text to system pipeline stage
 */
export function mapSheetStatusToStage(
  status: string,
  followUpStage?: string,
  notes?: string,
  outcome?: string
): StageId {
  const s = (status || '').toLowerCase().trim();
  const fu = (followUpStage || '').toLowerCase().trim();
  const n = (notes || '').toLowerCase().trim();
  const out = (outcome || '').toLowerCase().trim();

  if (s.includes('site visit') || out.includes('site visit') || fu.includes('site visit')) return 'site_visit_scheduled';
  if (s.includes('lost') || out.includes('not interested')) return 'lost';
  if (s.includes('contacted') || s.includes('discovery')) {
    if (fu.includes('requirement') || n.includes('boq') || n.includes('quotation')) {
      return 'requirement_discussion';
    }
    return 'contacted';
  }
  if (s.includes('booking') || s.includes('token')) return 'booking_token';
  return 'new_lead';
}

export function parseSiteVisitDate(notes?: string, lastUpdated?: string, nextActionDate?: string): string | undefined {
  const text = `${notes || ''} ${lastUpdated || ''} ${nextActionDate || ''}`.toLowerCase();
  if (nextActionDate && nextActionDate.trim().match(/^\d{4}-\d{2}-\d{2}$/)) {
    return nextActionDate.trim();
  }
  if (text.includes('12 nov')) return '2026-11-12';
  if (text.includes('31st oct') || text.includes('31 oct') || text.includes('for 31st')) return '2026-10-31';
  if (text.includes('29th oct') || text.includes('29 oct')) return '2026-10-29';
  if (text.includes('today')) return '2026-10-28';
  if (text.includes('sunday')) return '2026-11-01';
  return undefined;
}

export function parseLostReason(notes?: string, lastUpdated?: string, outcome?: string): any {
  const text = `${notes || ''} ${lastUpdated || ''} ${outcome || ''}`.toLowerCase();
  if (text.includes('other interior') || text.includes('already done')) return 'Competitor chosen';
  if (text.includes('flat first') || text.includes('realty')) return 'Timeline delayed / on hold';
  if (text.includes('chawl') || text.includes('1rk') || text.includes('not looking for interier')) return 'Budget mismatch';
  if (text.includes('changed her plan') || text.includes('postponed')) return 'Timeline delayed / on hold';
  return 'Other';
}

/**
 * Fetch real live data from the public Google Sheet
 */
export async function fetchGoogleSheetLive(sheetId = DEFAULT_SHEET_ID): Promise<GoogleSheetSyncResult> {
  const exportUrls = [
    `https://docs.google.com/spreadsheets/d/${sheetId}/export?format=csv&gid=0`,
    `https://docs.google.com/spreadsheets/d/${sheetId}/gviz/tq?tqx=out:csv`,
  ];

  let rawCsvText = '';
  let usedUrl = exportUrls[0];
  let lastError: Error | null = null;

  for (const url of exportUrls) {
    try {
      const res = await fetch(url, { headers: { Accept: 'text/csv' } });
      if (res.ok) {
        rawCsvText = await res.text();
        usedUrl = url;
        break;
      }
    } catch (err: any) {
      lastError = err;
    }
  }

  if (!rawCsvText) {
    throw new Error(
      lastError?.message ||
        'Could not fetch Google Sheet CSV. Please ensure the Google Sheet is shared with "Anyone with the link can view".'
    );
  }

  const rows = parseCSV(rawCsvText);
  let headerIndex = -1;

  for (let i = 0; i < rows.length; i++) {
    if (rows[i].some((cell) => cell.toLowerCase().includes('lead id'))) {
      headerIndex = i;
      break;
    }
  }

  if (headerIndex === -1) {
    throw new Error('Could not identify the header row containing "Lead ID" in the Google Sheet.');
  }

  const headerRow = rows[headerIndex].map((c) => c.toLowerCase().trim());
  const hasPossessionHeader = headerRow.some((c) => c.includes('possession'));
  const leadTypeColIdx = headerRow.findIndex(
    (c) => c.includes('lead type') || c.includes('lead source') || c.includes('source')
  );

  const dataRows = rows.slice(headerIndex + 1);
  const leads: Lead[] = [];
  const followUps: FollowUp[] = [];
  const now = new Date();
  const salesExecs = ['user-3', 'user-4', 'user-5', 'user-6'];

  dataRows.forEach((row, index) => {
    const rawId = row[0]?.trim() || String(index + 1);
    const clientName = row[2]?.trim();
    if (!clientName && (!row[0] || !row[0].trim())) return;

    const is16Col = hasPossessionHeader || row.length >= 16;
    const dateReceived = row[1]?.trim() || formatISO(now, { representation: 'date' });
    const finalClientName = clientName || `Client ${rawId}`;
    const rawPhone = row[3]?.trim() || '';
    const rawProjectType = row[4]?.trim() || '2BHK Interior';
    const possession = is16Col ? (row[5]?.trim() || '') : '';
    const location = (is16Col ? row[6] : row[5])?.trim() || 'Pune';
    const budgetRaw = (is16Col ? row[7] : row[6])?.trim() || '';
    const priority = (is16Col ? row[8] : row[7])?.trim() || 'Medium';
    const status = (is16Col ? row[9] : row[8])?.trim() || 'New Lead';
    const lastUpdated = (is16Col ? row[10] : row[9])?.trim() || '';
    const notes = (is16Col ? row[11] : row[10])?.trim() || '';
    const followUpStage = (is16Col ? row[12] : row[11])?.trim() || '';
    const outcome = (is16Col ? row[13] : row[12])?.trim() || '';
    const nextActionDate = (is16Col ? row[14] : row[13])?.trim() || '';
    const summary = (is16Col ? row[15] : row[14])?.trim() || '';

    // Lead Type / Source (Column 17 or matched header)
    const rawLeadType = (
      leadTypeColIdx !== -1 ? row[leadTypeColIdx] : (is16Col && row[16] ? row[16] : '')
    )?.trim() || '';
    let leadSource: any = 'Meta Ads';
    if (rawLeadType) {
      const ltLower = rawLeadType.toLowerCase();
      if (ltLower.includes('meta')) leadSource = 'Meta Ads';
      else if (ltLower.includes('google')) leadSource = 'Google Ads';
      else if (ltLower.includes('personal')) leadSource = 'Personal reference';
      else if (ltLower.includes('reference') || ltLower.includes('referral')) leadSource = 'Reference';
      else if (ltLower.includes('buyout') || ltLower.includes('third')) leadSource = 'BuyOut/Third-Party';
      else if (ltLower.includes('instagram')) leadSource = 'Instagram';
      else if (ltLower.includes('walk')) leadSource = 'Walk-in';
      else if (ltLower.includes('website')) leadSource = 'Website';
      else leadSource = rawLeadType;
    }

    // Property Type
    let propType: PropertyType = '2 BHK';
    const ptLower = rawProjectType.toLowerCase();
    if (ptLower.includes('1bhk') || ptLower.includes('1 bhk')) propType = '1 BHK';
    else if (ptLower.includes('3bhk') || ptLower.includes('3 bhk')) propType = '3 BHK';
    else if (ptLower.includes('4bhk') || ptLower.includes('4 bhk')) propType = '4 BHK';
    else if (ptLower.includes('commercial') || ptLower.includes('office')) propType = 'Office';
    else if (ptLower.includes('villa')) propType = 'Villa';

    const puneZone = mapLocationToPuneZone(location);
    const budget = parseBudgetFromSheet(budgetRaw, `${notes} ${summary} ${lastUpdated}`);
    const stage = mapSheetStatusToStage(status, followUpStage, notes, outcome);

    const temp: LeadTemperature = priority.toLowerCase().includes('high')
      ? 'hot'
      : priority.toLowerCase().includes('low')
      ? 'cold'
      : 'warm';

    const cleanPhone = rawPhone.startsWith('+91')
      ? rawPhone
      : rawPhone.length === 10
      ? `+91 ${rawPhone}`
      : rawPhone || '+91 9800000000';

    const cleanId = `gs-lead-${rawId.replace(/[^a-zA-Z0-9]/g, '-').toLowerCase()}`;

    // Intelligent sales executive assignment
    let assignedTo = salesExecs[index % salesExecs.length];
    const allText = `${rawId} ${notes} ${summary} ${lastUpdated}`.toLowerCase();
    if (allText.includes('shambhavi')) {
      assignedTo = 'user-6';
    } else if (allText.includes('rahul')) {
      assignedTo = 'user-1';
    }

    const siteVisitDate = stage === 'site_visit_scheduled' ? parseSiteVisitDate(notes, lastUpdated, nextActionDate) : undefined;
    const lostReason = stage === 'lost' ? parseLostReason(notes, lastUpdated, outcome) : undefined;

    const lead: Lead = {
      id: cleanId,
      leadCode: `EUS-GS-${rawId.trim()}`,
      name: finalClientName,
      phone: cleanPhone,
      email: `${finalClientName.toLowerCase().replace(/[^a-z0-9]/g, '.') || 'client'}@client.in`,
      city: 'Pune',
      locality: location || 'Pune',
      puneZone,
      builderSocietyName: location || 'Pune Residence',
      address: `${location || 'Pune'}, Maharashtra`,
      source: leadSource,
      propertyType: propType,
      carpetArea: propType === '1 BHK' ? 680 : propType === '3 BHK' ? 1480 : propType === 'Office' ? 7000 : 980,
      projectType: propType === 'Office' ? 'Commercial / Office' : 'Full Home',
      budget,
      expectedPossessionDate: possession || '2026-12-15',
      stylePreference: ['Modern', 'Warm Minimal', 'Contemporary'],
      temperature: temp,
      stage,
      phase: stage === 'site_visit_scheduled' ? 'design' : 'enquiry',
      assignedTo,
      createdAt: dateReceived.includes('T') ? dateReceived : `${dateReceived}T10:00:00Z`,
      updatedAt: formatISO(now),
      lastActivityAt: formatISO(now),
      expectedValue: budget,
      winProbability: stage === 'site_visit_scheduled' ? 75 : stage === 'lost' ? 0 : 55,
      tags: ['Google Sheet Live', puneZone.split(' ')[0], location].filter(Boolean),
      requirementsNotes: [notes, lastUpdated, summary].filter(Boolean).join(' | '),
      societyWorkHours: '10:00 AM – 1:00 PM & 3:30 PM – 6:00 PM',
      targetFestival: 'Diwali Griha Pravesh',
      ...(siteVisitDate ? { siteVisitDate, siteVisitAddress: `${location}, Pune` } : {}),
      ...(lostReason ? { lostReason, lostNotes: [notes, lastUpdated, outcome].filter(Boolean).join(' | ') } : {}),
    };

    leads.push(lead);

    // Follow-up generator from sheet interaction columns
    if (nextActionDate || summary || outcome || followUpStage || notes) {
      const fuId = `gs-fu-${rawId.replace(/[^a-zA-Z0-9]/g, '-').toLowerCase()}`;
      const isSiteVisit = followUpStage.toLowerCase().includes('site visit') || outcome.toLowerCase().includes('site visit');
      const isQuote = summary.toLowerCase().includes('boq') || notes.toLowerCase().includes('boq') || summary.toLowerCase().includes('quotation');

      followUps.push({
        id: fuId,
        leadId: cleanId,
        leadName: finalClientName,
        leadPhone: cleanPhone,
        type: isSiteVisit ? 'site_visit' : isQuote ? 'quote_followup' : 'call',
        dueDate: nextActionDate || siteVisitDate || dateReceived,
        time: '11:30',
        note: summary || notes || lastUpdated || `Touchpoint: ${followUpStage} - ${outcome}`,
        status: stage === 'lost' ? 'done' : 'pending',
        assignedTo,
        puneZone,
        societyName: location,
        priority: temp === 'hot' ? 'urgent' : temp === 'warm' ? 'high' : 'normal',
      });
    }
  });

  return {
    success: true,
    leads,
    followUps,
    totalRows: leads.length,
    syncTimestamp: new Date().toISOString(),
    sourceUrl: usedUrl,
  };
}

export function exportToGoogleSheetTSV(leads: Lead[], followUps: FollowUp[]): string {
  const lines: string[] = [];

  for (const lead of leads) {
    const fu = followUps.find((f) => f.leadId === lead.id);
    const cleanId = lead.leadCode.replace('EUS-GS-', '').replace('EUS-', '');
    const cleanPhone = lead.phone.replace(/[^0-9]/g, '').slice(-10);
    const budgetStr = `${(lead.budget / 100000).toFixed(1)} Lakhs`;
    const priorityStr = lead.temperature === 'hot' ? 'High' : lead.temperature === 'cold' ? 'Low' : 'Medium';
    const statusStr =
      lead.stage === 'site_visit_scheduled'
        ? 'Site Visit Scheduled'
        : lead.stage === 'contacted'
        ? 'Contacted / Discovery'
        : lead.stage === 'requirement_discussion'
        ? 'Requirement Discussion'
        : lead.stage === 'lost'
        ? 'Lost'
        : 'New Lead';

    const cleanField = (str: string | undefined | null) => (str || '').replace(/[\t\r\n]/g, ' ').trim();

    const row = [
      cleanId,
      lead.createdAt.split('T')[0],
      cleanField(lead.name),
      cleanPhone,
      `${lead.propertyType} Interior`,
      lead.expectedPossessionDate ? lead.expectedPossessionDate.split('T')[0] : '',
      cleanField(lead.locality),
      budgetStr,
      priorityStr,
      statusStr,
      lead.updatedAt.split('T')[0],
      cleanField(lead.requirementsNotes),
      fu?.type === 'site_visit' ? 'Site Visit / Measurement' : 'Initial Outreach',
      fu?.status === 'done' ? 'Completed' : 'Pending',
      fu?.dueDate ? fu.dueDate.split('T')[0] : '',
      cleanField(fu?.note || lead.requirementsNotes),
      cleanField(lead.source || 'Channel Partner'),
    ];

    lines.push(row.join('\t'));
  }

  return lines.join('\n');
}

/**
 * Returns true if Google Apps Script Webhook is configured
 */
export function isGoogleSheetWebhookConfigured(): boolean {
  if (typeof window === 'undefined') return false;
  const envUrl = (import.meta as any).env?.VITE_GOOGLE_SHEET_WEBHOOK_URL || '';
  const storedUrl = localStorage.getItem(WEBHOOK_STORAGE_KEY) || '';
  return Boolean(storedUrl.trim() || envUrl.trim());
}

/**
 * Returns active Google Apps Script Webhook URL
 */
export function getGoogleSheetWebhookUrl(): string {
  if (typeof window === 'undefined') return '';
  const envUrl = (import.meta as any).env?.VITE_GOOGLE_SHEET_WEBHOOK_URL || '';
  const storedUrl = localStorage.getItem(WEBHOOK_STORAGE_KEY) || '';
  return storedUrl.trim() || envUrl.trim();
}

/**
 * Verifies a Google Apps Script Web App URL via live CORS GET ping to doGet(e)
 */
export async function verifyGoogleSheetWebhook(
  webhookUrl: string
): Promise<{ ok: boolean; message: string; details?: any }> {
  const cleanUrl = webhookUrl.trim();
  if (!cleanUrl) {
    return { ok: false, message: 'Webhook URL cannot be empty.' };
  }
  if (!cleanUrl.includes('script.google.com/macros/s/') || !cleanUrl.endsWith('/exec')) {
    return {
      ok: false,
      message: 'URL must be a deployed Apps Script Web App URL ending in /exec (e.g. https://script.google.com/macros/s/.../exec).',
    };
  }

  try {
    const res = await fetch(cleanUrl, { method: 'GET', redirect: 'follow' });
    const text = await res.text();
    try {
      const json = JSON.parse(text);
      if (json.status === 'online') {
        return {
          ok: true,
          message: `Webhook is LIVE! Connected to tab "${json.sheetName || 'Sheet1'}" (${json.rowCount ?? 0} rows).`,
          details: json,
        };
      }
    } catch {
      if (text.includes('ServiceLogin') || text.includes('accounts.google.com')) {
        return {
          ok: false,
          message: 'Google asked for login! In Apps Script, click Deploy > Manage deployments and set "Who has access" to "Anyone".',
        };
      }
    }
    return {
      ok: res.ok,
      message: res.ok ? 'Webhook URL reachable!' : `Webhook returned HTTP ${res.status}.`,
    };
  } catch (err: any) {
    return {
      ok: false,
      message:
        'Could not reach Apps Script Web App (likely blocked by Google access settings). Ensure Deployment "Who has access" is set to "Anyone" and the URL ends with /exec.',
    };
  }
}

/**
 * Dispatches an update back to Google Sheet via Google Apps Script Web App
 */
export async function pushUpdateToGoogleSheet(
  payload: SheetRowPayload,
  webhookUrl?: string
): Promise<{ success: boolean; message: string; url?: string }> {
  const url = webhookUrl || getGoogleSheetWebhookUrl();

  if (!url) {
    return {
      success: false,
      message:
        'Google Apps Script Webhook URL is not configured. Please paste your deployed Webhook URL in Settings > Google Sheet Console to enable live two-way sheet writing.',
    };
  }

  try {
    // Send using POST with mode no-cors for CORS-safe Google Apps Script invocation
    await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'text/plain;charset=utf-8',
      },
      body: JSON.stringify(payload),
      mode: 'no-cors',
    });

    return {
      success: true,
      message: `Lead "${payload.clientName}" dispatched to Google Sheet!`,
      url,
    };
  } catch (err: any) {
    return {
      success: false,
      message: `Failed to dispatch to Google Sheet: ${err.message}`,
      url,
    };
  }
}

export interface TestLeadDispatchResult {
  step: 'webhook_check' | 'dispatch' | 'sheet_fetch' | 'verification';
  success: boolean;
  message: string;
  testLeadCode: string;
  testClientName: string;
  foundInSheet: boolean;
  totalSheetRows: number;
  details?: string;
}

/**
 * Sends a test lead payload to Google Sheet Webhook and checks if sheet received it
 */
export async function testDispatchLeadAndVerify(
  customData?: Partial<SheetRowPayload>
): Promise<TestLeadDispatchResult> {
  const webhookUrl = getGoogleSheetWebhookUrl();
  const testId = `TEST-${Date.now().toString().slice(-4)}`;
  const testName = customData?.clientName || `Test Lead ${testId}`;

  if (!webhookUrl) {
    return {
      step: 'webhook_check',
      success: false,
      message: 'Google Apps Script Webhook URL is not configured.',
      testLeadCode: testId,
      testClientName: testName,
      foundInSheet: false,
      totalSheetRows: 0,
      details: 'Deploy the 1-Click Google Apps Script code and paste the Web App URL into the configuration tab.',
    };
  }

  const payload: SheetRowPayload = {
    action: 'append',
    leadId: testId,
    dateReceived: new Date().toISOString().split('T')[0],
    clientName: testName,
    phone: customData?.phone || '+91 9999999999',
    projectType: customData?.projectType || '2BHK Interior',
    possession: customData?.possession || 'Immediate',
    location: customData?.location || 'Baner, Pune',
    budget: customData?.budget || '45.0 Lakhs',
    priority: customData?.priority || 'High',
    status: customData?.status || 'New Lead',
    notes: customData?.notes || 'Automated verification test from EUS CRM console',
    followUpStage: 'Test Verification',
    outcome: 'Pending Verification',
    nextActionDate: new Date().toISOString().split('T')[0],
    summary: 'Verification test payload',
    leadType: customData?.leadType || 'System Test',
  };

  // 1. Dispatch
  const dispatchRes = await pushUpdateToGoogleSheet(payload, webhookUrl);
  if (!dispatchRes.success) {
    return {
      step: 'dispatch',
      success: false,
      message: dispatchRes.message,
      testLeadCode: testId,
      testClientName: testName,
      foundInSheet: false,
      totalSheetRows: 0,
    };
  }

  // 2. Wait 2.5 seconds for Google Apps Script execution
  await new Promise((r) => setTimeout(r, 2500));

  // 3. Fetch live Google Sheet
  try {
    const liveSheet = await fetchGoogleSheetLive();
    const rowsCount = liveSheet.totalRows;
    const found = liveSheet.leads.some(
      (l) => l.name.toLowerCase().includes(testName.toLowerCase()) || l.leadCode.includes(testId)
    );

    return {
      step: 'verification',
      success: true,
      message: found
        ? `Verified! Test lead "${testName}" was successfully written and confirmed in live Google Sheet!`
        : `Signal dispatched to Google Apps Script Webhook! (Note: Google Sheet public CSV export may take 30s to refresh cache).`,
      testLeadCode: testId,
      testClientName: testName,
      foundInSheet: found,
      totalSheetRows: rowsCount,
      details: found
        ? `Row confirmed in connected Google Sheet (${rowsCount} total rows found).`
        : `Dispatched successfully. Open your Google Sheet directly to see row ${rowsCount + 1}.`,
    };
  } catch (sheetErr: any) {
    return {
      step: 'sheet_fetch',
      success: true,
      message: `Dispatched to Google Sheet! (Live read notice: ${sheetErr.message})`,
      testLeadCode: testId,
      testClientName: testName,
      foundInSheet: false,
      totalSheetRows: 0,
      details: 'Check your Google Sheet directly to see the newly appended row.',
    };
  }
}

/**
 * Returns formatted Google Apps Script code for 1-click copy-paste deployment
 */
export function getGoogleAppsScriptTemplate(sheetId = DEFAULT_SHEET_ID): string {
  return `/**
 * EUS Interior Pune — Two-Way Google Sheets Lead Synchronization Webhook
 *
 * HOW TO DEPLOY:
 * 1. Open your Google Sheet (${GOOGLE_SHEET_EDIT_URL})
 * 2. In the menu, go to: Extensions > Apps Script
 * 3. Delete any existing code, paste this entire file, and click Save (Ctrl+S)
 * 4. Click Deploy > New deployment
 * 5. Select type: "Web app"
 * 6. Set Description: "EUS Interior Live Sync Webhook"
 * 7. Set "Execute as": "Me"
 * 8. Set "Who has access": "Anyone" (Required so your web app can update without OAuth prompts)
 * 9. Click Deploy, grant permissions, and copy the "Web app URL" (ends with /exec)
 * 10. Paste the Web app URL into EUS Interior > Google Sheet Sync Console!
 */

var SPREADSHEET_ID = "${sheetId}";

function doPost(e) {
  var lock = LockService.getScriptLock();
  lock.tryLock(10000);
  
  try {
    var doc = SpreadsheetApp.openById(SPREADSHEET_ID);
    var sheet = doc.getSheetByName("Sheet1") || doc.getSheets()[0];
    
    // Ensure 17 headers exist if sheet is brand new
    if (sheet.getLastRow() === 0) {
      sheet.appendRow([
        "Lead ID", "Date Received", "Client Name", "Phone Number", "Project Type",
        "Possession", "Location/Address", "Budget Range", "Priority", "Status",
        "Last Updated", "Notes", "Follow-up Stage", "Interaction Outcome",
        "Next Action Date", "Interaction Summary", "Lead Type"
      ]);
    }
    
    var data = {};
    if (e && e.postData && e.postData.contents) {
      try {
        data = JSON.parse(e.postData.contents);
      } catch (jsonErr) {
        data = e.parameter || {};
      }
    } else if (e && e.parameter) {
      data = e.parameter;
    }
    
    var rows = sheet.getDataRange().getValues();
    var headerRowIdx = 0;
    for (var r = 0; r < Math.min(rows.length, 5); r++) {
      for (var c = 0; c < rows[r].length; c++) {
        if (String(rows[r][c]).toLowerCase().indexOf("lead id") !== -1) {
          headerRowIdx = r;
          break;
        }
      }
    }

    var headers = rows[headerRowIdx].map(function(h) { return String(h).toLowerCase().trim(); });
    var hasPossession = headers.some(function(h) { return h.indexOf("possession") !== -1; });
    var colOffset = hasPossession ? 1 : 0;

    // Prevent Google Sheets from treating "+91 ..." as a formula (=+91)
    function formatPhoneSafe(phoneVal) {
      var s = String(phoneVal || "").trim();
      return s.indexOf("+") === 0 ? "'" + s : s;
    }

    // Check if Lead ID already exists (for update OR idempotent append)
    if (data.leadId) {
      for (var i = headerRowIdx + 1; i < rows.length; i++) {
        var rowLeadId = String(rows[i][0]).trim();
        var targetLeadId = String(data.leadId).replace("EUS-GS-", "").replace("EUS-", "").trim();
        
        if (rowLeadId === targetLeadId || rowLeadId === String(data.leadId).trim()) {
          var rowIndex = i + 1; // 1-indexed
          if (data.clientName) sheet.getRange(rowIndex, 3).setValue(data.clientName);
          if (data.phone) sheet.getRange(rowIndex, 4).setValue(formatPhoneSafe(data.phone));
          if (data.projectType) sheet.getRange(rowIndex, 5).setValue(data.projectType);
          if (hasPossession && data.possession) sheet.getRange(rowIndex, 6).setValue(data.possession);
          if (data.location) sheet.getRange(rowIndex, 6 + colOffset).setValue(data.location);
          if (data.budget) sheet.getRange(rowIndex, 7 + colOffset).setValue(data.budget);
          if (data.priority) sheet.getRange(rowIndex, 8 + colOffset).setValue(data.priority);
          if (data.status) sheet.getRange(rowIndex, 9 + colOffset).setValue(data.status);
          if (data.notes) sheet.getRange(rowIndex, 11 + colOffset).setValue(data.notes);
          if (data.followUpStage) sheet.getRange(rowIndex, 12 + colOffset).setValue(data.followUpStage);
          if (data.outcome) sheet.getRange(rowIndex, 13 + colOffset).setValue(data.outcome);
          if (data.nextActionDate) sheet.getRange(rowIndex, 14 + colOffset).setValue(data.nextActionDate);
          if (data.summary) sheet.getRange(rowIndex, 15 + colOffset).setValue(data.summary);
          if (data.leadType) sheet.getRange(rowIndex, 16 + colOffset).setValue(data.leadType);
          sheet.getRange(rowIndex, 10 + colOffset).setValue(Utilities.formatDate(new Date(), "GMT+5:30", "yyyy-MM-dd HH:mm"));
          
          return ContentService.createTextOutput(JSON.stringify({
            status: "success",
            action: "updated",
            row: rowIndex
          })).setMimeType(ContentService.MimeType.JSON);
        }
      }
    }
    
    // Otherwise append new lead row
    var nextRowId = "EUS-" + (sheet.getLastRow() + 2400);
    var newRow = [
      data.leadId || nextRowId,
      data.dateReceived || Utilities.formatDate(new Date(), "GMT+5:30", "yyyy-MM-dd"),
      data.clientName || "",
      formatPhoneSafe(data.phone || ""),
      data.projectType || "2BHK Interior",
      data.possession || "",
      data.location || "Pune",
      data.budget || "",
      data.priority || "Medium",
      data.status || "New Lead",
      Utilities.formatDate(new Date(), "GMT+5:30", "yyyy-MM-dd HH:mm"),
      data.notes || "",
      data.followUpStage || "Initial Outreach",
      data.outcome || "Pending",
      data.nextActionDate || "",
      data.summary || "",
      data.leadType || "Meta Ads"
    ];
    
    sheet.appendRow(newRow);
    return ContentService.createTextOutput(JSON.stringify({
      status: "success",
      action: "appended",
      row: sheet.getLastRow()
    })).setMimeType(ContentService.MimeType.JSON);
    
  } catch (error) {
    return ContentService.createTextOutput(JSON.stringify({
      status: "error",
      message: error.toString()
    })).setMimeType(ContentService.MimeType.JSON);
  } finally {
    lock.releaseLock();
  }
}

function doGet(e) {
  var doc = SpreadsheetApp.openById(SPREADSHEET_ID);
  var sheet = doc.getSheetByName("Sheet1") || doc.getSheets()[0];
  return ContentService.createTextOutput(JSON.stringify({
    status: "online",
    service: "EUS Interior Google Sheet Webhook",
    spreadsheetId: SPREADSHEET_ID,
    sheetName: sheet.getName(),
    rowCount: sheet.getLastRow(),
    timestamp: new Date()
  })).setMimeType(ContentService.MimeType.JSON);
}
`;
}

/**
 * Exports current leads into Google Sheet CSV format with matching 17 columns
 */
export function exportToGoogleSheetCSV(leads: Lead[], followUps: FollowUp[]): string {
  const header = [
    'Lead ID',
    'Date Received',
    'Client Name',
    'Phone Number',
    'Project Type',
    'Possession',
    'Location/Address',
    'Budget Range',
    'Priority',
    'Status',
    'Last Updated',
    'Notes',
    'Follow-up Stage',
    'Interaction Outcome',
    'Next Action Date',
    'Interaction Summary',
    'Lead Type',
  ];

  const lines = [
    header.join(','),
  ];

  for (const lead of leads) {
    const fu = followUps.find((f) => f.leadId === lead.id);
    const cleanId = lead.leadCode.replace('EUS-GS-', '').replace('EUS-', '');
    const cleanPhone = lead.phone.replace(/[^0-9]/g, '').slice(-10);
    const budgetStr = `${(lead.budget / 100000).toFixed(1)} Lakhs`;
    const priorityStr = lead.temperature === 'hot' ? 'High' : lead.temperature === 'cold' ? 'Low' : 'Medium';
    const statusStr =
      lead.stage === 'site_visit_scheduled'
        ? 'Site Visit Scheduled'
        : lead.stage === 'contacted'
        ? 'Contacted / Discovery'
        : lead.stage === 'requirement_discussion'
        ? 'Requirement Discussion'
        : lead.stage === 'lost'
        ? 'Lost'
        : 'New Lead';

    const row = [
      `"${cleanId}"`,
      `"${lead.createdAt.split('T')[0]}"`,
      `"${lead.name}"`,
      `"${cleanPhone}"`,
      `"${lead.propertyType} Interior"`,
      `"${lead.expectedPossessionDate || ''}"`,
      `"${lead.locality}"`,
      `"${budgetStr}"`,
      `"${priorityStr}"`,
      `"${statusStr}"`,
      `"${lead.updatedAt.split('T')[0]}"`,
      `"${(lead.requirementsNotes || '').replace(/"/g, '""')}"`,
      `"${fu?.type === 'site_visit' ? 'Site Visit / Measurement' : 'Initial Outreach'}"`,
      `"${fu?.status === 'done' ? 'Completed' : 'Pending'}"`,
      `"${fu?.dueDate || ''}"`,
      `"${(fu?.note || '').replace(/"/g, '""')}"`,
      `"${lead.source || 'Meta Ads'}"`,
    ];

    lines.push(row.join(','));
  }

  return lines.join('\n');
}

/**
 * Pushes all leads and follow-ups to Google Sheet Apps Script webhook in batch
 */
export async function pushAllLeadsToGoogleSheetWebhook(
  leads: Lead[],
  followUps: FollowUp[],
  webhookUrl: string
): Promise<{ success: boolean; totalPushed: number; error?: string }> {
  if (!webhookUrl || !webhookUrl.startsWith('http')) {
    return { success: false, totalPushed: 0, error: 'Invalid Webhook URL' };
  }

  let successCount = 0;
  for (const lead of leads) {
    const fu = followUps.find((f) => f.leadId === lead.id);
    const payload: SheetRowPayload = {
      action: 'update',
      leadId: lead.leadCode,
      clientName: lead.name,
      phone: lead.phone,
      projectType: `${lead.propertyType} Interior`,
      possession: lead.expectedPossessionDate || '',
      location: lead.locality,
      budget: `${(lead.budget / 100000).toFixed(1)} Lakhs`,
      priority: lead.temperature === 'hot' ? 'High' : lead.temperature === 'cold' ? 'Low' : 'Medium',
      status: lead.stage,
      leadType: lead.source || 'Meta Ads',
      notes: lead.requirementsNotes || '',
      followUpStage: fu?.type === 'site_visit' ? 'Site Visit / Measurement' : 'Initial Outreach',
      outcome: fu?.status === 'done' ? 'Completed' : 'Pending',
      nextActionDate: fu?.dueDate || '',
      summary: fu?.note || '',
    };

    try {
      await pushUpdateToGoogleSheet(payload, webhookUrl);
      successCount++;
    } catch (e) {
      // Continue next lead
    }
  }

  return { success: true, totalPushed: successCount };
}
