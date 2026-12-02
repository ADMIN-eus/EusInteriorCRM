import { createClient, SupabaseClient, RealtimeChannel } from '@supabase/supabase-js';
import { Lead, Activity, FollowUp, Quotation, Project, User, AuditLog } from '@/types';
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
let activeRealtimeChannel: RealtimeChannel | null = null;
let isRealtimeSubscribed = false;
let systemRowWriteQueue: Promise<any> = Promise.resolve();

function enqueueSystemWrite<T>(fn: () => Promise<T>): Promise<T> {
  const next = systemRowWriteQueue.then(fn, fn);
  systemRowWriteQueue = next.catch(() => {});
  return next;
}

type RealtimeTableName = 'leads' | 'follow_ups' | 'activities' | 'quotations' | 'projects' | 'users';

function emitRealtimeBroadcast(
  table: RealtimeTableName,
  eventType: 'INSERT' | 'UPDATE' | 'DELETE',
  payloadData: { new?: Record<string, any>; old?: Record<string, any> }
): void {
  if (!activeRealtimeChannel || !isRealtimeSubscribed) return;
  try {
    activeRealtimeChannel
      .send({
        type: 'broadcast',
        event: 'crm_sync',
        payload: {
          table,
          eventType,
          new: payloadData.new,
          old: payloadData.old,
          ts: Date.now(),
        },
      })
      .catch(() => {});
  } catch {
    // non-fatal WebSocket send skip
  }
}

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

function toValidSqlDate(val?: string | null): string | null {
  if (!val || typeof val !== 'string') return null;
  const trimmed = val.trim();
  const isoDateMatch = trimmed.match(/^(\d{4}-\d{2}-\d{2})/);
  if (isoDateMatch) return isoDateMatch[1];
  const parsed = new Date(trimmed);
  if (!isNaN(parsed.getTime())) {
    return parsed.toISOString().split('T')[0];
  }
  return null;
}

function toValidSqlTimestamp(val?: string | null): string | null {
  if (!val || typeof val !== 'string') return null;
  const parsed = new Date(val.trim());
  if (!isNaN(parsed.getTime())) {
    return parsed.toISOString();
  }
  return null;
}

