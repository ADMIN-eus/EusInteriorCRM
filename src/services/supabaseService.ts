import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { Lead, Activity, FollowUp, Quotation, Project, User } from '@/types';
import { logger } from '@/lib/logger';

export const STORAGE_KEY_URL = 'eus_supabase_url';
export const STORAGE_KEY_ANON = 'eus_supabase_anon_key';

export const DEFAULT_SUPABASE_URL = 'https://xhhxnatjffnitgicliln.supabase.co';
export const DEFAULT_SUPABASE_ANON_KEY = 'sb_publishable_Zq6JiK0a40HcTQZEAtGNjA_UngtRyFx';

function getSafeStorage(): Storage | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) return window.localStorage;
    if (typeof localStorage !== 'undefined') return localStorage;
  } catch {}
  return null;
}

export interface SupabaseConfig {
  url: string;
  anonKey: string;
  isConfigured: boolean;
}

let cachedClient: SupabaseClient | null = null;
let currentClientKey = '';

/**
 * Returns current Supabase connection configuration
 */
export function getSupabaseConfig(): SupabaseConfig {
  const envUrl = (import.meta as any).env?.VITE_SUPABASE_URL || '';
  const envKey = (import.meta as any).env?.VITE_SUPABASE_ANON_KEY || '';

  const storage = getSafeStorage();
  const storedUrl = storage ? storage.getItem(STORAGE_KEY_URL) || '' : '';
  const storedKey = storage ? storage.getItem(STORAGE_KEY_ANON) || '' : '';

  // If stored URL points to the old decommissioned host, purge it immediately so new env URL is active
  if (storedUrl.includes('hwmaoykyofjdrjzzuprg') && storage) {
    try {
      storage.removeItem(STORAGE_KEY_URL);
      storage.removeItem(STORAGE_KEY_ANON);
    } catch {}
  }

  const cleanStoredUrl = storedUrl && !storedUrl.includes('hwmaoykyofjdrjzzuprg') ? storedUrl : '';
  const cleanStoredKey = storedKey && !storedUrl.includes('hwmaoykyofjdrjzzuprg') ? storedKey : '';

  const url = (cleanStoredUrl.trim() || envUrl.trim() || DEFAULT_SUPABASE_URL);
  const anonKey = (cleanStoredKey.trim() || envKey.trim() || DEFAULT_SUPABASE_ANON_KEY);

  return {
    url,
    anonKey,
    isConfigured: Boolean(url && anonKey && url.startsWith('http')),
  };
}

/**
 * Saves new Supabase configuration to local storage
 */
export function setSupabaseConfig(url: string, anonKey: string): void {
  const cleanUrl = url.trim();
  const cleanKey = anonKey.trim();

  const storage = getSafeStorage();
  if (storage) {
    if (cleanUrl) {
      storage.setItem(STORAGE_KEY_URL, cleanUrl);
    } else {
      storage.removeItem(STORAGE_KEY_URL);
    }

    if (cleanKey) {
      storage.setItem(STORAGE_KEY_ANON, cleanKey);
    } else {
      storage.removeItem(STORAGE_KEY_ANON);
    }
  }

  // Invalidate cached client
  cachedClient = null;
  currentClientKey = '';
}

/**
 * Returns an active Supabase client instance, or null if unconfigured
 */
export function getSupabaseClient(): SupabaseClient | null {
  const config = getSupabaseConfig();
  if (!config.isConfigured) return null;

  const key = `${config.url}:::${config.anonKey}`;
  if (cachedClient && currentClientKey === key) {
    return cachedClient;
  }

  try {
    cachedClient = createClient(config.url, config.anonKey, {
      auth: {
        persistSession: false,
      },
    });
    currentClientKey = key;
    return cachedClient;
  } catch (err) {
    logger.error('Failed to initialize Supabase client', { error: err });
    return null;
  }
}

/**
 * Tests connection to the remote Supabase database and measures latency
 */
