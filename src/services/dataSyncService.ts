import {
  openDatabase,
  getAllLeadsFromDb,
  saveLeadsToDb,
  deleteLeadFromDb,
  getAllFollowUpsFromDb,
  saveFollowUpsToDb,
  deleteFollowUpFromDb,
  getAllProjectsFromDb,
  saveProjectsToDb,
  getAllActivitiesFromDb,
  saveActivitiesToDb,
  getAllQuotationsFromDb,
  saveQuotationsToDb,
  getAllAuditLogsFromDb,
  saveAuditLogsToDb,
  getAllUsersFromDb,
  saveUsersToDb,
  deleteUserFromDb,
  importFullDatabaseDump,
  DatabaseDump,
} from '@/services/db';
import { useLeadStore } from '@/store/useLeadStore';
import { useFollowUpStore } from '@/store/useFollowUpStore';
import { useProjectStore } from '@/store/useProjectStore';
import { useQuotationStore } from '@/store/useQuotationStore';
import { useAuditStore, auditLog } from '@/store/useAuditStore';
import { useAuthStore } from '@/store/useAuthStore';
import {
  pullAllFromMongo,
  fetchUsersFromMongo,
  pushAllUsersToMongo,
  pushAllToMongo,
  getMongoSyncVersion,
  subscribeLocalTabSync,
  isSystemUserId,
} from '@/services/mongoService';
import {
  fetchGoogleSheetLive,
  pushUpdateToGoogleSheet,
  WEBHOOK_STORAGE_KEY,
} from '@/services/googleSheetService';
import { Lead, FollowUp, Project, Activity, Quotation, AuditLog, User } from '@/types';

const KNOWN_CLOUD_IDS_KEY = 'eus_known_cloud_ids_v1';

interface KnownCloudIds {
  leads: string[];
  follow_ups: string[];
  users: string[];
}

function loadKnownCloudIds(): KnownCloudIds {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const raw = localStorage.getItem(KNOWN_CLOUD_IDS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        return {
          leads: Array.isArray(parsed?.leads) ? parsed.leads : [],
          follow_ups: Array.isArray(parsed?.follow_ups) ? parsed.follow_ups : [],
          users: Array.isArray(parsed?.users) ? parsed.users : [],
        };
      }
    }
  } catch {}
  return { leads: [], follow_ups: [], users: [] };
}

function saveKnownCloudIds(ids: KnownCloudIds): void {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      localStorage.setItem(KNOWN_CLOUD_IDS_KEY, JSON.stringify(ids));
    }
  } catch {}
}

let isHydrating = false;
let lastSyncedMongoVersion: number | null = null;

/**
 * Bidirectional sync for studio Users across IndexedDB, Zustand AuthStore, and MongoDB Atlas.
 * Safe to call on /login before authentication so team accounts created on other devices can sign in.
 */