export function mapLeadToRow(lead: Lead): Record<string, any> {
  return {
    id: lead.id,
    lead_code: lead.leadCode,
    name: lead.name,
    phone: lead.phone,
    email: lead.email || null,
    city: lead.city || 'Pune',
    locality: lead.locality || 'Pune',
    pune_zone: lead.puneZone || null,
    builder_society_name: lead.builderSocietyName || null,
    possession_status: lead.possessionStatus || null,
    target_festival: lead.targetFestival || null,
    society_work_hours: lead.societyWorkHours || null,
    address: lead.address || null,
    source: lead.source || 'Website',
    property_type: lead.propertyType || '2 BHK',
    carpet_area: Number(lead.carpetArea) || 1000,
    project_type: lead.projectType || 'Full Home',
    budget: Number(lead.budget) || 500000,
    expected_possession_date: toValidSqlDate(lead.expectedPossessionDate),
    style_preference: lead.stylePreference || [],
    temperature: lead.temperature || 'warm',
    stage: lead.stage || 'new_lead',
    phase: lead.phase || 'enquiry',
    assigned_to: lead.assignedTo || null,
    expected_value: Number(lead.expectedValue) || Number(lead.budget) || 500000,
    win_probability: Number(lead.winProbability) ?? 50,
    tags: lead.tags || [],
    lost_reason: lead.lostReason || null,
    competitor_name: lead.competitorName || null,
    lost_notes: lead.lostNotes || null,
    requirements_notes: lead.requirementsNotes || null,
    site_visit_date: toValidSqlTimestamp(lead.siteVisitDate),
    site_visit_address: lead.siteVisitAddress || null,
    site_visit_status: lead.siteVisitStatus || null,
    site_visit_remarks: lead.siteVisitRemarks || null,
    site_visit_feedback: lead.siteVisitFeedback || null,
    site_visit_next_action: lead.siteVisitNextAction || null,
    assigned_designer_id: lead.assignedDesignerId || null,
    token_amount: Number(lead.tokenAmount) || 0,
    token_payment_mode: lead.tokenPaymentMode || null,
    expected_start_date: toValidSqlDate(lead.expectedStartDate),
    whatsapp_number: lead.whatsappNumber || null,
    campaign_name: lead.campaignName || null,
    ad_set_name: lead.adSetName || null,
    ad_name: lead.adName || null,
    decision_maker: lead.decisionMaker || null,
    preferred_callback_time: lead.preferredCallbackTime || null,
    required_services: lead.requiredServices || [],
    latest_remark_summary: lead.latestRemarkSummary || null,
    latest_remark_date: toValidSqlTimestamp(lead.latestRemarkDate),
    latest_remark_executive: lead.latestRemarkExecutive || null,
    latest_interest_level: lead.latestInterestLevel || null,
    created_at: toValidSqlTimestamp(lead.createdAt) || new Date().toISOString(),
    updated_at: toValidSqlTimestamp(lead.updatedAt) || new Date().toISOString(),
    last_activity_at: toValidSqlTimestamp(lead.lastActivityAt) || new Date().toISOString(),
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

export interface SupabasePushLeadResult {
  success: boolean;
  resolvedLeadCode?: string;
  error?: string;
}

export async function pushLeadToSupabaseDetailed(lead: Lead): Promise<SupabasePushLeadResult> {
  const client = getSupabaseClient();
  if (!client) {
    console.warn('[Supabase] Client not configured. Cannot push lead:', lead.leadCode);
    return { success: false, error: 'Supabase client is not configured.' };
  }

  try {
    const row = mapLeadToRow(lead);
    const { error } = await client.from('leads').upsert(row);

    // Handle unique lead_code collision across multiple devices seamlessly
    if (error && (error.code === '23505' || error.message?.includes('leads_lead_code_key'))) {
      const uniqueCode = `${lead.leadCode}-${Math.random().toString(36).substring(2, 6).toUpperCase()}`;
      const retryRow = { ...row, lead_code: uniqueCode };
      const { error: retryError } = await client.from('leads').upsert(retryRow);
      if (retryError) {
        console.error('[Supabase Error Retry]', retryError.message, retryError);
        logger.warn('Error saving lead to Supabase after code retry', { error: retryError });
        return { success: false, error: retryError.message };
      }
      console.log('[Supabase Success] Lead synced with resolved code:', uniqueCode, lead.name);
      emitRealtimeBroadcast('leads', 'UPDATE', { new: retryRow });
      return { success: true, resolvedLeadCode: uniqueCode };
    }

    if (error) {
      console.error('[Supabase Error]', error.message, error);
      logger.warn('Error saving lead to Supabase', { error });
      return { success: false, error: error.message };
    }

    console.log('[Supabase Success] Lead synced:', lead.leadCode, lead.name);
    emitRealtimeBroadcast('leads', 'UPDATE', { new: row });
    return { success: true };
  } catch (err: any) {
    console.error('[Supabase Exception]', err);
    logger.warn('Exception saving lead to Supabase', { error: err });
    return { success: false, error: err?.message || 'Network exception saving to Supabase' };
  }
}

export async function pushLeadToSupabase(lead: Lead): Promise<boolean> {
  const res = await pushLeadToSupabaseDetailed(lead);
  return res.success;
}

export async function deleteLeadFromSupabase(leadId: string): Promise<boolean> {
  const client = getSupabaseClient();
  if (!client) return false;

  try {
    const { error } = await client.from('leads').delete().eq('id', leadId);
    if (error) console.error('[Supabase Delete Lead Error]', error.message);
    if (!error) {
      emitRealtimeBroadcast('leads', 'DELETE', { old: { id: leadId } });
    }
    return !error;
  } catch (err) {
    logger.warn('Error deleting lead from Supabase', { error: err });
    return false;
  }
}

export function mapRowToActivity(row: Record<string, any>): Activity {
  return {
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
  };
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

  return (data || []).map(mapRowToActivity);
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
      timestamp: toValidSqlTimestamp(activity.timestamp) || new Date().toISOString(),
      outcome: activity.outcome || null,
      remark: activity.remark || '',
      customer_response: activity.customerResponse || null,
      interest_level: activity.interestLevel || null,
      main_objection: activity.mainObjection || null,
      next_action: activity.nextAction || null,
      next_follow_up_date: toValidSqlDate(activity.nextFollowUpDate),
      next_follow_up_time: activity.nextFollowUpTime || null,
      attachment_name: activity.attachmentName || null,
      attachment_url: activity.attachmentUrl || null,
      metadata: activity.metadata || {},
    };

    const { error } = await client.from('activities').upsert(row);
    if (error) {
      console.error('[Supabase Activity Error]', error.message, error);
      return false;
    }
    emitRealtimeBroadcast('activities', 'INSERT', { new: row });
    return true;
  } catch (err) {
    console.error('[Supabase Activity Exception]', err);
    return false;
  }
}

export function mapRowToFollowUp(row: Record<string, any>): FollowUp {
  return {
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
  };
}

