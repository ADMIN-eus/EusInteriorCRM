import { Lead, Activity, FollowUp, Quotation, Project, User, AuditLog } from '@/types';

const MONGO_API_PATH = '/api/mongo';

// Same-browser instant cross-tab notification channel
const TAB_CHANNEL_NAME = 'eus_crm_mongo_sync_v1';

function notifyLocalTabs(table: string, eventType: 'UPSERT' | 'DELETE' | 'CLEAR'): void {
  try {
    if (typeof BroadcastChannel !== 'undefined') {
      const ch = new BroadcastChannel(TAB_CHANNEL_NAME);
      ch.postMessage({ table, eventType, ts: Date.now() });
      ch.close();
    }
  } catch {}
}

export function subscribeLocalTabSync(onNotify: () => void): () => void {
  try {
    if (typeof BroadcastChannel === 'undefined') return () => {};
    const ch = new BroadcastChannel(TAB_CHANNEL_NAME);
    ch.onmessage = () => {
      onNotify();
    };
    return () => {
      try {
        ch.close();
      } catch {}
    };
  } catch {
    return () => {};
  }
}

function canCallMongoApi(): boolean {
  try {
    return (
      typeof window !== 'undefined' &&
      typeof fetch === 'function' &&
      typeof window.location?.origin === 'string' &&
      window.location.origin.startsWith('http')
    );
  } catch {
    return false;
  }
}