export async function testSupabaseConnection(): Promise<{ success: boolean; latencyMs: number; message: string }> {
  const client = getSupabaseClient();
  if (!client) {
    return {
      success: false,
      latencyMs: 0,
      message: 'Supabase URL and Anon Key are not configured yet.',
    };
  }

  const start = performance.now();
  try {
    const { data, error } = await client.from('leads').select('id').limit(1);
    const latencyMs = Math.round(performance.now() - start);

    if (error) {
      // If table doesn't exist yet, it's a connection success but missing schema
      if (error.code === '42P01' || error.code === 'PGRST205') {
        return {
          success: true,
          latencyMs,
          message: 'Connected to Supabase! (Tables not created yet — run the SQL setup script).',
        };
      }
      return {
        success: false,
        latencyMs,
        message: error.message || 'Error querying database.',
      };
    }

    return {
      success: true,
      latencyMs,
      message: `Successfully connected to EUS Supabase DB (${latencyMs}ms latency).`,
    };
  } catch (err: any) {
    const isHostUnreachable =
      err?.message?.includes('Failed to fetch') ||
      err?.message?.includes('ENOTFOUND') ||
      err?.message?.includes('NetworkError') ||
      err?.name === 'TypeError';

    return {
      success: false,
      latencyMs: 0,
      message: isHostUnreachable
        ? 'Could not reach Supabase host. Note: Free-tier Supabase projects automatically pause after inactivity, or the URL is invalid. Check supabase.com/dashboard to unpause, or paste your active Supabase URL and key below.'
        : err.message || 'Network connection failed.',
    };
  }
}

// -----------------------------------------------------------------------------
// Mapping Helpers (camelCase Lead <-> snake_case Postgres)
// -----------------------------------------------------------------------------

export function mapLeadToRow(lead: Lead): Record<string, any> {
  return {
    id: lead.id,
    lead_code: lead.leadCode,
    name: lead.name,
    phone: lead.phone,
    email: lead.email || null,
    city: lead.city || 'Pune',
    locality: lead.locality,
    pune_zone: lead.puneZone || null,
    builder_society_name: lead.builderSocietyName || null,
    possession_status: lead.possessionStatus || null,
    target_festival: lead.targetFestival || null,
    society_work_hours: lead.societyWorkHours || null,
    address: lead.address || null,
    source: lead.source,
    property_type: lead.propertyType,
    carpet_area: lead.carpetArea,
    project_type: lead.projectType,
    budget: lead.budget,
    expected_possession_date: lead.expectedPossessionDate ? lead.expectedPossessionDate.split('T')[0] : null,
    style_preference: lead.stylePreference || [],
    temperature: lead.temperature,
    stage: lead.stage,
    phase: lead.phase,
    assigned_to: lead.assignedTo || null,
    expected_value: lead.expectedValue,
    win_probability: lead.winProbability,
    tags: lead.tags || [],
    lost_reason: lead.lostReason || null,
    competitor_name: lead.competitorName || null,
    lost_notes: lead.lostNotes || null,
    requirements_notes: lead.requirementsNotes || null,
    site_visit_date: lead.siteVisitDate || null,
    site_visit_address: lead.siteVisitAddress || null,
    site_visit_status: lead.siteVisitStatus || null,
    site_visit_remarks: lead.siteVisitRemarks || null,
    site_visit_feedback: lead.siteVisitFeedback || null,
    site_visit_next_action: lead.siteVisitNextAction || null,
    assigned_designer_id: lead.assignedDesignerId || null,
    token_amount: lead.tokenAmount || 0,
    token_payment_mode: lead.tokenPaymentMode || null,
    expected_start_date: lead.expectedStartDate ? lead.expectedStartDate.split('T')[0] : null,
    whatsapp_number: lead.whatsappNumber || null,
    campaign_name: lead.campaignName || null,
    ad_set_name: lead.adSetName || null,
    ad_name: lead.adName || null,
    decision_maker: lead.decisionMaker || null,
    preferred_callback_time: lead.preferredCallbackTime || null,
    required_services: lead.requiredServices || [],
    latest_remark_summary: lead.latestRemarkSummary || null,
    latest_remark_date: lead.latestRemarkDate || null,
    latest_remark_executive: lead.latestRemarkExecutive || null,
    latest_interest_level: lead.latestInterestLevel || null,
    created_at: lead.createdAt,
    updated_at: lead.updatedAt,
    last_activity_at: lead.lastActivityAt,
  };
}