export async function fetchFollowUpsFromSupabase(): Promise<FollowUp[]> {
  const client = getSupabaseClient();
  if (!client) return [];

  const { data, error } = await client.from('follow_ups').select('*').order('due_date', { ascending: true });
  if (error) return [];

  return (data || []).map(mapRowToFollowUp);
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
      type: followUp.type || 'call',
      due_date: toValidSqlDate(followUp.dueDate) || new Date().toISOString().split('T')[0],
      time: followUp.time || null,
      note: followUp.note || null,
      status: followUp.status || 'pending',
      assigned_to: followUp.assignedTo || null,
      priority: followUp.priority || 'normal',
      pune_zone: followUp.puneZone || null,
      society_name: followUp.societyName || null,
      outcome_summary: followUp.outcomeSummary || null,
      sentiment_score: followUp.sentimentScore || null,
      reschedule_reason: followUp.rescheduleReason || null,
      rescheduled_count: followUp.rescheduledCount || 0,
      completed_at: toValidSqlTimestamp(followUp.completedAt),
      completed_by: followUp.completedBy || null,
      completed_by_name: followUp.completedByName || null,
      stage_at_creation: followUp.stageAtCreation || null,
      stage_at_completion: followUp.stageAtCompletion || null,
      created_at: toValidSqlTimestamp(followUp.createdAt) || new Date().toISOString(),
      created_by: followUp.createdBy || null,
      created_by_name: followUp.createdByName || null,
    };

    const { error } = await client.from('follow_ups').upsert(row);
    if (error) {
      console.error('[Supabase FollowUp Error]', error.message, error);
      return false;
    }
    emitRealtimeBroadcast('follow_ups', 'UPDATE', { new: row });
    return true;
  } catch (err) {
    console.error('[Supabase FollowUp Exception]', err);
    return false;
  }
}

export async function deleteFollowUpFromSupabase(followUpId: string): Promise<boolean> {
  const client = getSupabaseClient();
  if (!client) return false;
  try {
    const { error } = await client.from('follow_ups').delete().eq('id', followUpId);
    if (!error) {
      emitRealtimeBroadcast('follow_ups', 'DELETE', { old: { id: followUpId } });
    }
    return !error;
  } catch {
    return false;
  }
}

export function mapRowToQuotation(row: Record<string, any>): Quotation {
  return {
    id: row.id,
    leadId: row.lead_id,
    leadName: row.lead_name,
    version: Number(row.version) || 1,
    title: row.title,
    lineItems: Array.isArray(row.line_items) ? row.line_items : [],
    subtotal: Number(row.subtotal) || 0,
    discountPercent: Number(row.discount_percent) || 0,
    discountAmount: Number(row.discount_amount) || 0,
    discountApprovalStatus: row.discount_approval_status || 'not_needed',
    discountApprovedBy: row.discount_approved_by || undefined,
    discountRequestedNote: row.discount_requested_note || undefined,
    gstPercent: Number(row.gst_percent) || 18,
    gstAmount: Number(row.gst_amount) || 0,
    total: Number(row.total) || 0,
    status: row.status || 'draft',
    validUntil: row.valid_until || '',
    createdAt: row.created_at || new Date().toISOString(),
    createdBy: row.created_by || '',
    pdfUrl: row.pdf_url || undefined,
  };
}

export async function fetchQuotationsFromSupabase(): Promise<Quotation[]> {
  const client = getSupabaseClient();
  if (!client) return [];

  const { data, error } = await client.from('quotations').select('*').order('created_at', { ascending: false });
  if (error) return [];

  return (data || []).map(mapRowToQuotation);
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
      line_items: quote.lineItems || [],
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
      valid_until: toValidSqlDate(quote.validUntil),
      created_at: toValidSqlTimestamp(quote.createdAt) || new Date().toISOString(),
      created_by: quote.createdBy || null,
      pdf_url: quote.pdfUrl || null,
    };

    const { error } = await client.from('quotations').upsert(row);
    if (error) {
      console.error('[Supabase Quotation Error]', error.message, error);
      return false;
    }
    emitRealtimeBroadcast('quotations', 'UPDATE', { new: row });
    return true;
  } catch (err) {
    console.error('[Supabase Quotation Exception]', err);
    return false;
  }
}

function serializeProjectSiteUpdates(proj: Project): any[] {
  const baseUpdates = (proj.siteUpdates || []).filter((u: any) => u?.id !== '__daily_work_logs__');
  if (proj.dailyWorkLogs && proj.dailyWorkLogs.length > 0) {
    return [...baseUpdates, { id: '__daily_work_logs__', items: proj.dailyWorkLogs }];
  }
  return baseUpdates;
}

