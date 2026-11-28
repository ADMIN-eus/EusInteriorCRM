import * as XLSX from 'xlsx';
import { Lead, FollowUp, PropertyType, StageId, LeadTemperature } from '@/types';
import { getStageConfig } from '@/lib/pipeline';
import { format } from 'date-fns';
import { parseCSV, mapLocationToPuneZone, parseBudgetFromSheet, mapSheetStatusToStage } from './googleSheetService';

export const EXCEL_LEAD_HEADERS = [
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
] as const;

export interface ParsedExcelLeadRow {
  leadId?: string;
  dateReceived?: string;
  clientName: string;
  phoneNumber: string;
  projectType: string;
  possession?: string;
  location: string;
  budget: number;
  budgetText: string;
  priority: string;
  status: string;
  lastUpdated?: string;
  notes?: string;
  followUpStage?: string;
  interactionOutcome?: string;
  nextActionDate?: string;
  interactionSummary?: string;
  leadType?: string;
  isDuplicate?: boolean;
}

/**
 * Format a single lead into the 16 exact Excel columns
 */
export function formatLeadToExcelRow(lead: Lead, followUp?: FollowUp): (string | number)[] {
  const cleanId = lead.leadCode || lead.id;
  const dateReceived = lead.createdAt ? lead.createdAt.split('T')[0] : '';
  const phone = lead.phone || '';
  const projectType = lead.propertyType ? `${lead.propertyType} ${lead.projectType || 'Interior'}` : lead.projectType || '2BHK Interior';
  const possession = lead.expectedPossessionDate || '';
  const location = lead.locality || lead.address || lead.city || 'Pune';
  
  let budgetStr = '';
  if (lead.budget) {
    if (lead.budget >= 10000000) {
      budgetStr = `${(lead.budget / 10000000).toFixed(2)} Cr`;
    } else {
      budgetStr = `${(lead.budget / 100000).toFixed(1)} Lakhs`;
    }
  }

  const priorityStr = lead.temperature === 'hot' ? 'High' : lead.temperature === 'cold' ? 'Low' : 'Medium';
  const statusStr = getStageConfig(lead.stage)?.name || 'New Lead';
  
  let lastUpdatedStr = '';
  if (lead.updatedAt) {
    try {
      lastUpdatedStr = format(new Date(lead.updatedAt), 'yyyy-MM-dd HH:mm');
    } catch {
      lastUpdatedStr = lead.updatedAt.split('T')[0];
    }
  }

  const notes = lead.requirementsNotes || '';
  
  // Follow-up interaction details
  let followUpStage = '';
  let interactionOutcome = '';
  let nextActionDate = '';
  let interactionSummary = '';

  if (followUp) {
    if (followUp.type === 'site_visit') {
      followUpStage = 'Site Visit / Measurement';
    } else if (followUp.type === 'quote_followup') {
      followUpStage = 'Quotation Follow-up';
    } else {
      followUpStage = 'Call Follow-up';
    }

    interactionOutcome = followUp.status === 'done' 
      ? (followUp.outcomeSummary || 'Completed') 
      : 'Pending Touchpoint';
    
    nextActionDate = followUp.dueDate || '';
    interactionSummary = followUp.note || followUp.outcomeSummary || '';
  } else if (lead.siteVisitDate) {
    followUpStage = 'Site Visit Scheduled';
    interactionOutcome = 'Scheduled';
    nextActionDate = lead.siteVisitDate;
    interactionSummary = lead.siteVisitAddress || '';
  }

  return [
    cleanId,
    dateReceived,
    lead.name,
    phone,
    projectType,
    possession,
    location,
    budgetStr,
    priorityStr,
    statusStr,
    lastUpdatedStr,
    notes,
    followUpStage,
    interactionOutcome,
    nextActionDate,
    interactionSummary,
    lead.source || 'Meta Ads',
  ];
}

/**
 * Export leads to native Excel (.xlsx) file
 */