export function mapRowToLead(row: Record<string, any>): Lead {
  return {
    id: row.id,
    leadCode: row.lead_code,
    name: row.name,
    phone: row.phone,
    email: row.email || '',
    city: row.city || 'Pune',
    locality: row.locality,
    puneZone: row.pune_zone,
    builderSocietyName: row.builder_society_name,
    possessionStatus: row.possession_status,
    targetFestival: row.target_festival,
    societyWorkHours: row.society_work_hours,
    address: row.address,
    source: row.source,
    propertyType: row.property_type,
    carpetArea: Number(row.carpet_area) || 0,
    projectType: row.project_type,
    budget: Number(row.budget) || 0,
    expectedPossessionDate: row.expected_possession_date || '',
    stylePreference: Array.isArray(row.style_preference) ? row.style_preference : [],
    temperature: row.temperature || 'warm',
    stage: row.stage,
    phase: row.phase,
    assignedTo: row.assigned_to || '',
    createdAt: row.created_at || new Date().toISOString(),
    updatedAt: row.updated_at || new Date().toISOString(),
    lastActivityAt: row.last_activity_at || new Date().toISOString(),
    expectedValue: Number(row.expected_value) || 0,
    winProbability: Number(row.win_probability) || 50,
    tags: Array.isArray(row.tags) ? row.tags : [],
    lostReason: row.lost_reason,
    competitorName: row.competitor_name,
    lostNotes: row.lost_notes,
    requirementsNotes: row.requirements_notes,
    siteVisitDate: row.site_visit_date,
    siteVisitAddress: row.site_visit_address,
    siteVisitStatus: row.site_visit_status,
    siteVisitRemarks: row.site_visit_remarks,
    siteVisitFeedback: row.site_visit_feedback,
    siteVisitNextAction: row.site_visit_next_action,
    assignedDesignerId: row.assigned_designer_id,
    tokenAmount: Number(row.token_amount) || 0,
    tokenPaymentMode: row.token_payment_mode,
    expectedStartDate: row.expected_start_date,
    whatsappNumber: row.whatsapp_number,
    campaignName: row.campaign_name,
    adSetName: row.ad_set_name,
    adName: row.ad_name,
    decisionMaker: row.decision_maker,
    preferredCallbackTime: row.preferred_callback_time,
    requiredServices: Array.isArray(row.required_services) ? row.required_services : [],
    latestRemarkSummary: row.latest_remark_summary,
    latestRemarkDate: row.latest_remark_date,
    latestRemarkExecutive: row.latest_remark_executive,
    latestInterestLevel: row.latest_interest_level,
  };
}

// -----------------------------------------------------------------------------
// Database Operations (Async & Non-blocking)
// -----------------------------------------------------------------------------

export async function fetchLeadsFromSupabase(): Promise<Lead[]> {
  const client = getSupabaseClient();
  if (!client) return [];

  const { data, error } = await client
    .from('leads')
    .select('*')
    .order('created_at', { ascending: false });

  if (error) {
    logger.warn('Failed to fetch leads from Supabase', { error });
    return [];
  }

  return (data || []).map(mapRowToLead);
}