export function mapRowToProject(row: Record<string, any>): Project {
  const rawSiteUpdates = Array.isArray(row.site_updates) ? row.site_updates : [];
  const dailyLogContainer = rawSiteUpdates.find((u: any) => u?.id === '__daily_work_logs__');
  const cleanSiteUpdates = rawSiteUpdates.filter((u: any) => u?.id !== '__daily_work_logs__');

  return {
    id: row.id,
    leadId: row.lead_id,
    leadCode: row.lead_code,
    clientName: row.client_name,
    clientPhone: row.client_phone || '',
    propertyType: row.property_type || '2 BHK',
    carpetArea: Number(row.carpet_area) || 0,
    location: row.location || 'Pune',
    contractValue: Number(row.contract_value) || 0,
    tokenReceived: Number(row.token_received) || 0,
    totalPaid: Number(row.total_paid) || 0,
    startDate: row.start_date || '',
    targetHandoverDate: row.target_handover_date || '',
    actualHandoverDate: row.actual_handover_date || undefined,
    siteEngineer: row.site_engineer || '',
    leadDesigner: row.lead_designer || '',
    status: row.status || 'planning',
    progressPercent: Number(row.progress_percent) || 0,
    milestones: Array.isArray(row.milestones) ? row.milestones : [],
    payments: Array.isArray(row.payments) ? row.payments : [],
    siteUpdates: cleanSiteUpdates,
    dailyWorkLogs: Array.isArray(dailyLogContainer?.items) ? dailyLogContainer.items : [],
    checklist: Array.isArray(row.checklist) ? row.checklist : [],
  };
}

export async function fetchProjectsFromSupabase(): Promise<Project[]> {
  const client = getSupabaseClient();
  if (!client) return [];

  const { data, error } = await client.from('projects').select('*').order('created_at', { ascending: false });
  if (error) return [];

  return (data || []).map(mapRowToProject);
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
      start_date: toValidSqlDate(proj.startDate),
      target_handover_date: toValidSqlDate(proj.targetHandoverDate),
      actual_handover_date: toValidSqlDate(proj.actualHandoverDate),
      site_engineer: proj.siteEngineer || null,
      lead_designer: proj.leadDesigner || null,
      status: proj.status,
      progress_percent: proj.progressPercent,
      milestones: proj.milestones || [],
      payments: proj.payments || [],
      site_updates: serializeProjectSiteUpdates(proj),
      checklist: proj.checklist || [],
      created_at: new Date().toISOString(),
    };

    const { error } = await client.from('projects').upsert(row);
    if (error) {
      console.error('[Supabase Project Error]', error.message, error);
      return false;
    }
    emitRealtimeBroadcast('projects', 'UPDATE', { new: row });
    return true;
  } catch (err) {
    console.error('[Supabase Project Exception]', err);
    return false;
  }
}

/**
 * Persists Google Apps Script Webhook URL in Supabase public.users system config row
 * so configuring the Google Sheet webhook on one device works across all devices.
 */
export async function saveGoogleSheetWebhookToSupabase(webhookUrl: string): Promise<boolean> {
  const client = getSupabaseClient();
  if (!client) return false;

  try {
    const { error } = await client.from('users').upsert({
      id: 'sys-webhook-config',
      name: 'Google Sheet Webhook Config',
      email: 'sheet-webhook@system.eus',
      role: 'system',
      title: webhookUrl.trim(),
      status: 'active',
      permissions: { googleSheetWebhookUrl: webhookUrl.trim() },
      updated_at: new Date().toISOString(),
    });
    return !error;
  } catch {
    return false;
  }
}

export async function fetchGoogleSheetWebhookFromSupabase(): Promise<string> {
  const client = getSupabaseClient();
  if (!client) return '';

  try {
    const { data, error } = await client
      .from('users')
      .select('title, permissions')
      .eq('id', 'sys-webhook-config')
      .maybeSingle();

    if (error || !data) return '';
    return (data.permissions?.googleSheetWebhookUrl || data.title || '').trim();
  } catch {
    return '';
  }
}

const SYSTEM_ROW_IDS = new Set([
  'sys-webhook-config',
  'sys-audit-logs',
  'sys-login-events',
  'sys-deleted-ids',
]);

export function isSystemUserId(id?: string): boolean {
  return Boolean(id && (id.startsWith('sys-') || SYSTEM_ROW_IDS.has(id) || id === 'guest'));
}

/**
 * Users & Team Management Sync Helpers (Supabase public.users)
 */
export function mapUserToRow(user: User): Record<string, any> {
  const cleanPerms: Record<string, any> = { ...(user.permissions || {}) };
  cleanPerms._auth = {
    username: user.username || '',
    password: user.password || '',
    requireOtp: user.requireOtp !== undefined ? user.requireOtp : true,
    lastLoginAt: user.lastLoginAt || '',
    currentSessionId: user.currentSessionId || '',
  };

  return {
    id: user.id,
    name: user.name,
    email: (user.email || `${user.username || user.id}@eusinterior.in`).trim().toLowerCase(),
    role: user.role || 'sales_executive',
    phone: user.phone || null,
    avatar: user.avatar || null,
    target: Number(user.target) || 0,
    achieved: Number(user.achieved) || 0,
    title: user.title || null,
    status: user.status || 'active',
    permissions: cleanPerms,
    joined_at: toValidSqlTimestamp(user.joinedAt) || new Date().toISOString(),
    updated_at: new Date().toISOString(),
  };
}