export function exportLeadsToExcel(
  leads: Lead[],
  followUps: FollowUp[],
  fileName = `EUS_Interior_Leads_${new Date().toISOString().split('T')[0]}.xlsx`
): void {
  const followUpMap = new Map<string, FollowUp>();
  followUps.forEach((fu) => {
    // Keep most recent or pending follow-up per lead
    if (!followUpMap.has(fu.leadId) || fu.status === 'pending') {
      followUpMap.set(fu.leadId, fu);
    }
  });

  const dataRows = leads.map((lead) => formatLeadToExcelRow(lead, followUpMap.get(lead.id)));
  const wsData = [Array.from(EXCEL_LEAD_HEADERS), ...dataRows];

  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.aoa_to_sheet(wsData);

  // Column width hints
  ws['!cols'] = [
    { wch: 14 }, // Lead ID
    { wch: 14 }, // Date Received
    { wch: 22 }, // Client Name
    { wch: 16 }, // Phone Number
    { wch: 20 }, // Project Type
    { wch: 16 }, // Possession
    { wch: 24 }, // Location/Address
    { wch: 15 }, // Budget Range
    { wch: 12 }, // Priority
    { wch: 22 }, // Status
    { wch: 18 }, // Last Updated
    { wch: 35 }, // Notes
    { wch: 24 }, // Follow-up Stage
    { wch: 24 }, // Interaction Outcome
    { wch: 16 }, // Next Action Date
    { wch: 40 }, // Interaction Summary
    { wch: 20 }, // Lead Type
  ];

  XLSX.utils.book_append_sheet(wb, ws, 'Leads & Follow-ups');
  XLSX.writeFile(wb, fileName);
}

/**
 * Export leads to CSV file with the 16 exact headers
 */