export async function pushLeadToSupabase(lead: Lead): Promise<boolean> {
  const client = getSupabaseClient();
  if (!client) {
    console.warn('[Supabase] Client not configured. Cannot push lead:', lead.leadCode);
    return false;
  }

  try {
    const row = mapLeadToRow(lead);
    const { error } = await client.from('leads').upsert(row);
    if (error) {
      console.error('[Supabase Error]', error.message, error);
      logger.warn('Error saving lead to Supabase', { error });
      return false;
    }
    console.log('[Supabase Success] Lead synced:', lead.leadCode, lead.name);
    return true;
  } catch (err) {
    console.error('[Supabase Exception]', err);
    logger.warn('Exception saving lead to Supabase', { error: err });
    return false;
  }
}

export async function deleteLeadFromSupabase(leadId: string): Promise<boolean> {
  const client = getSupabaseClient();
  if (!client) return false;

  try {
    const { error } = await client.from('leads').delete().eq('id', leadId);
    return !error;
  } catch (err) {
    logger.warn('Error deleting lead from Supabase', { error: err });
    return false;
  }
}

export async function fetchActivitiesFromSupabase(leadId?: string): Promise<Activity[]> {
  const client = getSupabaseClient();
  if (!client) return [];

  let query = client.from('activities').select('*').order('timestamp', { ascending: false });
  if (leadId) {
    query = query.eq('lead_id', leadId);
  }

  const { data, error } = await query;
  if (error) return [];

  return (data || []).map((row) => ({
    id: row.id,
    leadId: row.lead_id,
    type: row.type,
    userId: row.user_id,
    userName: row.user_name,
    timestamp: row.timestamp,
    outcome: row.outcome,
    remark: row.remark,
    customerResponse: row.customer_response,
    interestLevel: row.interest_level,
    mainObjection: row.main_objection,
    nextAction: row.next_action,
    nextFollowUpDate: row.next_follow_up_date,
    nextFollowUpTime: row.next_follow_up_time,
    attachmentName: row.attachment_name,
    attachmentUrl: row.attachment_url,
    metadata: row.metadata || {},
  }));
}

export async function pushActivityToSupabase(activity: Activity): Promise<boolean> {
  const client = getSupabaseClient();
  if (!client) return false;

  try {
    const row = {
      id: activity.id,
      lead_id: activity.leadId,
      type: activity.type,
      user_id: activity.userId || null,
      user_name: activity.userName,
      timestamp: activity.timestamp,
      outcome: activity.outcome || null,
      remark: activity.remark,
      customer_response: activity.customerResponse || null,
      interest_level: activity.interestLevel || null,
      main_objection: activity.mainObjection || null,
      next_action: activity.nextAction || null,
      next_follow_up_date: activity.nextFollowUpDate || null,
      next_follow_up_time: activity.nextFollowUpTime || null,
      attachment_name: activity.attachmentName || null,
      attachment_url: activity.attachmentUrl || null,
      metadata: activity.metadata || {},
    };

    const { error } = await client.from('activities').upsert(row);
    return !error;
  } catch (err) {
    return false;
  }
}

export async function fetchFollowUpsFromSupabase(): Promise<FollowUp[]> {
  const client = getSupabaseClient();
  if (!client) return [];

  const { data, error } = await client.from('follow_ups').select('*').order('due_date', { ascending: true });
  if (error) return [];

  return (data || []).map((row) => ({
    id: row.id,
    leadId: row.lead_id,
    leadName: row.lead_name,
    leadPhone: row.lead_phone || '',
    type: row.type,
    dueDate: row.due_date,
    time: row.time || '',
    note: row.note || '',
    status: row.status,
    assignedTo: row.assigned_to || '',
    priority: row.priority,
    puneZone: row.pune_zone,
    societyName: row.society_name,
    outcomeSummary: row.outcome_summary,
    sentimentScore: row.sentiment_score,
    rescheduleReason: row.reschedule_reason,
    rescheduledCount: row.rescheduled_count,
    completedAt: row.completed_at,
    completedBy: row.completed_by,
    completedByName: row.completed_by_name,
    stageAtCreation: row.stage_at_creation,
    stageAtCompletion: row.stage_at_completion,
    createdAt: row.created_at,
    createdBy: row.created_by,
    createdByName: row.created_by_name,
  }));
}