export function mapRowToUser(row: Record<string, any>): User {
  const rawPerms = (row.permissions && typeof row.permissions === 'object') ? { ...row.permissions } : {};
  const authMeta = rawPerms._auth && typeof rawPerms._auth === 'object' ? rawPerms._auth : {};
  delete rawPerms._auth;

  return {
    id: row.id,
    name: row.name,
    username: authMeta.username || undefined,
    password: authMeta.password || undefined,
    requireOtp: authMeta.requireOtp !== undefined ? Boolean(authMeta.requireOtp) : true,
    lastLoginAt: authMeta.lastLoginAt || undefined,
    currentSessionId: authMeta.currentSessionId || undefined,
    email: row.email || '',
    role: row.role || 'sales_executive',
    phone: row.phone || '',
    avatar: row.avatar || undefined,
    target: Number(row.target) || 0,
    achieved: Number(row.achieved) || 0,
    title: row.title || '',
    status: row.status === 'inactive' ? 'inactive' : 'active',
    joinedAt: row.joined_at ? String(row.joined_at).split('T')[0] : undefined,
    permissions: Object.keys(rawPerms).length > 0 ? (rawPerms as any) : undefined,
  };
}

export async function fetchUsersFromSupabase(): Promise<User[]> {
  const client = getSupabaseClient();
  if (!client) return [];

  try {
    const { data, error } = await client
      .from('users')
      .select('*')
      .not('id', 'like', 'sys-%')
      .order('joined_at', { ascending: true });

    if (error) {
      console.warn('[Supabase Fetch Users Error]', error.message);
      return [];
    }

    return (data || [])
      .filter((r) => !isSystemUserId(r.id))
      .map(mapRowToUser);
  } catch (err) {
    console.warn('[Supabase Fetch Users Exception]', err);
    return [];
  }
}

export async function pushUserToSupabase(user: User): Promise<boolean> {
  if (!user || isSystemUserId(user.id)) return false;
  const client = getSupabaseClient();
  if (!client) return false;

  try {
    const row = mapUserToRow(user);
    const { error } = await client.from('users').upsert(row);
    if (error) {
      console.error('[Supabase User Error]', error.message, error);
      return false;
    }
    emitRealtimeBroadcast('users', 'UPDATE', { new: row });
    return true;
  } catch (err) {
    console.error('[Supabase User Exception]', err);
    return false;
  }
}

export async function pushAllUsersToSupabase(users: User[]): Promise<boolean> {
  const validUsers = (users || []).filter((u) => u && !isSystemUserId(u.id));
  if (validUsers.length === 0) return true;
  const client = getSupabaseClient();
  if (!client) return false;

  try {
    const rows = validUsers.map(mapUserToRow);
    const { error } = await client.from('users').upsert(rows);
    if (error) {
      let ok = true;
      for (const u of validUsers) {
        const res = await pushUserToSupabase(u);
        if (!res) ok = false;
      }
      return ok;
    }
    rows.forEach((row) => emitRealtimeBroadcast('users', 'UPDATE', { new: row }));
    return true;
  } catch {
    return false;
  }
}

export async function deleteUserFromSupabase(userId: string): Promise<boolean> {
  if (!userId || isSystemUserId(userId)) return false;
  const client = getSupabaseClient();
  if (!client) return false;

  try {
    const { error } = await client.from('users').delete().eq('id', userId);
    if (!error) {
      emitRealtimeBroadcast('users', 'DELETE', { old: { id: userId } });
    }
    return !error;
  } catch {
    return false;
  }
}

// -----------------------------------------------------------------------------
// Backend Persistence for Audit Logs, Login Events & Multi-Device Delete Tombstones
// -----------------------------------------------------------------------------

export interface LoginEventRecord {
  id: string;
  eventType: 'login_success' | 'login_failed' | 'lockout_triggered' | 'logout';
  userId?: string;
  userName?: string;
  usernameOrIdentifier?: string;
  role?: string;
  sessionId?: string;
  userAgent?: string;
  timestamp: string;
  details?: string;
}

export async function fetchAuditLogsFromSupabase(): Promise<AuditLog[]> {
  const client = getSupabaseClient();
  if (!client) return [];

  try {
    const { data, error } = await client
      .from('users')
      .select('permissions')
      .eq('id', 'sys-audit-logs')
      .maybeSingle();

    if (error || !data) return [];
    const logs = data.permissions?.logs;
    return Array.isArray(logs) ? logs : [];
  } catch {
    return [];
  }
}

