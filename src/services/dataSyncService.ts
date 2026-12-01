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
  exportFullDatabaseDump,
  DatabaseDump,
} from '@/services/db';
import { useLeadStore } from '@/store/useLeadStore';
import { useFollowUpStore } from '@/store/useFollowUpStore';
import { useProjectStore } from '@/store/useProjectStore';
import { useQuotationStore } from '@/store/useQuotationStore';
import { useAuditStore, auditLog } from '@/store/useAuditStore';
import { useAuthStore } from '@/store/useAuthStore';
import {
  getSupabaseConfig,
  fetchLeadsFromSupabase,
  pushLeadToSupabaseDetailed,
  fetchActivitiesFromSupabase,
  pushActivityToSupabase,
  fetchFollowUpsFromSupabase,
  pushFollowUpToSupabase,
  fetchQuotationsFromSupabase,
  pushQuotationToSupabase,
  fetchProjectsFromSupabase,
  pushProjectToSupabase,
  fetchUsersFromSupabase,
  pushAllUsersToSupabase,
  fetchGoogleSheetWebhookFromSupabase,
  saveGoogleSheetWebhookToSupabase,
  fetchAuditLogsFromSupabase,
  pushAuditLogsToSupabase,
  fetchDeletionTombstones,
  subscribeToSupabaseRealtime,
  mapRowToLead,
  mapRowToFollowUp,
  mapRowToActivity,
  mapRowToQuotation,
  mapRowToProject,
  mapRowToUser,
  isSystemUserId,
} from '@/services/supabaseService';
import {
  fetchGoogleSheetLive,
  pushUpdateToGoogleSheet,
  getGoogleSheetWebhookUrl,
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

/**
 * Bidirectional sync for studio Users across IndexedDB, Zustand AuthStore, and Supabase Cloud DB.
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

    let allUsers = Array.from(mergedMap.values());

    // 2. Sync with Supabase Cloud public.users if configured
    if (getSupabaseConfig().isConfigured) {
      try {
        const [remoteUsers, tombstones] = await Promise.all([
          fetchUsersFromSupabase(),
          fetchDeletionTombstones(),
        ]);

        const deletedUserIds = new Set(Object.keys(tombstones.users || {}));
        const remoteIds = new Set(remoteUsers.map((u) => u.id));
        const known = loadKnownCloudIds();
        const knownUserIds = new Set(known.users);

        // Remove any deleted users locally
        allUsers = allUsers.filter((u) => {
          if (deletedUserIds.has(u.id)) return false;
          if (knownUserIds.has(u.id) && !remoteIds.has(u.id)) return false;
          return true;
        });

        const freshMap = new Map<string, User>();
        allUsers.forEach((u) => freshMap.set(u.id, u));

        const localOnlyUsers = allUsers.filter((u) => !remoteIds.has(u.id) && !deletedUserIds.has(u.id));
        if (localOnlyUsers.length > 0) {
          await pushAllUsersToSupabase(localOnlyUsers).catch(() => {});
        }

        remoteUsers.forEach((ru) => {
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
      } catch (err) {
        console.warn('Supabase users sync warning:', err);
      }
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
 * Automatically hydrates and synchronizes all Zustand stores from IndexedDB, Supabase Cloud,
 * and live Google Sheet. Handles multi-device additions, edits, AND deletions cleanly without
 * resurrecting deleted items.
 */
export async function hydrateStoresFromDatabase(): Promise<void> {
  if (isHydrating) return;
  isHydrating = true;

  try {
    // Sync team users across IndexedDB + Supabase first
    await syncUsersWithDatabase();

    const db = await openDatabase();

    // 1. Hydrate Leads from IndexedDB
    if (db) {
      const dbLeads = await getAllLeadsFromDb();
      if (dbLeads && dbLeads.length > 0) {
        const currentLeads = useLeadStore.getState().leads;
        const mergedMap = new Map<string, Lead>();
        currentLeads.forEach((l) => mergedMap.set(l.id, l));
        dbLeads.forEach((l) => {
          const ex = mergedMap.get(l.id);
          if (!ex || new Date(l.updatedAt || 0).getTime() >= new Date(ex.updatedAt || 0).getTime()) {
            mergedMap.set(l.id, l);
          }
        });
        useLeadStore.setState({ leads: Array.from(mergedMap.values()) });
      } else {
        const currentLeads = useLeadStore.getState().leads;
        if (currentLeads.length > 0) await saveLeadsToDb(currentLeads);
      }

      // 2. Hydrate Follow-ups
      const dbFollowUps = await getAllFollowUpsFromDb();
      if (dbFollowUps && dbFollowUps.length > 0) {
        const currentFu = useFollowUpStore.getState().followUps;
        const mergedMap = new Map<string, FollowUp>();
        currentFu.forEach((f) => mergedMap.set(f.id, f));
        dbFollowUps.forEach((f) => mergedMap.set(f.id, f));
        useFollowUpStore.setState({ followUps: Array.from(mergedMap.values()) });
      } else {
        const currentFu = useFollowUpStore.getState().followUps;
        if (currentFu.length > 0) await saveFollowUpsToDb(currentFu);
      }

      // 3. Hydrate Projects (60-day execution & daily work logs)
      const dbProjects = await getAllProjectsFromDb();
      if (dbProjects && dbProjects.length > 0) {
        const currentProj = useProjectStore.getState().projects;
        const mergedMap = new Map<string, Project>();
        currentProj.forEach((p) => mergedMap.set(p.id, p));
        dbProjects.forEach((p) => mergedMap.set(p.id, p));
        useProjectStore.setState({ projects: Array.from(mergedMap.values()) });
      } else {
        const currentProj = useProjectStore.getState().projects;
        if (currentProj.length > 0) await saveProjectsToDb(currentProj);
      }

      // 4. Hydrate Activities
      const dbActivities = await getAllActivitiesFromDb();
      if (dbActivities && dbActivities.length > 0) {
        const currentActs = useLeadStore.getState().activities;
        const mergedMap = new Map<string, Activity>();
        currentActs.forEach((a) => mergedMap.set(a.id, a));
        dbActivities.forEach((a) => mergedMap.set(a.id, a));
        useLeadStore.setState({ activities: Array.from(mergedMap.values()) });
      } else {
        const currentActs = useLeadStore.getState().activities;
        if (currentActs.length > 0) await saveActivitiesToDb(currentActs);
      }

      // 5. Hydrate Quotations
      const dbQuotes = await getAllQuotationsFromDb();
      if (dbQuotes && dbQuotes.length > 0) {
        const currentQuotes = useQuotationStore.getState().quotations;
        const mergedMap = new Map<string, Quotation>();
        currentQuotes.forEach((q) => mergedMap.set(q.id, q));
        dbQuotes.forEach((q) => mergedMap.set(q.id, q));
        useQuotationStore.setState({ quotations: Array.from(mergedMap.values()) });
      } else {
        const currentQuotes = useQuotationStore.getState().quotations;
        if (currentQuotes.length > 0) await saveQuotationsToDb(currentQuotes);
      }

      // 6. Hydrate Audit Logs
      const dbLogs = await getAllAuditLogsFromDb();
      if (dbLogs && dbLogs.length > 0) {
        const currentLogs = useAuditStore.getState().logs;
        const mergedMap = new Map<string, AuditLog>();
        currentLogs.forEach((l) => mergedMap.set(l.id, l));
        dbLogs.forEach((l) => mergedMap.set(l.id, l));
        useAuditStore.setState({ logs: Array.from(mergedMap.values()) });
      } else {
        const currentLogs = useAuditStore.getState().logs;
        if (currentLogs.length > 0) await saveAuditLogsToDb(currentLogs);
      }
    }

    // 7. Full Bidirectional Supabase Cloud Sync (Tombstone-aware across all logins & devices)
    if (getSupabaseConfig().isConfigured) {
      try {
        const [
          tombstones,
          localWebhook,
          remoteWebhook,
          remoteLeads,
          remoteActivities,
          remoteFollowUps,
          remoteQuotes,
          remoteProjects,
          remoteAuditLogs,
        ] = await Promise.all([
          fetchDeletionTombstones(),
          Promise.resolve(getGoogleSheetWebhookUrl()),
          fetchGoogleSheetWebhookFromSupabase(),
          fetchLeadsFromSupabase(),
          fetchActivitiesFromSupabase(),
          fetchFollowUpsFromSupabase(),
          fetchQuotationsFromSupabase(),
          fetchProjectsFromSupabase(),
          fetchAuditLogsFromSupabase(),
        ]);

        // 7a. Sync Google Sheet Webhook URL across devices
        if (!localWebhook && remoteWebhook && typeof window !== 'undefined') {
          try {
            localStorage.setItem(WEBHOOK_STORAGE_KEY, remoteWebhook);
          } catch {}
        } else if (localWebhook && !remoteWebhook) {
          await saveGoogleSheetWebhookToSupabase(localWebhook).catch(() => {});
        }

        const known = loadKnownCloudIds();
        const knownLeadIds = new Set(known.leads);
        const knownFuIds = new Set(known.follow_ups);

        const deletedLeadIds = tombstones.leads || {};
        const deletedFuIds = tombstones.follow_ups || {};

        // 7b. Leads (respect tombstones + cloud deletions!)
        const remoteLeadIds = new Set(remoteLeads.map((l) => l.id));
        const currentLeads = useLeadStore.getState().leads;

        const survivingLocalLeads = currentLeads.filter((l) => {
          const delTime = deletedLeadIds[l.id];
          if (delTime) {
            const localUpd = new Date(l.updatedAt || 0).getTime();
            if (localUpd <= new Date(delTime).getTime()) {
              deleteLeadFromDb(l.id).catch(() => {});
              return false;
            }
          }
          // If it was previously synced from cloud and is now gone from cloud, respect remote deletion
          if (knownLeadIds.has(l.id) && !remoteLeadIds.has(l.id)) {
            deleteLeadFromDb(l.id).catch(() => {});
            return false;
          }
          return true;
        });

        const localOnlyLeads = survivingLocalLeads.filter((l) => !remoteLeadIds.has(l.id));
        for (const localLead of localOnlyLeads) {
          const res = await pushLeadToSupabaseDetailed(localLead).catch(() => ({ success: false }));
          if (res.success && 'resolvedLeadCode' in res && res.resolvedLeadCode) {
            localLead.leadCode = res.resolvedLeadCode;
          }
        }

        const mergedLeadMap = new Map<string, Lead>();
        survivingLocalLeads.forEach((l) => mergedLeadMap.set(l.id, l));
        remoteLeads.forEach((rl) => {
          const existing = mergedLeadMap.get(rl.id);
          if (!existing || new Date(rl.updatedAt || 0).getTime() >= new Date(existing.updatedAt || 0).getTime()) {
            mergedLeadMap.set(rl.id, rl);
          }
        });
        const allLeads = Array.from(mergedLeadMap.values()).sort(
          (a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime()
        );
        useLeadStore.setState({ leads: allLeads });
        await saveLeadsToDb(allLeads);

        const validLeadIds = new Set(allLeads.map((l) => l.id));

        // 7c. Activities
        const remoteActIds = new Set(remoteActivities.map((a) => a.id));
        const currentActivities = useLeadStore
          .getState()
          .activities.filter((a) => validLeadIds.has(a.leadId));
        for (const act of currentActivities) {
          if (!remoteActIds.has(act.id)) {
            await pushActivityToSupabase(act).catch(() => {});
          }
        }
        const mergedActMap = new Map<string, Activity>();
        currentActivities.forEach((a) => mergedActMap.set(a.id, a));
        remoteActivities.forEach((a) => {
          if (validLeadIds.has(a.leadId)) mergedActMap.set(a.id, a);
        });
        const allActivities = Array.from(mergedActMap.values()).sort(
          (a, b) => new Date(b.timestamp || 0).getTime() - new Date(a.timestamp || 0).getTime()
        );
        useLeadStore.setState({ activities: allActivities });
        await saveActivitiesToDb(allActivities);

        // 7d. Follow-ups (respect tombstones + deleted parent leads)
        const remoteFuIds = new Set(remoteFollowUps.map((f) => f.id));
        const currentFollowUps = useFollowUpStore.getState().followUps.filter((f) => {
          if (!validLeadIds.has(f.leadId)) {
            deleteFollowUpFromDb(f.id).catch(() => {});
            return false;
          }
          if (deletedFuIds[f.id]) {
            deleteFollowUpFromDb(f.id).catch(() => {});
            return false;
          }
          if (knownFuIds.has(f.id) && !remoteFuIds.has(f.id)) {
            deleteFollowUpFromDb(f.id).catch(() => {});
            return false;
          }
          return true;
        });

        for (const fu of currentFollowUps) {
          if (!remoteFuIds.has(fu.id)) {
            await pushFollowUpToSupabase(fu).catch(() => {});
          }
        }
        const mergedFuMap = new Map<string, FollowUp>();
        currentFollowUps.forEach((f) => mergedFuMap.set(f.id, f));
        remoteFollowUps.forEach((f) => {
          if (!deletedFuIds[f.id] && validLeadIds.has(f.leadId)) {
            mergedFuMap.set(f.id, f);
          }
        });
        const allFollowUps = Array.from(mergedFuMap.values());
        useFollowUpStore.setState({ followUps: allFollowUps });
        await saveFollowUpsToDb(allFollowUps);

        // 7e. Quotations
        const remoteQuoteIds = new Set(remoteQuotes.map((q) => q.id));
        const currentQuotes = useQuotationStore
          .getState()
          .quotations.filter((q) => validLeadIds.has(q.leadId));
        for (const q of currentQuotes) {
          if (!remoteQuoteIds.has(q.id)) {
            await pushQuotationToSupabase(q).catch(() => {});
          }
        }
        const mergedQuoteMap = new Map<string, Quotation>();
        currentQuotes.forEach((q) => mergedQuoteMap.set(q.id, q));
        remoteQuotes.forEach((q) => mergedQuoteMap.set(q.id, q));
        const allQuotes = Array.from(mergedQuoteMap.values());
        useQuotationStore.setState({ quotations: allQuotes });
        await saveQuotationsToDb(allQuotes);

        // 7f. Projects (60-day execution + daily work logs)
        const remoteProjIds = new Set(remoteProjects.map((p) => p.id));
        const currentProjects = useProjectStore
          .getState()
          .projects.filter((p) => validLeadIds.has(p.leadId));
        for (const p of currentProjects) {
          if (!remoteProjIds.has(p.id)) {
            await pushProjectToSupabase(p).catch(() => {});
          }
        }
        const mergedProjMap = new Map<string, Project>();
        currentProjects.forEach((p) => mergedProjMap.set(p.id, p));
        remoteProjects.forEach((p) => mergedProjMap.set(p.id, p));
        const allProjects = Array.from(mergedProjMap.values());
        useProjectStore.setState({ projects: allProjects });
        await saveProjectsToDb(allProjects);

        // 7g. Audit Logs (Backend persistence for Admin Logs)
        const localLogs = useAuditStore.getState().logs;
        const mergedLogMap = new Map<string, AuditLog>();
        localLogs.forEach((l) => mergedLogMap.set(l.id, l));
        remoteAuditLogs.forEach((l) => mergedLogMap.set(l.id, l));
        const allLogs = Array.from(mergedLogMap.values())
          .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
          .slice(0, 500);
        useAuditStore.setState({ logs: allLogs });
        await saveAuditLogsToDb(allLogs);
        if (allLogs.length > remoteAuditLogs.length) {
          await pushAuditLogsToSupabase(allLogs).catch(() => {});
        }

        // Persist known cloud IDs so future deletes propagate cleanly across all devices
        saveKnownCloudIds({
          leads: allLeads.map((l) => l.id),
          follow_ups: allFollowUps.map((f) => f.id),
          users: useAuthStore.getState().users.map((u) => u.id),
        });
      } catch (sbErr) {
        console.warn('Supabase auto-sync bypassed:', sbErr);
      }
    }

    // 8. Live Google Sheet Auto-Sync (Optional shared reads if public rows exist)
    try {
      const sheetData = await fetchGoogleSheetLive();
      if (sheetData && sheetData.success && sheetData.leads.length > 0) {
        const currentLeads = useLeadStore.getState().leads;
        const mergedMap = new Map<string, Lead>();
        currentLeads.forEach((l) => mergedMap.set(l.id, l));
        sheetData.leads.forEach((sl) => mergedMap.set(sl.id, sl));
        const allLeads = Array.from(mergedMap.values());
        useLeadStore.setState({ leads: allLeads, lastSheetSync: sheetData.syncTimestamp });
        await saveLeadsToDb(allLeads);

        if (sheetData.followUps && sheetData.followUps.length > 0) {
          const currentFu = useFollowUpStore.getState().followUps;
          const mergedFuMap = new Map<string, FollowUp>();
          currentFu.forEach((f) => mergedFuMap.set(f.id, f));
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
 * Starts live WebSocket Supabase Realtime listener so any INSERT, UPDATE, or DELETE
 * reflects immediately across ALL active logins and devices.
 */
export function startRealtimeCloudSync(): () => void {
  if (!getSupabaseConfig().isConfigured) return () => {};

  return subscribeToSupabaseRealtime({
    onLeadChange: (payload) => {
      if (payload.eventType === 'DELETE') {
        const deletedId = payload.old?.id;
        if (!deletedId) return;
        useLeadStore.setState((state) => ({
          leads: state.leads.filter((l) => l.id !== deletedId),
          activities: state.activities.filter((a) => a.leadId !== deletedId),
        }));
        useFollowUpStore.setState((state) => ({
          followUps: state.followUps.filter((f) => f.leadId !== deletedId),
        }));
        deleteLeadFromDb(deletedId).catch(() => {});
        const known = loadKnownCloudIds();
        saveKnownCloudIds({
          ...known,
          leads: known.leads.filter((id) => id !== deletedId),
        });
      } else if (payload.new) {
        const lead = mapRowToLead(payload.new);
        useLeadStore.setState((state) => {
          const exists = state.leads.some((l) => l.id === lead.id);
          const next = exists
            ? state.leads.map((l) => (l.id === lead.id ? lead : l))
            : [lead, ...state.leads];
          saveLeadsToDb(next).catch(() => {});
          return { leads: next };
        });
      }
    },

    onFollowUpChange: (payload) => {
      if (payload.eventType === 'DELETE') {
        const deletedId = payload.old?.id;
        if (!deletedId) return;
        useFollowUpStore.setState((state) => ({
          followUps: state.followUps.filter((f) => f.id !== deletedId),
        }));
        deleteFollowUpFromDb(deletedId).catch(() => {});
      } else if (payload.new) {
        const fu = mapRowToFollowUp(payload.new);
        useFollowUpStore.setState((state) => {
          const exists = state.followUps.some((f) => f.id === fu.id);
          const next = exists
            ? state.followUps.map((f) => (f.id === fu.id ? fu : f))
            : [fu, ...state.followUps];
          saveFollowUpsToDb(next).catch(() => {});
          return { followUps: next };
        });
      }
    },

    onActivityChange: (payload) => {
      if (payload.eventType === 'DELETE') {
        const deletedId = payload.old?.id;
        if (!deletedId) return;
        useLeadStore.setState((state) => ({
          activities: state.activities.filter((a) => a.id !== deletedId),
        }));
      } else if (payload.new) {
        const act = mapRowToActivity(payload.new);
        useLeadStore.setState((state) => {
          const exists = state.activities.some((a) => a.id === act.id);
          const next = exists
            ? state.activities.map((a) => (a.id === act.id ? act : a))
            : [act, ...state.activities];
          saveActivitiesToDb(next).catch(() => {});
          return { activities: next };
        });
      }
    },

    onQuotationChange: (payload) => {
      if (payload.eventType === 'DELETE') {
        const deletedId = payload.old?.id;
        if (!deletedId) return;
        useQuotationStore.setState((state) => ({
          quotations: state.quotations.filter((q) => q.id !== deletedId),
        }));
      } else if (payload.new) {
        const q = mapRowToQuotation(payload.new);
        useQuotationStore.setState((state) => {
          const exists = state.quotations.some((item) => item.id === q.id);
          const next = exists
            ? state.quotations.map((item) => (item.id === q.id ? q : item))
            : [q, ...state.quotations];
          saveQuotationsToDb(next).catch(() => {});
          return { quotations: next };
        });
      }
    },

    onProjectChange: (payload) => {
      if (payload.eventType === 'DELETE') {
        const deletedId = payload.old?.id;
        if (!deletedId) return;
        useProjectStore.setState((state) => ({
          projects: state.projects.filter((p) => p.id !== deletedId),
        }));
      } else if (payload.new) {
        const p = mapRowToProject(payload.new);
        useProjectStore.setState((state) => {
          const exists = state.projects.some((item) => item.id === p.id);
          const next = exists
            ? state.projects.map((item) => (item.id === p.id ? p : item))
            : [p, ...state.projects];
          saveProjectsToDb(next).catch(() => {});
          return { projects: next };
        });
      }
    },

    onUserChange: (payload) => {
      if (payload.eventType === 'DELETE') {
        const deletedId = payload.old?.id;
        if (!deletedId || isSystemUserId(deletedId)) return;
        useAuthStore.setState((state) => ({
          users: state.users.filter((u) => u.id !== deletedId),
        }));
        deleteUserFromDb(deletedId).catch(() => {});
        return;
      }

      const row = payload.new;
      if (!row?.id) return;

      // Real-time Audit Log sync
      if (row.id === 'sys-audit-logs' && Array.isArray(row.permissions?.logs)) {
        useAuditStore.setState({ logs: row.permissions.logs });
        saveAuditLogsToDb(row.permissions.logs).catch(() => {});
        return;
      }

      // Real-time Deletion Tombstone sync across devices
      if (row.id === 'sys-deleted-ids' && row.permissions) {
        const delLeads = new Set(Object.keys(row.permissions.leads || {}));
        const delFus = new Set(Object.keys(row.permissions.follow_ups || {}));
        const delUsers = new Set(Object.keys(row.permissions.users || {}));

        if (delLeads.size > 0) {
          useLeadStore.setState((s) => ({
            leads: s.leads.filter((l) => !delLeads.has(l.id)),
            activities: s.activities.filter((a) => !delLeads.has(a.leadId)),
          }));
          delLeads.forEach((id) => deleteLeadFromDb(id).catch(() => {}));
        }
        if (delFus.size > 0) {
          useFollowUpStore.setState((s) => ({
            followUps: s.followUps.filter((f) => !delFus.has(f.id)),
          }));
          delFus.forEach((id) => deleteFollowUpFromDb(id).catch(() => {}));
        }
        if (delUsers.size > 0) {
          useAuthStore.setState((s) => ({
            users: s.users.filter((u) => !delUsers.has(u.id)),
          }));
          delUsers.forEach((id) => deleteUserFromDb(id).catch(() => {}));
        }
        return;
      }

      if (isSystemUserId(row.id)) return;

      const user = mapRowToUser(row);
      useAuthStore.setState((state) => {
        const exists = state.users.some((u) => u.id === user.id);
        const nextUsers = exists
          ? state.users.map((u) => (u.id === user.id ? user : u))
          : [...state.users, user];
        const nextCurrent =
          state.isAuthenticated && state.currentUser.id === user.id
            ? { ...user, currentSessionId: state.activeSessionId || user.currentSessionId }
            : state.currentUser;
        saveUsersToDb(nextUsers).catch(() => {});
        return { users: nextUsers, currentUser: nextCurrent };
      });
    },
  });
}

/**
 * Restores complete database from a JSON backup file and immediately updates
 * in-memory Zustand stores so all leads, follow-ups, and projects appear without reload.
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

  // 1. Save to persistent IndexedDB
  await importFullDatabaseDump(dump);

  // 2. Immediately update in-memory stores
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
    await pushAllUsersToSupabase(dump.users).catch(() => {});
  }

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