export async function pushFollowUpToSupabase(followUp: FollowUp): Promise<boolean> {
  const client = getSupabaseClient();
  if (!client) return false;

  try {
    const row = {
      id: followUp.id,
      lead_id: followUp.leadId,
      lead_name: followUp.leadName,
      lead_phone: followUp.leadPhone || null,
      type: followUp.type,
      due_date: followUp.dueDate,
      time: followUp.time || null,
      note: followUp.note || null,
      status: followUp.status,
      assigned_to: followUp.assignedTo || null,
      priority: followUp.priority || 'normal',
      pune_zone: followUp.puneZone || null,
      society_name: followUp.societyName || null,
      outcome_summary: followUp.outcomeSummary || null,
      sentiment_score: followUp.sentimentScore || null,
      reschedule_reason: followUp.rescheduleReason || null,
      rescheduled_count: followUp.rescheduledCount || 0,
      completed_at: followUp.completedAt || null,
      completed_by: followUp.completedBy || null,
      completed_by_name: followUp.completedByName || null,
      stage_at_creation: followUp.stageAtCreation || null,
      stage_at_completion: followUp.stageAtCompletion || null,
      created_at: followUp.createdAt || new Date().toISOString(),
      created_by: followUp.createdBy || null,
      created_by_name: followUp.createdByName || null,
    };

    const { error } = await client.from('follow_ups').upsert(row);
    return !error;
  } catch (err) {
    return false;
  }
}

export async function pushQuotationToSupabase(quote: Quotation): Promise<boolean> {
  const client = getSupabaseClient();
  if (!client) return false;

  try {
    const row = {
      id: quote.id,
      lead_id: quote.leadId,
      lead_name: quote.leadName,
      version: quote.version,
      title: quote.title,
      line_items: quote.lineItems,
      subtotal: quote.subtotal,
      discount_percent: quote.discountPercent,
      discount_amount: quote.discountAmount,
      discount_approval_status: quote.discountApprovalStatus || 'not_needed',
      discount_approved_by: quote.discountApprovedBy || null,
      discount_requested_note: quote.discountRequestedNote || null,
      gst_percent: quote.gstPercent,
      gst_amount: quote.gstAmount,
      total: quote.total,
      status: quote.status,
      valid_until: quote.validUntil || null,
      created_at: quote.createdAt,
      created_by: quote.createdBy,
      pdf_url: quote.pdfUrl || null,
    };

    const { error } = await client.from('quotations').upsert(row);
    return !error;
  } catch (err) {
    return false;
  }
}

export async function pushProjectToSupabase(proj: Project): Promise<boolean> {
  const client = getSupabaseClient();
  if (!client) return false;

  try {
    const row = {
      id: proj.id,
      lead_id: proj.leadId,
      lead_code: proj.leadCode,
      client_name: proj.clientName,
      client_phone: proj.clientPhone || null,
      property_type: proj.propertyType,
      carpet_area: proj.carpetArea,
      location: proj.location,
      contract_value: proj.contractValue,
      token_received: proj.tokenReceived,
      total_paid: proj.totalPaid,
      start_date: proj.startDate || null,
      target_handover_date: proj.targetHandoverDate || null,
      actual_handover_date: proj.actualHandoverDate || null,
      site_engineer: proj.siteEngineer,
      lead_designer: proj.leadDesigner,
      status: proj.status,
      progress_percent: proj.progressPercent,
      milestones: proj.milestones || [],
      payments: proj.payments || [],
      site_updates: proj.siteUpdates || [],
      checklist: proj.checklist || [],
      created_at: new Date().toISOString(),
    };

    const { error } = await client.from('projects').upsert(row);
    return !error;
  } catch (err) {
    return false;
  }
}

/**
 * 1-Click Master Push: Uploads all local leads, activities, follow-ups, quotes, and projects to Supabase
 */