export async function syncUsersWithDatabase(): Promise<void> {
  try {
    await openDatabase().catch(() => null);

    // 1. Merge IndexedDB users with current AuthStore users
    const dbUsers = await getAllUsersFromDb().catch(() => []);
    const currentUsers = useAuthStore.getState().users;
    const mergedMap = new Map<string, User>();
    currentUsers.forEach((u) => mergedMap.set(u.id, u));
    dbUsers.forEach((u) => mergedMap.set(u.id, u));

    let allUsers = Array.from(mergedMap.values()).filter((u) => u && !isSystemUserId(u.id));

    // 2. Sync with MongoDB Atlas users collection
    try {
      const remoteUsers = await fetchUsersFromMongo();
      if (remoteUsers.length > 0) {
        const remoteIds = new Set(remoteUsers.map((u) => u.id));
        const known = loadKnownCloudIds();
        const knownUserIds = new Set(known.users);

        allUsers = allUsers.filter((u) => {
          if (knownUserIds.has(u.id) && !remoteIds.has(u.id)) return false;
          return true;
        });

        const freshMap = new Map<string, User>();
        allUsers.forEach((u) => freshMap.set(u.id, u));

        const localOnlyUsers = allUsers.filter((u) => !remoteIds.has(u.id));
        if (localOnlyUsers.length > 0) {
          await pushAllUsersToMongo(localOnlyUsers).catch(() => {});
        }

        remoteUsers.forEach((ru) => {
          if (isSystemUserId(ru.id)) return;
          const existing = freshMap.get(ru.id);
          if (existing) {
            freshMap.set(ru.id, {
              ...existing,
              ...ru,
              username: ru.username || existing.username,
              password: ru.password || existing.password,
              permissions: ru.permissions || existing.permissions,
            });
          } else {
            freshMap.set(ru.id, ru);
          }
        });

        allUsers = Array.from(freshMap.values());
        saveKnownCloudIds({
          ...known,
          users: allUsers.map((u) => u.id),
        });
      } else if (allUsers.length > 0) {
        await pushAllUsersToMongo(allUsers).catch(() => {});
      }
    } catch (err) {
      console.warn('MongoDB users sync warning:', err);
    }

    if (allUsers.length > 0) {
      const authState = useAuthStore.getState();
      const updatedCurrent = authState.isAuthenticated
        ? allUsers.find((u) => u.id === authState.currentUser.id) || authState.currentUser
        : authState.currentUser;
      useAuthStore.setState({ users: allUsers, currentUser: updatedCurrent });
      await saveUsersToDb(allUsers).catch(() => {});
    }
  } catch (err) {
    console.warn('syncUsersWithDatabase warning:', err);
  }
}

/**
 * Hydrates and synchronizes all Zustand stores from IndexedDB, MongoDB Atlas,
 * and optional Google Sheet. Handles multi-device additions, edits, AND deletions cleanly
 * without resurrecting deleted items.
 */