export async function pushAuditLogsToSupabase(logs: AuditLog[]): Promise<boolean> {
  const client = getSupabaseClient();
  if (!client) return false;

  try {
    const trimmed = (logs || []).slice(0, 500);
    const row = {
      id: 'sys-audit-logs',
      name: 'System Audit Logs',
      email: 'audit-logs@system.eus',
      role: 'system',
      status: 'active',
      permissions: { logs: trimmed },
      updated_at: new Date().toISOString(),
    };
    const { error } = await client.from('users').upsert(row);
    if (!error) {
      emitRealtimeBroadcast('users', 'UPDATE', { new: row });
    }
    return !error;
  } catch {
    return false;
  }
}

export async function pushAuditLogToSupabase(newLog: AuditLog): Promise<boolean> {
  return enqueueSystemWrite(async () => {
    const existing = await fetchAuditLogsFromSupabase();
    const deduped = [newLog, ...existing.filter((l) => l.id !== newLog.id)].slice(0, 500);
    return pushAuditLogsToSupabase(deduped);
  });
}

export async function clearAuditLogsInSupabase(): Promise<boolean> {
  return enqueueSystemWrite(() => pushAuditLogsToSupabase([]));
}

export async function fetchLoginEventsFromSupabase(): Promise<LoginEventRecord[]> {
  const client = getSupabaseClient();
  if (!client) return [];

  try {
    const { data, error } = await client
      .from('users')
      .select('permissions')
      .eq('id', 'sys-login-events')
      .maybeSingle();

    if (error || !data) return [];
    const events = data.permissions?.events;
    return Array.isArray(events) ? events : [];
  } catch {
    return [];
  }
}

export async function pushLoginEventToSupabase(event: LoginEventRecord): Promise<boolean> {
  return enqueueSystemWrite(async () => {
    const client = getSupabaseClient();
    if (!client) return false;

    try {
      const existing = await fetchLoginEventsFromSupabase();
      const updated = [event, ...existing.filter((e) => e.id !== event.id)].slice(0, 500);
      const row = {
        id: 'sys-login-events',
        name: 'System Login Telemetry',
        email: 'login-events@system.eus',
        role: 'system',
        status: 'active',
        permissions: { events: updated },
        updated_at: new Date().toISOString(),
      };
      const { error } = await client.from('users').upsert(row);
      if (!error) {
        emitRealtimeBroadcast('users', 'UPDATE', { new: row });
      }
      return !error;
    } catch {
      return false;
    }
  });
}

export type TombstoneEntityType = 'leads' | 'follow_ups' | 'users' | 'quotations' | 'projects';
export type DeletionTombstones = Record<TombstoneEntityType, Record<string, string>>;

export async function fetchDeletionTombstones(): Promise<DeletionTombstones> {
  const empty: DeletionTombstones = { leads: {}, follow_ups: {}, users: {}, quotations: {}, projects: {} };
  const client = getSupabaseClient();
  if (!client) return empty;

  try {
    const { data, error } = await client
      .from('users')
      .select('permissions')
      .eq('id', 'sys-deleted-ids')
      .maybeSingle();

    if (error || !data || !data.permissions) return empty;
    return {
      leads: data.permissions.leads || {},
      follow_ups: data.permissions.follow_ups || {},
      users: data.permissions.users || {},
      quotations: data.permissions.quotations || {},
      projects: data.permissions.projects || {},
    };
  } catch {
    return empty;
  }
}

export async function recordDeletionTombstones(
  entityType: TombstoneEntityType,
  ids: string[]
): Promise<boolean> {
  if (!ids || ids.length === 0) return true;
  return enqueueSystemWrite(async () => {
    const client = getSupabaseClient();
    if (!client) return false;

    try {
      const current = await fetchDeletionTombstones();
      const now = new Date().toISOString();
      const bucket = { ...(current[entityType] || {}) };
      ids.forEach((id) => {
        if (id) bucket[id] = now;
      });

      // Keep latest 500 tombstones per entity type
      const entries = Object.entries(bucket)
        .sort((a, b) => b[1].localeCompare(a[1]))
        .slice(0, 500);

      const nextTombstones: DeletionTombstones = {
        ...current,
        [entityType]: Object.fromEntries(entries),
      };

      const row = {
        id: 'sys-deleted-ids',
        name: 'System Deletion Tombstones',
        email: 'deleted-ids@system.eus',
        role: 'system',
        status: 'active',
        permissions: nextTombstones,
        updated_at: now,
      };
      const { error } = await client.from('users').upsert(row);
      if (!error) {
        emitRealtimeBroadcast('users', 'UPDATE', { new: row });
      }
      return !error;
    } catch {
      return false;
    }
  });
}