export async function pushAllLocalDataToSupabase(data: {
  leads: Lead[];
  activities: Activity[];
  followUps: FollowUp[];
  quotations: Quotation[];
  projects: Project[];
}): Promise<{ totalLeads: number; totalFollowups: number; totalQuotations: number; totalProjects: number }> {
  const client = getSupabaseClient();
  if (!client) throw new Error('Supabase is not configured.');

  // 1. Leads
  if (data.leads.length > 0) {
    const leadRows = data.leads.map(mapLeadToRow);
    const { error } = await client.from('leads').upsert(leadRows);
    if (error) throw new Error(`Failed to upload leads: ${error.message}`);
  }

  // 2. Activities
  if (data.activities.length > 0) {
    const activityRows = data.activities.map((a) => ({
      id: a.id,
      lead_id: a.leadId,
      type: a.type,
      user_id: a.userId || null,
      user_name: a.userName,
      timestamp: a.timestamp,
      outcome: a.outcome || null,
      remark: a.remark,
      metadata: a.metadata || {},
    }));
    await client.from('activities').upsert(activityRows);
  }

  // 3. Follow-ups
  if (data.followUps.length > 0) {
    const followUpRows = data.followUps.map((f) => ({
      id: f.id,
      lead_id: f.leadId,
      lead_name: f.leadName,
      lead_phone: f.leadPhone || null,
      type: f.type,
      due_date: f.dueDate,
      time: f.time || null,
      note: f.note || null,
      status: f.status,
      assigned_to: f.assignedTo || null,
      priority: f.priority || 'normal',
      outcome_summary: f.outcomeSummary || null,
      created_at: f.createdAt || new Date().toISOString(),
    }));
    await client.from('follow_ups').upsert(followUpRows);
  }

  // 4. Quotations
  if (data.quotations.length > 0) {
    const quoteRows = data.quotations.map((q) => ({
      id: q.id,
      lead_id: q.leadId,
      lead_name: q.leadName,
      version: q.version,
      title: q.title,
      line_items: q.lineItems,
      subtotal: q.subtotal,
      discount_percent: q.discountPercent,
      discount_amount: q.discountAmount,
      gst_percent: q.gstPercent,
      gst_amount: q.gstAmount,
      total: q.total,
      status: q.status,
      valid_until: q.validUntil || null,
      created_at: q.createdAt,
      created_by: q.createdBy,
    }));
    await client.from('quotations').upsert(quoteRows);
  }

  // 5. Projects
  if (data.projects.length > 0) {
    const projRows = data.projects.map((p) => ({
      id: p.id,
      lead_id: p.leadId,
      lead_code: p.leadCode,
      client_name: p.clientName,
      client_phone: p.clientPhone || null,
      contract_value: p.contractValue,
      token_received: p.tokenReceived,
      total_paid: p.totalPaid,
      status: p.status,
      progress_percent: p.progressPercent,
      milestones: p.milestones || [],
      payments: p.payments || [],
      created_at: new Date().toISOString(),
    }));
    await client.from('projects').upsert(projRows);
  }

  return {
    totalLeads: data.leads.length,
    totalFollowups: data.followUps.length,
    totalQuotations: data.quotations.length,
    totalProjects: data.projects.length,
  };
}

/**
 * Subscribes to real-time changes on leads and follow-ups
 */
export function subscribeToSupabaseRealtime(callbacks: {
  onLeadChange?: (payload: any) => void;
  onFollowUpChange?: (payload: any) => void;
  onActivityChange?: (payload: any) => void;
}): () => void {
  const client = getSupabaseClient();
  if (!client) return () => {};

  const channel = client
    .channel('eus_realtime_channel')
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'leads' },
      (payload) => {
        callbacks.onLeadChange?.(payload);
      }
    )
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'follow_ups' },
      (payload) => {
        callbacks.onFollowUpChange?.(payload);
      }
    )
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'activities' },
      (payload) => {
        callbacks.onActivityChange?.(payload);
      }
    )
    .subscribe();

  return () => {
    client.removeChannel(channel);
  };
}