export async function hydrateStoresFromDatabase(): Promise<void> {
  if (isHydrating) return;
  isHydrating = true;

  try {
    // 1. Hydrate local IndexedDB first so UI has instant offline baseline
    const db = await openDatabase();
    if (db) {
      const dbUsers = await getAllUsersFromDb();
      if (dbUsers && dbUsers.length > 0) {
        const mergedUsers = new Map<string, User>();
        useAuthStore.getState().users.forEach((u) => mergedUsers.set(u.id, u));
        dbUsers.forEach((u) => mergedUsers.set(u.id, u));
        useAuthStore.setState({ users: Array.from(mergedUsers.values()) });
      }

      const dbLeads = await getAllLeadsFromDb();
      if (dbLeads && dbLeads.length > 0) {
        const mergedMap = new Map<string, Lead>();
        useLeadStore.getState().leads.forEach((l) => mergedMap.set(l.id, l));
        dbLeads.forEach((l) => {
          const ex = mergedMap.get(l.id);
          if (!ex || new Date(l.updatedAt || 0).getTime() >= new Date(ex.updatedAt || 0).getTime()) {
            mergedMap.set(l.id, l);
          }
        });
        useLeadStore.setState({ leads: Array.from(mergedMap.values()) });
      } else {
        const curLeads = useLeadStore.getState().leads;
        if (curLeads.length > 0) await saveLeadsToDb(curLeads);
      }

      const dbFollowUps = await getAllFollowUpsFromDb();
      if (dbFollowUps && dbFollowUps.length > 0) {
        const mergedMap = new Map<string, FollowUp>();
        useFollowUpStore.getState().followUps.forEach((f) => mergedMap.set(f.id, f));
        dbFollowUps.forEach((f) => mergedMap.set(f.id, f));
        useFollowUpStore.setState({ followUps: Array.from(mergedMap.values()) });
      } else {
        const curFu = useFollowUpStore.getState().followUps;
        if (curFu.length > 0) await saveFollowUpsToDb(curFu);
      }

      const dbProjects = await getAllProjectsFromDb();
      if (dbProjects && dbProjects.length > 0) {
        const mergedMap = new Map<string, Project>();
        useProjectStore.getState().projects.forEach((p) => mergedMap.set(p.id, p));
        dbProjects.forEach((p) => mergedMap.set(p.id, p));
        useProjectStore.setState({ projects: Array.from(mergedMap.values()) });
      } else {
        const curProj = useProjectStore.getState().projects;
        if (curProj.length > 0) await saveProjectsToDb(curProj);
      }

      const dbActivities = await getAllActivitiesFromDb();
      if (dbActivities && dbActivities.length > 0) {
        const mergedMap = new Map<string, Activity>();
        useLeadStore.getState().activities.forEach((a) => mergedMap.set(a.id, a));
        dbActivities.forEach((a) => mergedMap.set(a.id, a));
        useLeadStore.setState({ activities: Array.from(mergedMap.values()) });
      } else {
        const curActs = useLeadStore.getState().activities;
        if (curActs.length > 0) await saveActivitiesToDb(curActs);
      }

      const dbQuotes = await getAllQuotationsFromDb();
      if (dbQuotes && dbQuotes.length > 0) {
        const mergedMap = new Map<string, Quotation>();
        useQuotationStore.getState().quotations.forEach((q) => mergedMap.set(q.id, q));
        dbQuotes.forEach((q) => mergedMap.set(q.id, q));
        useQuotationStore.setState({ quotations: Array.from(mergedMap.values()) });
      } else {
        const curQuotes = useQuotationStore.getState().quotations;
        if (curQuotes.length > 0) await saveQuotationsToDb(curQuotes);
      }

      const dbLogs = await getAllAuditLogsFromDb();
      if (dbLogs && dbLogs.length > 0) {
        const mergedMap = new Map<string, AuditLog>();
        useAuditStore.getState().logs.forEach((l) => mergedMap.set(l.id, l));
        dbLogs.forEach((l) => mergedMap.set(l.id, l));
        useAuditStore.setState({ logs: Array.from(mergedMap.values()) });
      } else {
        const curLogs = useAuditStore.getState().logs;
        if (curLogs.length > 0) await saveAuditLogsToDb(curLogs);
      }
    }

    // 2. Full Bidirectional MongoDB Atlas Sync (Tombstone-aware across all logins & devices)
    try {
      const mongoData = await pullAllFromMongo();
      if (mongoData) {
        lastSyncedMongoVersion = mongoData.version;

        // Build tombstone lookup per entityType
        const deletedMap: Record<string, Record<string, string>> = {
          leads: {},
          follow_ups: {},
          users: {},
          quotations: {},
          projects: {},
        };
        for (const t of mongoData.deletion_tombstones || []) {
          if (t?.entityType && t?.entityId && t?.deletedAt) {
            if (!deletedMap[t.entityType]) deletedMap[t.entityType] = {};
            deletedMap[t.entityType][t.entityId] = t.deletedAt;
          }
        }

        const known = loadKnownCloudIds();
        const knownLeadIds = new Set(known.leads);
        const knownFuIds = new Set(known.follow_ups);
        const knownUserIds = new Set(known.users);

        // 2a. Sync Google Sheet Webhook URL from app_settings
        const remoteWebhookDoc = (mongoData.app_settings || []).find(
          (s) => s.id === 'google_sheet_webhook'
        );
        if (remoteWebhookDoc?.googleSheetWebhookUrl && typeof window !== 'undefined') {
          try {
            if (!localStorage.getItem(WEBHOOK_STORAGE_KEY)) {
              localStorage.setItem(WEBHOOK_STORAGE_KEY, remoteWebhookDoc.googleSheetWebhookUrl);
            }
          } catch {}
        }

        // 2b. Users
        const remoteUsers = (mongoData.users || []).filter((u) => u && !isSystemUserId(u.id));
        const remoteUserIds = new Set(remoteUsers.map((u) => u.id));
        const deletedUsers = deletedMap.users || {};

        const survivingLocalUsers = useAuthStore.getState().users.filter((u) => {
          if (isSystemUserId(u.id)) return false;
          if (deletedUsers[u.id]) {
            deleteUserFromDb(u.id).catch(() => {});
            return false;
          }
          if (knownUserIds.has(u.id) && !remoteUserIds.has(u.id)) {
            deleteUserFromDb(u.id).catch(() => {});
            return false;
          }
          return true;
        });

        const userMap = new Map<string, User>();
        survivingLocalUsers.forEach((u) => userMap.set(u.id, u));
        remoteUsers.forEach((ru) => {
          if (deletedUsers[ru.id]) return;
          const ex = userMap.get(ru.id);
          userMap.set(ru.id, ex ? { ...ex, ...ru, permissions: ru.permissions || ex.permissions } : ru);
        });
        const allUsers = Array.from(userMap.values());
        if (allUsers.length > 0) {
          const authState = useAuthStore.getState();
          const nextCurrent = authState.isAuthenticated
            ? allUsers.find((u) => u.id === authState.currentUser.id) || authState.currentUser
            : authState.currentUser;
          useAuthStore.setState({ users: allUsers, currentUser: nextCurrent });
          await saveUsersToDb(allUsers).catch(() => {});
        }

        // 2c. Leads (respect tombstones + cloud deletions!)
        const remoteLeads = mongoData.leads || [];
        const remoteLeadIds = new Set(remoteLeads.map((l) => l.id));
        const deletedLeads = deletedMap.leads || {};

        const survivingLocalLeads = useLeadStore.getState().leads.filter((l) => {
          const delTime = deletedLeads[l.id];
          if (delTime && new Date(l.updatedAt || 0).getTime() <= new Date(delTime).getTime()) {
            deleteLeadFromDb(l.id).catch(() => {});
            return false;
          }
          if (knownLeadIds.has(l.id) && !remoteLeadIds.has(l.id)) {
            deleteLeadFromDb(l.id).catch(() => {});
            return false;
          }
          return true;
        });

        const localOnlyLeads = survivingLocalLeads.filter((l) => !remoteLeadIds.has(l.id));

        const leadMap = new Map<string, Lead>();
        survivingLocalLeads.forEach((l) => leadMap.set(l.id, l));
        remoteLeads.forEach((rl) => {
          const delTime = deletedLeads[rl.id];
          if (delTime && new Date(rl.updatedAt || 0).getTime() <= new Date(delTime).getTime()) return;
          const ex = leadMap.get(rl.id);
          if (!ex || new Date(rl.updatedAt || 0).getTime() >= new Date(ex.updatedAt || 0).getTime()) {
            leadMap.set(rl.id, rl);
          }
        });
        const allLeads = Array.from(leadMap.values()).sort(
          (a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime()
        );
        useLeadStore.setState({ leads: allLeads });
        await saveLeadsToDb(allLeads).catch(() => {});

        const validLeadIds = new Set(allLeads.map((l) => l.id));

        // 2d. Activities
        const remoteActs = mongoData.activities || [];
        const remoteActIds = new Set(remoteActs.map((a) => a.id));
        const localActs = useLeadStore.getState().activities.filter((a) => validLeadIds.has(a.leadId));
        const localOnlyActs = localActs.filter((a) => !remoteActIds.has(a.id));

        const actMap = new Map<string, Activity>();
        localActs.forEach((a) => actMap.set(a.id, a));
        remoteActs.forEach((a) => {
          if (validLeadIds.has(a.leadId)) actMap.set(a.id, a);
        });
        const allActivities = Array.from(actMap.values()).sort(
          (a, b) => new Date(b.timestamp || 0).getTime() - new Date(a.timestamp || 0).getTime()
        );
        useLeadStore.setState({ activities: allActivities });
        await saveActivitiesToDb(allActivities).catch(() => {});

        // 2e. Follow-ups (respect tombstones + deleted parent leads)
        const remoteFus = mongoData.follow_ups || [];
        const remoteFuIds = new Set(remoteFus.map((f) => f.id));
        const deletedFus = deletedMap.follow_ups || {};

        const localFus = useFollowUpStore.getState().followUps.filter((f) => {
          if (!validLeadIds.has(f.leadId) || deletedFus[f.id]) {
            deleteFollowUpFromDb(f.id).catch(() => {});
            return false;
          }
          if (knownFuIds.has(f.id) && !remoteFuIds.has(f.id)) {
            deleteFollowUpFromDb(f.id).catch(() => {});
            return false;
          }
          return true;
        });
        const localOnlyFus = localFus.filter((f) => !remoteFuIds.has(f.id));

        const fuMap = new Map<string, FollowUp>();
        localFus.forEach((f) => fuMap.set(f.id, f));
        remoteFus.forEach((f) => {
          if (!deletedFus[f.id] && validLeadIds.has(f.leadId)) fuMap.set(f.id, f);
        });
        const allFollowUps = Array.from(fuMap.values());
        useFollowUpStore.setState({ followUps: allFollowUps });
        await saveFollowUpsToDb(allFollowUps).catch(() => {});

        // 2f. Quotations
        const remoteQuotes = mongoData.quotations || [];
        const remoteQuoteIds = new Set(remoteQuotes.map((q) => q.id));
        const localQuotes = useQuotationStore
          .getState()
          .quotations.filter((q) => validLeadIds.has(q.leadId));
        const localOnlyQuotes = localQuotes.filter((q) => !remoteQuoteIds.has(q.id));

        const quoteMap = new Map<string, Quotation>();
        localQuotes.forEach((q) => quoteMap.set(q.id, q));
        remoteQuotes.forEach((q) => {
          if (validLeadIds.has(q.leadId)) quoteMap.set(q.id, q);
        });
        const allQuotes = Array.from(quoteMap.values());
        useQuotationStore.setState({ quotations: allQuotes });
        await saveQuotationsToDb(allQuotes).catch(() => {});

        // 2g. Projects (execution + daily work logs)
        const remoteProjects = mongoData.projects || [];
        const remoteProjIds = new Set(remoteProjects.map((p) => p.id));
        const localProjects = useProjectStore
          .getState()
          .projects.filter((p) => validLeadIds.has(p.leadId));
        const localOnlyProjects = localProjects.filter((p) => !remoteProjIds.has(p.id));

        const projMap = new Map<string, Project>();
        localProjects.forEach((p) => projMap.set(p.id, p));
        remoteProjects.forEach((p) => {
          if (validLeadIds.has(p.leadId)) projMap.set(p.id, p);
        });
        const allProjects = Array.from(projMap.values());
        useProjectStore.setState({ projects: allProjects });
        await saveProjectsToDb(allProjects).catch(() => {});

        // 2h. Audit Logs
        const remoteLogs = mongoData.audit_logs || [];
        const remoteLogIds = new Set(remoteLogs.map((l) => l.id));
        const localLogs = useAuditStore.getState().logs;
        const localOnlyLogs = localLogs.filter((l) => !remoteLogIds.has(l.id));

        const logMap = new Map<string, AuditLog>();
        localLogs.forEach((l) => logMap.set(l.id, l));
        remoteLogs.forEach((l) => logMap.set(l.id, l));
        const allLogs = Array.from(logMap.values())
          .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
          .slice(0, 500);
        useAuditStore.setState({ logs: allLogs });
        await saveAuditLogsToDb(allLogs).catch(() => {});

        // Push any unsynced offline records to MongoDB Atlas in one bulk batch
        const localOnlyUsers = allUsers.filter((u) => !remoteUserIds.has(u.id) && !deletedUsers[u.id]);
        if (
          localOnlyUsers.length > 0 ||
          localOnlyLeads.length > 0 ||
          localOnlyActs.length > 0 ||
          localOnlyFus.length > 0 ||
          localOnlyQuotes.length > 0 ||
          localOnlyProjects.length > 0 ||
          localOnlyLogs.length > 0
        ) {
          const pushRes = await pushAllToMongo({
            users: localOnlyUsers,
            leads: localOnlyLeads,
            activities: localOnlyActs,
            follow_ups: localOnlyFus,
            quotations: localOnlyQuotes,
            projects: localOnlyProjects,
            audit_logs: localOnlyLogs,
          }).catch(() => ({ ok: false, version: undefined }));
          if (pushRes.ok && pushRes.version !== undefined) {
            lastSyncedMongoVersion = pushRes.version;
          }
        }

        // Persist known cloud IDs so future remote deletes propagate cleanly across all devices
        saveKnownCloudIds({
          leads: allLeads.map((l) => l.id),
          follow_ups: allFollowUps.map((f) => f.id),
          users: allUsers.map((u) => u.id),
        });
      }
    } catch (mongoErr) {
      console.warn('MongoDB auto-sync bypassed:', mongoErr);
    }

    // 3. Optional Google Sheet Auto-Sync (if public rows exist)
    try {
      const sheetData = await fetchGoogleSheetLive();
      if (sheetData && sheetData.success && sheetData.leads.length > 0) {
        const mergedMap = new Map<string, Lead>();
        useLeadStore.getState().leads.forEach((l) => mergedMap.set(l.id, l));
        sheetData.leads.forEach((sl) => mergedMap.set(sl.id, sl));
        const allLeads = Array.from(mergedMap.values());
        useLeadStore.setState({ leads: allLeads, lastSheetSync: sheetData.syncTimestamp });
        await saveLeadsToDb(allLeads);

        if (sheetData.followUps && sheetData.followUps.length > 0) {
          const mergedFuMap = new Map<string, FollowUp>();
          useFollowUpStore.getState().followUps.forEach((f) => mergedFuMap.set(f.id, f));
          sheetData.followUps.forEach((sf) => mergedFuMap.set(sf.id, sf));
          const allFu = Array.from(mergedFuMap.values());
          useFollowUpStore.setState({ followUps: allFu });
          await saveFollowUpsToDb(allFu);
        }
      }
    } catch {}
  } catch (err) {
    console.warn('Database hydration warning:', err);
  } finally {
    isHydrating = false;
  }
}

/**
 * Starts real-time MongoDB Atlas sync across all active logins and devices:
 * 1) Instant (<5ms) same-browser cross-tab sync via BroadcastChannel
 * 2) Lightweight 3-second revision polling (?action=version) pulling delta immediately when any device writes/deletes
 */
export function startRealtimeCloudSync(): () => void {
  const stopLocalTabSync = subscribeLocalTabSync(() => {
    hydrateStoresFromDatabase().catch(() => {});
  });

  const interval = typeof window !== 'undefined'
    ? window.setInterval(async () => {
        if (typeof document !== 'undefined' && document.visibilityState !== 'visible') return;
        const verRes = await getMongoSyncVersion();
        if (verRes?.ok && (lastSyncedMongoVersion === null || verRes.version !== lastSyncedMongoVersion)) {
          await hydrateStoresFromDatabase();
        }
      }, 3000)
    : undefined;

  return () => {
    stopLocalTabSync();
    if (interval !== undefined && typeof window !== 'undefined') {
      window.clearInterval(interval);
    }
  };
}

/**
 * Restores complete database from a JSON backup file and immediately pushes to MongoDB Atlas
 */
export async function restoreCompleteBackup(dump: DatabaseDump): Promise<{
  leadsCount: number;
  followUpsCount: number;
  projectsCount: number;
  quotationsCount: number;
}> {
  if (!dump || typeof dump !== 'object') {
    throw new Error('Invalid database backup file format.');
  }

  await importFullDatabaseDump(dump);

  if (dump.leads && dump.leads.length > 0) {
    useLeadStore.getState().importSheetLeads(dump.leads, { replace: true });
  }
  if (dump.followUps && dump.followUps.length > 0) {
    useFollowUpStore.getState().importFollowUps(dump.followUps, { replace: true });
  }
  if (dump.projects && dump.projects.length > 0) {
    useProjectStore.setState({ projects: dump.projects });
  }
  if (dump.quotations && dump.quotations.length > 0) {
    useQuotationStore.setState({ quotations: dump.quotations });
  }
  if (dump.activities && dump.activities.length > 0) {
    useLeadStore.setState({ activities: dump.activities });
  }
  if (dump.auditLogs && dump.auditLogs.length > 0) {
    useAuditStore.setState({ logs: dump.auditLogs });
  }
  if (dump.users && dump.users.length > 0) {
    useAuthStore.setState({ users: dump.users });
  }

  await pushAllToMongo({
    users: dump.users,
    leads: dump.leads,
    activities: dump.activities,
    follow_ups: dump.followUps,
    quotations: dump.quotations,
    projects: dump.projects,
    audit_logs: dump.auditLogs,
  }).catch(() => {});

  auditLog({
    action: 'sync',
    category: 'system',
    severity: 'success',
    title: 'Complete Database Backup Restored',
    description: `Restored ${dump.leads?.length || 0} leads, ${dump.followUps?.length || 0} follow-ups, ${dump.projects?.length || 0} projects, and ${dump.quotations?.length || 0} quotes.`,
  });

  return {
    leadsCount: dump.leads?.length || 0,
    followUpsCount: dump.followUps?.length || 0,
    projectsCount: dump.projects?.length || 0,
    quotationsCount: dump.quotations?.length || 0,
  };
}

/**
 * Dispatches all active leads to Google Sheet Webhook for cross-device visibility
 */
export async function syncAllLeadsToGoogleSheetWebhook(
  onProgress?: (current: number, total: number) => void
): Promise<{ success: boolean; pushedCount: number; message: string }> {
  const leads = useLeadStore.getState().leads;
  const followUps = useFollowUpStore.getState().followUps;

  if (leads.length === 0) {
    return { success: false, pushedCount: 0, message: 'No leads found to synchronize.' };
  }

  let successCount = 0;
  for (let i = 0; i < leads.length; i++) {
    const lead = leads[i];
    const fu = followUps.find((f) => f.leadId === lead.id);

    try {
      const res = await pushUpdateToGoogleSheet({
        action: 'append',
        leadId: lead.leadCode,
        dateReceived: lead.createdAt ? lead.createdAt.split('T')[0] : '',
        clientName: lead.name,
        phone: lead.phone,
        projectType: `${lead.propertyType} Interior`,
        possession: lead.expectedPossessionDate,
        location: lead.locality,
        budget: `${(lead.budget / 100000).toFixed(1)} Lakhs`,
        priority: lead.temperature === 'hot' ? 'High' : lead.temperature === 'cold' ? 'Low' : 'Medium',
        status: lead.stage,
        leadType: lead.source || 'Direct Client',
        notes: lead.requirementsNotes,
        followUpStage: fu?.type === 'site_visit' ? 'Site Visit / Measurement' : 'Follow-up',
        outcome: fu?.status === 'done' ? 'Completed' : 'Pending',
        nextActionDate: fu?.dueDate || '',
        summary: fu?.note || lead.requirementsNotes,
      });

      if (res.success) {
        successCount++;
      }
    } catch {
      // Continue next lead
    }

    if (onProgress) {
      onProgress(i + 1, leads.length);
    }
  }

  return {
    success: successCount > 0,
    pushedCount: successCount,
    message: `Dispatched ${successCount} of ${leads.length} leads to Google Sheet Webhook!`,
  };
}