/**
 * 1-Click Master Push: Uploads all local leads, activities, follow-ups, quotes, projects, and users to Supabase
 */
export async function pushAllLocalDataToSupabase(data: {
  leads: Lead[];
  activities: Activity[];
  followUps: FollowUp[];
  quotations: Quotation[];
  projects: Project[];
  users?: User[];
}): Promise<{ totalLeads: number; totalFollowups: number; totalQuotations: number; totalProjects: number; totalUsers: number }> {
  const client = getSupabaseClient();
  if (!client) throw new Error('Supabase is not configured.');

  const uploadedLeadIds = new Set<string>();

  // 1. Leads (upload one-by-one fallback if batch hits a unique lead_code collision)
  if (data.leads.length > 0) {
    const leadRows = data.leads.map(mapLeadToRow);
    const { error } = await client.from('leads').upsert(leadRows);
    if (error) {
      // Retry individually so duplicate lead_code auto-resolves cleanly
      for (const lead of data.leads) {
        const res = await pushLeadToSupabaseDetailed(lead);
        if (!res.success) {
          throw new Error(`Failed to upload lead ${lead.name}: ${res.error}`);
        }
        uploadedLeadIds.add(lead.id);
      }
    } else {
      data.leads.forEach((l) => uploadedLeadIds.add(l.id));
    }
  }

  // 2. Activities (only for leads present in DB to satisfy FK constraint)
  const validActivities = data.activities.filter((a) => uploadedLeadIds.has(a.leadId));
  if (validActivities.length > 0) {
    const activityRows = validActivities.map((a) => ({
      id: a.id,
      lead_id: a.leadId,
      type: a.type,
      user_id: a.userId || null,
      user_name: a.userName,
      timestamp: toValidSqlTimestamp(a.timestamp) || new Date().toISOString(),
      outcome: a.outcome || null,
      remark: a.remark || '',
      customer_response: a.customerResponse || null,
      interest_level: a.interestLevel || null,
      main_objection: a.mainObjection || null,
      next_action: a.nextAction || null,
      next_follow_up_date: toValidSqlDate(a.nextFollowUpDate),
      next_follow_up_time: a.nextFollowUpTime || null,
      metadata: a.metadata || {},
    }));
    const { error } = await client.from('activities').upsert(activityRows);
    if (error) console.warn('[Supabase Push] Activities warning:', error.message);
  }

  // 3. Follow-ups
  const validFollowUps = data.followUps.filter((f) => uploadedLeadIds.has(f.leadId));
  if (validFollowUps.length > 0) {
    const followUpRows = validFollowUps.map((f) => ({
      id: f.id,
      lead_id: f.leadId,
      lead_name: f.leadName,
      lead_phone: f.leadPhone || null,
      type: f.type || 'call',
      due_date: toValidSqlDate(f.dueDate) || new Date().toISOString().split('T')[0],
      time: f.time || null,
      note: f.note || null,
      status: f.status || 'pending',
      assigned_to: f.assignedTo || null,
      priority: f.priority || 'normal',
      pune_zone: f.puneZone || null,
      society_name: f.societyName || null,
      outcome_summary: f.outcomeSummary || null,
      sentiment_score: f.sentimentScore || null,
      reschedule_reason: f.rescheduleReason || null,
      rescheduled_count: f.rescheduledCount || 0,
      completed_at: toValidSqlTimestamp(f.completedAt),
      completed_by: f.completedBy || null,
      completed_by_name: f.completedByName || null,
      stage_at_creation: f.stageAtCreation || null,
      stage_at_completion: f.stageAtCompletion || null,
      created_at: toValidSqlTimestamp(f.createdAt) || new Date().toISOString(),
      created_by: f.createdBy || null,
      created_by_name: f.createdByName || null,
    }));
    const { error } = await client.from('follow_ups').upsert(followUpRows);
    if (error) console.warn('[Supabase Push] FollowUps warning:', error.message);
  }

  // 4. Quotations
  const validQuotes = data.quotations.filter((q) => uploadedLeadIds.has(q.leadId));
  if (validQuotes.length > 0) {
    const quoteRows = validQuotes.map((q) => ({
      id: q.id,
      lead_id: q.leadId,
      lead_name: q.leadName,
      version: q.version,
      title: q.title,
      line_items: q.lineItems || [],
      subtotal: q.subtotal,
      discount_percent: q.discountPercent,
      discount_amount: q.discountAmount,
      discount_approval_status: q.discountApprovalStatus || 'not_needed',
      discount_approved_by: q.discountApprovedBy || null,
      discount_requested_note: q.discountRequestedNote || null,
      gst_percent: q.gstPercent,
      gst_amount: q.gstAmount,
      total: q.total,
      status: q.status,
      valid_until: toValidSqlDate(q.validUntil),
      created_at: toValidSqlTimestamp(q.createdAt) || new Date().toISOString(),
      created_by: q.createdBy || null,
    }));
    const { error } = await client.from('quotations').upsert(quoteRows);
    if (error) console.warn('[Supabase Push] Quotations warning:', error.message);
  }

  // 5. Projects
  const validProjects = data.projects.filter((p) => uploadedLeadIds.has(p.leadId));
  if (validProjects.length > 0) {
    const projRows = validProjects.map((p) => ({
      id: p.id,
      lead_id: p.leadId,
      lead_code: p.leadCode,
      client_name: p.clientName,
      client_phone: p.clientPhone || null,
      property_type: p.propertyType,
      carpet_area: p.carpetArea,
      location: p.location,
      contract_value: p.contractValue,
      token_received: p.tokenReceived,
      total_paid: p.totalPaid,
      start_date: toValidSqlDate(p.startDate),
      target_handover_date: toValidSqlDate(p.targetHandoverDate),
      actual_handover_date: toValidSqlDate(p.actualHandoverDate),
      site_engineer: p.siteEngineer || null,
      lead_designer: p.leadDesigner || null,
      status: p.status,
      progress_percent: p.progressPercent,
      milestones: p.milestones || [],
      payments: p.payments || [],
      site_updates: serializeProjectSiteUpdates(p),
      checklist: p.checklist || [],
      created_at: new Date().toISOString(),
    }));
    const { error } = await client.from('projects').upsert(projRows);
    if (error) console.warn('[Supabase Push] Projects warning:', error.message);
  }

  // 6. Users & Studio Team
  const validUsers = (data.users || []).filter((u) => u && !isSystemUserId(u.id));
  if (validUsers.length > 0) {
    await pushAllUsersToSupabase(validUsers);
  }

  return {
    totalLeads: data.leads.length,
    totalFollowups: validFollowUps.length,
    totalQuotations: validQuotes.length,
    totalProjects: validProjects.length,
    totalUsers: validUsers.length,
  };
}