async function callMongoApi<T = any>(
  payload: Record<string, any>
): Promise<{ ok: boolean; data?: T; error?: string; missingEnv?: boolean }> {
  if (!canCallMongoApi()) {
    return { ok: false, error: 'Browser HTTP context unavailable' };
  }

  try {
    const res = await fetch(MONGO_API_PATH, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    const json = await res.json().catch(() => ({ ok: false, error: `HTTP ${res.status}` }));
    if (!res.ok || !json.ok) {
      return {
        ok: false,
        missingEnv: Boolean(json.missingEnv),
        error: json.error || json.message || `MongoDB API returned HTTP ${res.status}`,
      };
    }

    return { ok: true, data: json };
  } catch (err: any) {
    return { ok: false, error: err?.message || 'MongoDB API request failed' };
  }
}

export interface MongoHealthResult {
  ok: boolean;
  connected: boolean;
  missingEnv?: boolean;
  dbName?: string;
  latencyMs?: number;
  version?: number;
  counts?: {
    users: number;
    leads: number;
    activities: number;
    follow_ups: number;
    quotations: number;
    projects: number;
    audit_logs: number;
    login_events: number;
  };
  message: string;
}

export async function checkMongoHealth(): Promise<MongoHealthResult> {
  if (!canCallMongoApi()) {
    return { ok: false, connected: false, message: 'MongoDB API only runs in browser/server environment.' };
  }

  const start = performance.now();
  try {
    const res = await fetch(`${MONGO_API_PATH}?action=health`, { cache: 'no-store' });
    const json = await res.json().catch(() => ({}));
    const latencyMs = json.latencyMs ?? Math.round(performance.now() - start);

    if (json.missingEnv) {
      return {
        ok: false,
        connected: false,
        missingEnv: true,
        latencyMs,
        message: 'MONGODB_URI is not set in environment variables yet.',
      };
    }

    if (!res.ok || !json.ok || !json.connected) {
      return {
        ok: false,
        connected: false,
        latencyMs,
        message: json.error || json.message || 'Unable to connect to MongoDB Atlas.',
      };
    }

    return {
      ok: true,
      connected: true,
      dbName: json.dbName || 'eus_interior_crm',
      latencyMs,
      version: Number(json.version || 0),
      counts: json.counts,
      message: `Connected to MongoDB Atlas (${json.dbName || 'eus_interior_crm'}) in ${latencyMs}ms.`,
    };
  } catch (err: any) {
    return {
      ok: false,
      connected: false,
      message: err?.message || 'Could not reach /api/mongo endpoint.',
    };
  }
}

export async function getMongoSyncVersion(): Promise<{ ok: boolean; version: number } | null> {
  if (!canCallMongoApi()) return null;
  try {
    const res = await fetch(`${MONGO_API_PATH}?action=version`, { cache: 'no-store' });
    if (!res.ok) return null;
    const json = await res.json().catch(() => null);
    if (!json?.ok || !json?.connected) return null;
    return { ok: true, version: Number(json.version || 0) };
  } catch {
    return null;
  }
}

export interface MongoTombstoneDoc {
  id: string;
  entityType: string;
  entityId: string;
  deletedAt: string;
}

export interface MongoFullPullData {
  version: number;
  users: User[];
  leads: Lead[];
  activities: Activity[];
  follow_ups: FollowUp[];
  quotations: Quotation[];
  projects: Project[];
  audit_logs: AuditLog[];
  login_events: LoginEventRecord[];
  deletion_tombstones: MongoTombstoneDoc[];
  app_settings: Array<{ id: string; value?: any; googleSheetWebhookUrl?: string }>;
}

export async function pullAllFromMongo(): Promise<MongoFullPullData | null> {
  const res = await callMongoApi<{ ok: boolean; version?: number; data: Omit<MongoFullPullData, 'version'> }>({
    action: 'pull_all',
  });
  if (!res.ok || !res.data?.data) return null;
  return {
    version: Number(res.data.version || 0),
    ...res.data.data,
  };
}

export async function pushAllToMongo(data: {
  users?: User[];
  leads?: Lead[];
  activities?: Activity[];
  follow_ups?: FollowUp[];
  quotations?: Quotation[];
  projects?: Project[];
  audit_logs?: AuditLog[];
  login_events?: LoginEventRecord[];
}): Promise<{ ok: boolean; summary?: Record<string, number>; version?: number; error?: string }> {
  const res = await callMongoApi<{ ok: boolean; summary: Record<string, number>; version?: number }>({
    action: 'push_all',
    data,
  });
  if (res.ok) notifyLocalTabs('all', 'UPSERT');
  return { ok: res.ok, summary: res.data?.summary, version: res.data?.version, error: res.error };
}

export function isSystemUserId(id?: string): boolean {
  return Boolean(id && (id === 'guest' || id.startsWith('sys-')));
}

// Collection-specific real-time helpers
export async function fetchUsersFromMongo(): Promise<User[]> {
  const res = await callMongoApi<{ ok: boolean; docs: User[] }>({ action: 'list', collection: 'users' });
  if (!res.ok || !Array.isArray(res.data?.docs)) return [];
  return res.data.docs.filter((u) => u && !isSystemUserId(u.id));
}

export async function pushUserToMongo(user: User): Promise<boolean> {
  if (!user || isSystemUserId(user.id)) return false;
  const res = await callMongoApi({ action: 'upsert_one', collection: 'users', doc: user });
  if (res.ok) notifyLocalTabs('users', 'UPSERT');
  return res.ok;
}

export async function pushAllUsersToMongo(users: User[]): Promise<boolean> {
  const valid = (users || []).filter((u) => u && !isSystemUserId(u.id));
  if (valid.length === 0) return true;
  const res = await callMongoApi({ action: 'upsert_many', collection: 'users', docs: valid });
  if (res.ok) notifyLocalTabs('users', 'UPSERT');
  return res.ok;
}

export async function deleteUserFromMongo(id: string): Promise<boolean> {
  if (!id || isSystemUserId(id)) return false;
  const res = await callMongoApi({ action: 'delete_one', collection: 'users', id });
  if (res.ok) notifyLocalTabs('users', 'DELETE');
  return res.ok;
}

export async function pushLeadToMongo(lead: Lead): Promise<{ ok: boolean; error?: string }> {
  const res = await callMongoApi({ action: 'upsert_one', collection: 'leads', doc: lead });
  if (res.ok) notifyLocalTabs('leads', 'UPSERT');
  return { ok: res.ok, error: res.error };
}

export async function deleteLeadFromMongo(id: string): Promise<boolean> {
  const res = await callMongoApi({ action: 'delete_one', collection: 'leads', id });
  if (res.ok) notifyLocalTabs('leads', 'DELETE');
  return res.ok;
}

export async function deleteLeadsFromMongo(ids: string[]): Promise<boolean> {
  const res = await callMongoApi({ action: 'delete_many', collection: 'leads', ids });
  if (res.ok) notifyLocalTabs('leads', 'DELETE');
  return res.ok;
}

export async function clearLeadsInMongo(): Promise<boolean> {
  const res = await callMongoApi({ action: 'clear_collection', collection: 'leads' });
  if (res.ok) notifyLocalTabs('leads', 'CLEAR');
  return res.ok;
}

export async function pushActivityToMongo(activity: Activity): Promise<boolean> {
  const res = await callMongoApi({ action: 'upsert_one', collection: 'activities', doc: activity });
  if (res.ok) notifyLocalTabs('activities', 'UPSERT');
  return res.ok;
}

export async function pushFollowUpToMongo(followUp: FollowUp): Promise<boolean> {
  const res = await callMongoApi({ action: 'upsert_one', collection: 'follow_ups', doc: followUp });
  if (res.ok) notifyLocalTabs('follow_ups', 'UPSERT');
  return res.ok;
}

export async function deleteFollowUpFromMongo(id: string): Promise<boolean> {
  const res = await callMongoApi({ action: 'delete_one', collection: 'follow_ups', id });
  if (res.ok) notifyLocalTabs('follow_ups', 'DELETE');
  return res.ok;
}

export async function pushQuotationToMongo(quote: Quotation): Promise<boolean> {
  const res = await callMongoApi({ action: 'upsert_one', collection: 'quotations', doc: quote });
  if (res.ok) notifyLocalTabs('quotations', 'UPSERT');
  return res.ok;
}

export async function pushProjectToMongo(project: Project): Promise<boolean> {
  const res = await callMongoApi({ action: 'upsert_one', collection: 'projects', doc: project });
  if (res.ok) notifyLocalTabs('projects', 'UPSERT');
  return res.ok;
}

export async function pushAuditLogToMongo(log: AuditLog): Promise<boolean> {
  const res = await callMongoApi({ action: 'upsert_one', collection: 'audit_logs', doc: log });
  if (res.ok) notifyLocalTabs('audit_logs', 'UPSERT');
  return res.ok;
}

export async function pushAuditLogsToMongo(logs: AuditLog[]): Promise<boolean> {
  const valid = (logs || []).slice(0, 500);
  if (valid.length === 0) return true;
  const res = await callMongoApi({ action: 'upsert_many', collection: 'audit_logs', docs: valid });
  if (res.ok) notifyLocalTabs('audit_logs', 'UPSERT');
  return res.ok;
}

export async function clearAuditLogsInMongo(): Promise<boolean> {
  const res = await callMongoApi({ action: 'clear_collection', collection: 'audit_logs' });
  if (res.ok) notifyLocalTabs('audit_logs', 'CLEAR');
  return res.ok;
}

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

export async function pushLoginEventToMongo(event: LoginEventRecord): Promise<boolean> {
  const res = await callMongoApi({ action: 'upsert_one', collection: 'login_events', doc: event });
  return res.ok;
}

export async function recordDeletionTombstonesInMongo(
  entityType: 'leads' | 'follow_ups' | 'users' | 'quotations' | 'projects',
  ids: string[]
): Promise<boolean> {
  if (!ids || ids.length === 0) return true;
  const res = await callMongoApi({ action: 'record_tombstones', entityType, ids });
  if (res.ok) notifyLocalTabs(entityType, 'DELETE');
  return res.ok;
}

export async function saveWebhookUrlToMongo(webhookUrl: string): Promise<boolean> {
  const res = await callMongoApi({
    action: 'upsert_one',
    collection: 'app_settings',
    doc: {
      id: 'google_sheet_webhook',
      googleSheetWebhookUrl: webhookUrl.trim(),
      updatedAt: new Date().toISOString(),
    },
  });
  return res.ok;
}