export function exportLeadsToCsv(
  leads: Lead[],
  followUps: FollowUp[],
  fileName = `EUS_Interior_Leads_${new Date().toISOString().split('T')[0]}.csv`
): void {
  const followUpMap = new Map<string, FollowUp>();
  followUps.forEach((fu) => {
    if (!followUpMap.has(fu.leadId) || fu.status === 'pending') {
      followUpMap.set(fu.leadId, fu);
    }
  });

  const dataRows = leads.map((lead) => {
    const row = formatLeadToExcelRow(lead, followUpMap.get(lead.id));
    return row.map((val) => `"${String(val || '').replace(/"/g, '""')}"`).join(',');
  });

  const csvContent = [EXCEL_LEAD_HEADERS.join(','), ...dataRows].join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', fileName);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

/**
 * Generate and download a sample template Excel (.xlsx) file
 */
export function downloadSampleExcelTemplate(): void {
  const sampleRows: (string | number)[][] = [
    Array.from(EXCEL_LEAD_HEADERS),
    [
      'EUS-101',
      format(new Date(), 'yyyy-MM-dd'),
      'Vikram Malhotra',
      '+91 98220 12345',
      '3 BHK Interior',
      '2026-12-15',
      'Pashan Sus Road, Pune',
      '25 Lakhs',
      'High',
      'Site Visit Scheduled',
      format(new Date(), 'yyyy-MM-dd HH:mm'),
      'Full home turnkey interior. Modular kitchen with acrylic finish & false ceiling.',
      'Site Visit / Measurement',
      'Site Visit Fixed',
      format(new Date(Date.now() + 3 * 86400000), 'yyyy-MM-dd'),
      'Confirmed site visit on Sus road for floor measurement.',
      'Meta Ads',
    ],
    [
      'EUS-102',
      format(new Date(), 'yyyy-MM-dd'),
      'Pooja Deshmukh',
      '+91 98901 67890',
      '2 BHK Interior',
      '2027-01-30',
      'Wakad, PCMC, Pune',
      '12 Lakhs',
      'Medium',
      'New Lead',
      format(new Date(), 'yyyy-MM-dd HH:mm'),
      'Looking for TV unit, 2 bedroom wardrobes & modular kitchen.',
      'Initial Outreach',
      'Intro Call Pending',
      format(new Date(Date.now() + 1 * 86400000), 'yyyy-MM-dd'),
      'First discovery call to understand floor plan and budget preference.',
      'Google Ads',
    ],
  ];

  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.aoa_to_sheet(sampleRows);
  ws['!cols'] = [
    { wch: 14 },
    { wch: 14 },
    { wch: 22 },
    { wch: 16 },
    { wch: 20 },
    { wch: 16 },
    { wch: 24 },
    { wch: 15 },
    { wch: 12 },
    { wch: 22 },
    { wch: 18 },
    { wch: 35 },
    { wch: 24 },
    { wch: 24 },
    { wch: 16 },
    { wch: 40 },
    { wch: 20 },
  ];
  XLSX.utils.book_append_sheet(wb, ws, 'Lead Import Template');
  XLSX.writeFile(wb, 'EUS_Interior_Lead_Import_Template.xlsx');
}

/**
 * Generate and download a sample template CSV file
 */
export function downloadSampleCsvTemplate(): void {
  const sampleCsv = [
    EXCEL_LEAD_HEADERS.join(','),
    [
      '"EUS-101"',
      `"${format(new Date(), 'yyyy-MM-dd')}"`,
      '"Vikram Malhotra"',
      '"+91 98220 12345"',
      '"3 BHK Interior"',
      '"2026-12-15"',
      '"Pashan Sus Road, Pune"',
      '"25 Lakhs"',
      '"High"',
      '"Site Visit Scheduled"',
      `"${format(new Date(), 'yyyy-MM-dd HH:mm')}"`,
      '"Full home turnkey interior. Modular kitchen with acrylic finish & false ceiling."',
      '"Site Visit / Measurement"',
      '"Site Visit Fixed"',
      `"${format(new Date(Date.now() + 3 * 86400000), 'yyyy-MM-dd')}"`,
      '"Confirmed site visit on Sus road for floor measurement."',
      '"Meta Ads"',
    ].join(','),
  ].join('\n');

  const blob = new Blob([sampleCsv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', 'EUS_Interior_Lead_Import_Template.csv');
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

/**
 * Universal file reader for both Excel (.xlsx, .xls) and CSV (.csv, .txt)
 */
export async function parseExcelOrCsvFile(
  file: File,
  existingPhones: Set<string>
): Promise<ParsedExcelLeadRow[]> {
  const fileName = file.name.toLowerCase();
  let rawRows: string[][] = [];

  if (fileName.endsWith('.xlsx') || fileName.endsWith('.xls')) {
    const arrayBuffer = await file.arrayBuffer();
    const wb = XLSX.read(arrayBuffer, { type: 'array' });
    const firstSheetName = wb.SheetNames[0];
    const ws = wb.Sheets[firstSheetName];
    rawRows = (XLSX.utils.sheet_to_json(ws, { header: 1, defval: '' }) as any[][]).map((row) =>
      row.map((cell) => String(cell || '').trim())
    );
  } else {
    const text = await file.text();
    rawRows = parseCSV(text);
  }

  if (rawRows.length < 2) {
    throw new Error('File contains no data rows.');
  }

  // Find header row containing "lead id" or "client" or "phone"
  let headerIndex = -1;
  for (let i = 0; i < Math.min(rawRows.length, 10); i++) {
    const rowStr = rawRows[i].join(' ').toLowerCase();
    if (rowStr.includes('lead id') || rowStr.includes('client name') || (rowStr.includes('phone') && rowStr.includes('name'))) {
      headerIndex = i;
      break;
    }
  }

  if (headerIndex === -1) {
    headerIndex = 0; // fallback to first row as header
  }

  const headerRow = rawRows[headerIndex].map((h) => h.toLowerCase().trim());

  // Smart column index detection
  const findCol = (terms: string[]) => {
    return headerRow.findIndex((h) => terms.some((t) => h.includes(t)));
  };

  const colIdx = {
    id: findCol(['lead id', 'lead_id', 'code', 'lead #']),
    date: findCol(['date received', 'date', 'received', 'created']),
    name: findCol(['client name', 'client', 'name', 'customer']),
    phone: findCol(['phone number', 'phone', 'mobile', 'contact']),
    projectType: findCol(['project type', 'project', 'property type', 'bhk', 'property']),
    possession: findCol(['possession', 'possession date', 'target date']),
    location: findCol(['location/address', 'location', 'address', 'locality', 'city']),
    budget: findCol(['budget range', 'budget', 'value', 'amount']),
    priority: findCol(['priority', 'temperature', 'intent']),
    status: findCol(['status', 'stage', 'pipeline stage']),
    lastUpdated: findCol(['last updated', 'updated', 'last active']),
    notes: findCol(['notes', 'requirements', 'remark', 'details']),
    followUpStage: findCol(['follow-up stage', 'followup stage', 'follow up stage', 'touchpoint']),
    outcome: findCol(['interaction outcome', 'outcome', 'result']),
    nextActionDate: findCol(['next action date', 'next action', 'next date', 'due date', 'follow-up date']),
    summary: findCol(['interaction summary', 'summary', 'interaction notes']),
    leadType: findCol(['lead type', 'source', 'lead source', 'ad source', 'channel']),
  };

  // If standard 16/17-column layout without header matches:
  if (colIdx.name === -1 && rawRows[headerIndex].length >= 10) {
    colIdx.id = 0;
    colIdx.date = 1;
    colIdx.name = 2;
    colIdx.phone = 3;
    colIdx.projectType = 4;
    colIdx.possession = 5;
    colIdx.location = 6;
    colIdx.budget = 7;
    colIdx.priority = 8;
    colIdx.status = 9;
    colIdx.lastUpdated = 10;
    colIdx.notes = 11;
    colIdx.followUpStage = 12;
    colIdx.outcome = 13;
    colIdx.nextActionDate = 14;
    colIdx.summary = 15;
    colIdx.leadType = 16;
  }

  const parsed: ParsedExcelLeadRow[] = [];

  for (let i = headerIndex + 1; i < rawRows.length; i++) {
    const row = rawRows[i];
    if (!row || row.every((c) => !c || !c.trim())) continue;

    const name = (colIdx.name >= 0 ? row[colIdx.name] : row[2])?.trim();
    const phone = (colIdx.phone >= 0 ? row[colIdx.phone] : row[3])?.trim() || '';
    if (!name && !phone) continue;

    const leadId = (colIdx.id >= 0 ? row[colIdx.id] : row[0])?.trim();
    const dateReceived = (colIdx.date >= 0 ? row[colIdx.date] : row[1])?.trim();
    const projectType = (colIdx.projectType >= 0 ? row[colIdx.projectType] : row[4])?.trim() || '2 BHK Interior';
    const possession = (colIdx.possession >= 0 ? row[colIdx.possession] : row[5])?.trim() || '';
    const location = (colIdx.location >= 0 ? row[colIdx.location] : row[6])?.trim() || 'Pune';
    const rawBudget = (colIdx.budget >= 0 ? row[colIdx.budget] : row[7])?.trim() || '';
    const priority = (colIdx.priority >= 0 ? row[colIdx.priority] : row[8])?.trim() || 'Medium';
    const status = (colIdx.status >= 0 ? row[colIdx.status] : row[9])?.trim() || 'New Lead';
    const lastUpdated = (colIdx.lastUpdated >= 0 ? row[colIdx.lastUpdated] : row[10])?.trim() || '';
    const notes = (colIdx.notes >= 0 ? row[colIdx.notes] : row[11])?.trim() || '';
    const followUpStage = (colIdx.followUpStage >= 0 ? row[colIdx.followUpStage] : row[12])?.trim() || '';
    const interactionOutcome = (colIdx.outcome >= 0 ? row[colIdx.outcome] : row[13])?.trim() || '';
    const nextActionDate = (colIdx.nextActionDate >= 0 ? row[colIdx.nextActionDate] : row[14])?.trim() || '';
    const interactionSummary = (colIdx.summary >= 0 ? row[colIdx.summary] : row[15])?.trim() || '';
    const rawLeadType = (colIdx.leadType >= 0 ? row[colIdx.leadType] : row[16])?.trim() || '';

    let leadType = 'Meta Ads';
    if (rawLeadType) {
      const lt = rawLeadType.toLowerCase();
      if (lt.includes('meta')) leadType = 'Meta Ads';
      else if (lt.includes('google')) leadType = 'Google Ads';
      else if (lt.includes('personal')) leadType = 'Personal reference';
      else if (lt.includes('reference') || lt.includes('referral')) leadType = 'Reference';
      else if (lt.includes('buyout') || lt.includes('third')) leadType = 'BuyOut/Third-Party';
      else leadType = rawLeadType;
    }

    const budget = parseBudgetFromSheet(rawBudget, notes);
    const cleanedPhone = phone.replace(/[^0-9]/g, '').slice(-10);
    const isDuplicate = Boolean(cleanedPhone && existingPhones.has(cleanedPhone));

    parsed.push({
      leadId,
      dateReceived,
      clientName: name || `Client ${leadId || i}`,
      phoneNumber: phone.startsWith('+91') ? phone : phone.length === 10 ? `+91 ${phone}` : phone || '+91 9800000000',
      projectType,
      possession,
      location,
      budget,
      budgetText: rawBudget || `${(budget / 100000).toFixed(1)} Lakhs`,
      priority,
      status,
      lastUpdated,
      notes,
      followUpStage,
      interactionOutcome,
      nextActionDate,
      interactionSummary,
      leadType,
      isDuplicate,
    });
  }

  return parsed;
}