/**
 * Subscribes to dual-transport real-time INSERT / UPDATE / DELETE changes across all CRM tables:
 * 1) Supabase Realtime Broadcast ('crm_sync') -> ~30ms cross-device delivery with zero SQL setup
 * 2) Supabase Postgres Changes ('postgres_changes') -> database-level replication fallback
 */
export function subscribeToSupabaseRealtime(callbacks: {
  onLeadChange?: (payload: any) => void;
  onFollowUpChange?: (payload: any) => void;
  onActivityChange?: (payload: any) => void;
  onQuotationChange?: (payload: any) => void;
  onProjectChange?: (payload: any) => void;
  onUserChange?: (payload: any) => void;
  onStatusChange?: (status: string) => void;
}): () => void {
  const client = getSupabaseClient();
  if (!client) return () => {};

  if (activeRealtimeChannel) {
    try {
      client.removeChannel(activeRealtimeChannel);
    } catch {}
    activeRealtimeChannel = null;
    isRealtimeSubscribed = false;
  }

  const dispatchBroadcast = (msg: any) => {
    const payload = msg?.payload;
    if (!payload?.table) return;
    const normalized = {
      eventType: payload.eventType || 'UPDATE',
      new: payload.new,
      old: payload.old,
    };
    switch (payload.table as RealtimeTableName) {
      case 'leads':
        callbacks.onLeadChange?.(normalized);
        break;
      case 'follow_ups':
        callbacks.onFollowUpChange?.(normalized);
        break;
      case 'activities':
        callbacks.onActivityChange?.(normalized);
        break;
      case 'quotations':
        callbacks.onQuotationChange?.(normalized);
        break;
      case 'projects':
        callbacks.onProjectChange?.(normalized);
        break;
      case 'users':
        callbacks.onUserChange?.(normalized);
        break;
    }
  };

  const channel = client
    .channel('eus_realtime_channel', {
      config: { broadcast: { self: false } },
    })
    .on('broadcast', { event: 'crm_sync' }, dispatchBroadcast)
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
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'quotations' },
      (payload) => {
        callbacks.onQuotationChange?.(payload);
      }
    )
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'projects' },
      (payload) => {
        callbacks.onProjectChange?.(payload);
      }
    )
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'users' },
      (payload) => {
        callbacks.onUserChange?.(payload);
      }
    )
    .subscribe((status) => {
      isRealtimeSubscribed = status === 'SUBSCRIBED';
      callbacks.onStatusChange?.(status);
    });

  activeRealtimeChannel = channel;

  return () => {
    if (activeRealtimeChannel === channel) {
      activeRealtimeChannel = null;
      isRealtimeSubscribed = false;
    }
    client.removeChannel(channel);
  };
}
