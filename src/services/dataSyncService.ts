import {
  openDatabase,
  getAllLeadsFromDb,
  saveLeadsToDb,
  getAllFollowUpsFromDb,
  saveFollowUpsToDb,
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
} from '@/services/supabaseService';
import {
  pullAllFromMongo,
  pushAllToMongo,
  fetchUsersFromMongo,
  pushAllUsersToMongo,
  saveWebhookUrlToMongo,
} from '@/services/mongoService';
import {
  fetchGoogleSheetLive,
  pushUpdateToGoogleSheet,
  getGoogleSheetWebhookUrl,
  WEBHOOK_STORAGE_KEY,
} from '@/services/googleSheetService';
import { Lead, FollowUp, Project, Activity, Quotation, AuditLog, User } from '@/types';

/**
 * Bidirectional sync for studio Users across IndexedDB, Zustand AuthStore, MongoDB, and Supabase DB.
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

    // 2. Sync with MongoDB Atlas /api/mongo
    try {
      const mongoUsers = await fetchUsersFromMongo();
      const mongoIds = new Set(mongoUsers.map((u) => u.id));
      const missingInMongo = allUsers.filter((u) => !mongoIds.has(u.id));
      if (missingInMongo.length > 0) {
        await pushAllUsersToMongo(missingInMongo).catch(() => false);
      }
      mongoUsers.forEach((mu) => {
        const existing = mergedMap.get(mu.id);
        mergedMap.set(mu.id, existing ? { ...existing, ...mu } : mu);
      });
      allUsers = Array.from(mergedMap.values());
    } catch {}

    // 3. Sync with Supabase Cloud public.users if configured
    if (getSupabaseConfig().isConfigured) {
      try {
        const remoteUsers = await fetchUsersFromSupabase();
        const remoteIds = new Set(remoteUsers.map((u) => u.id));
        const localOnlyUsers = allUsers.filter((u) => !remoteIds.has(u.id));

        if (localOnlyUsers.length > 0) {
          await pushAllUsersToSupabase(localOnlyUsers).catch(() => {});
        }

        remoteUsers.forEach((ru) => {
          const existing = mergedMap.get(ru.id);
          if (existing) {
            mergedMap.set(ru.id, {
              ...existing,
              ...ru,
              username: ru.username || existing.username,
              password: ru.password || existing.password,
              permissions: ru.permissions || existing.permissions,
            });
          } else {
            mergedMap.set(ru.id, ru);
          }
        });

        allUsers = Array.from(mergedMap.values());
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
 * Automatically hydrates all Zustand stores from persistent IndexedDB, Supabase cloud,
 * and live Google Sheet. Guarantees that all leads, site visits, follow-ups, and
 * 60-day project tracking data are preserved across browser refreshes, sessions, and device updates.
 */
export async function hydrateStoresFromDatabase(): Promise<void> {
  try {
    // Sync team users across IndexedDB + Supabase first
    await syncUsersWithDatabase();

    const db = await openDatabase();
    if (!db) return;

    // 1. Hydrate Leads
    const dbLeads = await getAllLeadsFromDb();
    if (dbLeads && dbLeads.length > 0) {
      const currentLeads = useLeadStore.getState().leads;
      const mergedMap = new Map<string, Lead>();
      currentLeads.forEach((l) => mergedMap.set(l.id, l));
      dbLeads.forEach((l) => mergedMap.set(l.id, l));
      useLeadStore.setState({ leads: Array.from(mergedMap.values()) });
    } else {
      const currentLeads = useLeadStore.getState().leads;
      if (currentLeads.length > 0) {
        await saveLeadsToDb(currentLeads);
      }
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
      if (currentFu.length > 0) {
        await saveFollowUpsToDb(currentFu);
      }
    }

    // 3. Hydrate Projects (60-day turnkey projects & ongoing daily work logs)
    const dbProjects = await getAllProjectsFromDb();
    if (dbProjects && dbProjects.length > 0) {
      const currentProj = useProjectStore.getState().projects;
      const mergedMap = new Map<string, Project>();
      currentProj.forEach((p) => mergedMap.set(p.id, p));
      dbProjects.forEach((p) => mergedMap.set(p.id, p));
      useProjectStore.setState({ projects: Array.from(mergedMap.values()) });
    } else {
      const currentProj = useProjectStore.getState().projects;
      if (currentProj.length > 0) {
        await saveProjectsToDb(currentProj);
      }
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
      if (currentActs.length > 0) {
        await saveActivitiesToDb(currentActs);
      }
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
      if (currentQuotes.length > 0) {
        await saveQuotationsToDb(currentQuotes);
      }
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
      if (currentLogs.length > 0) {
        await saveAuditLogsToDb(currentLogs);
      }
    }

    // 7. Full Bidirectional Supabase Sync (Leads, Activities, Follow-ups, Quotations, Projects & Webhook URL)
    if (getSupabaseConfig().isConfigured) {
      try {
        // 7a. Sync Google Sheet Webhook URL across devices via Supabase
        const localWebhook = getGoogleSheetWebhookUrl();
        const remoteWebhook = await fetchGoogleSheetWebhookFromSupabase();
        if (!localWebhook && remoteWebhook && typeof window !== 'undefined') {
          try {
            localStorage.setItem(WEBHOOK_STORAGE_KEY, remoteWebhook);
          } catch {}
        } else if (localWebhook && !remoteWebhook) {
          await saveGoogleSheetWebhookToSupabase(localWebhook).catch(() => {});
        }

        // 7b. Bidirectional Leads Sync
        const remoteLeads = await fetchLeadsFromSupabase();
        const remoteLeadIds = new Set(remoteLeads.map((l) => l.id));
        const currentLeads = useLeadStore.getState().leads;
        const localOnlyLeads = currentLeads.filter((l) => !remoteLeadIds.has(l.id));

        // Upload any local-only leads to Supabase FIRST so child tables never hit FK errors
        for (const localLead of localOnlyLeads) {
          const res = await pushLeadToSupabaseDetailed(localLead).catch(() => ({ success: false }));
          if (res.success && 'resolvedLeadCode' in res && res.resolvedLeadCode) {
            localLead.leadCode = res.resolvedLeadCode;
          }
        }

        // Merge remote + local leads cleanly
        const mergedLeadMap = new Map<string, Lead>();
        currentLeads.forEach((l) => mergedLeadMap.set(l.id, l));
        remoteLeads.forEach((rl) => {
          const existing = mergedLeadMap.get(rl.id);
          if (!existing || new Date(rl.updatedAt || 0).getTime() >= new Date(existing.updatedAt || 0).getTime()) {
            mergedLeadMap.set(rl.id, rl);
          }
        });
        const allLeads = Array.from(mergedLeadMap.values());
        useLeadStore.setState({ leads: allLeads });
        await saveLeadsToDb(allLeads);

        const validLeadIds = new Set(allLeads.map((l) => l.id));

        // 7c. Bidirectional Activities Sync
        const remoteActivities = await fetchActivitiesFromSupabase();
        const remoteActIds = new Set(remoteActivities.map((a) => a.id));
        const currentActivities = useLeadStore.getState().activities;
        for (const act of currentActivities) {
          if (!remoteActIds.has(act.id) && validLeadIds.has(act.leadId)) {
            await pushActivityToSupabase(act).catch(() => {});
          }
        }
        const mergedActMap = new Map<string, Activity>();
        currentActivities.forEach((a) => mergedActMap.set(a.id, a));
        remoteActivities.forEach((a) => mergedActMap.set(a.id, a));
        const allActivities = Array.from(mergedActMap.values());
        useLeadStore.setState({ activities: allActivities });
        await saveActivitiesToDb(allActivities);

        // 7d. Bidirectional Follow-Ups Sync
        const remoteFollowUps = await fetchFollowUpsFromSupabase();
        const remoteFuIds = new Set(remoteFollowUps.map((f) => f.id));
        const currentFollowUps = useFollowUpStore.getState().followUps;
        for (const fu of currentFollowUps) {
          if (!remoteFuIds.has(fu.id) && validLeadIds.has(fu.leadId)) {
            await pushFollowUpToSupabase(fu).catch(() => {});
          }
        }
        const mergedFuMap = new Map<string, FollowUp>();
        currentFollowUps.forEach((f) => mergedFuMap.set(f.id, f));
        remoteFollowUps.forEach((f) => mergedFuMap.set(f.id, f));
        const allFollowUps = Array.from(mergedFuMap.values());
        useFollowUpStore.setState({ followUps: allFollowUps });
        await saveFollowUpsToDb(allFollowUps);

        // 7e. Bidirectional Quotations Sync
        const remoteQuotes = await fetchQuotationsFromSupabase();
        const remoteQuoteIds = new Set(remoteQuotes.map((q) => q.id));
        const currentQuotes = useQuotationStore.getState().quotations;
        for (const q of currentQuotes) {
          if (!remoteQuoteIds.has(q.id) && validLeadIds.has(q.leadId)) {
            await pushQuotationToSupabase(q).catch(() => {});
          }
        }
        const mergedQuoteMap = new Map<string, Quotation>();
        currentQuotes.forEach((q) => mergedQuoteMap.set(q.id, q));
        remoteQuotes.forEach((q) => mergedQuoteMap.set(q.id, q));
        const allQuotes = Array.from(mergedQuoteMap.values());
        useQuotationStore.setState({ quotations: allQuotes });
        await saveQuotationsToDb(allQuotes);

        // 7f. Bidirectional Projects Sync
        const remoteProjects = await fetchProjectsFromSupabase();
        const remoteProjIds = new Set(remoteProjects.map((p) => p.id));
        const currentProjects = useProjectStore.getState().projects;
        for (const p of currentProjects) {
          if (!remoteProjIds.has(p.id) && validLeadIds.has(p.leadId)) {
            await pushProjectToSupabase(p).catch(() => {});
          }
        }
        const mergedProjMap = new Map<string, Project>();
        currentProjects.forEach((p) => mergedProjMap.set(p.id, p));
        remoteProjects.forEach((p) => mergedProjMap.set(p.id, p));
        const allProjects = Array.from(mergedProjMap.values());
        useProjectStore.setState({ projects: allProjects });
        await saveProjectsToDb(allProjects);
      } catch (sbErr) {
        console.warn('Supabase auto-sync bypassed:', sbErr);
      }
    }

    // 7.5 Full Bidirectional MongoDB Sync (Primary Cloud Store: Users, Leads, Activities, Follow-ups, Quotations, Execution Projects, Audit Logs)
    try {
      const mongoData = await pullAllFromMongo();
      if (mongoData) {
        // Sync Google Sheet Webhook URL from MongoDB app_settings if missing locally
        const localWebhook = getGoogleSheetWebhookUrl();
        const remoteWebhookDoc = (mongoData.app_settings || []).find((s) => s.id === 'google_sheet_webhook');
        const remoteWebhook = remoteWebhookDoc?.googleSheetWebhookUrl || '';
        if (!localWebhook && remoteWebhook && typeof window !== 'undefined') {
          try {
            localStorage.setItem(WEBHOOK_STORAGE_KEY, remoteWebhook);
          } catch {}
        } else if (localWebhook && !remoteWebhook) {
          await saveWebhookUrlToMongo(localWebhook).catch(() => {});
        }

        // Merge Users
        if (mongoData.users?.length) {
          const mapU = new Map<string, User>();
          useAuthStore.getState().users.forEach((u) => mapU.set(u.id, u));
          mongoData.users.forEach((u) => {
            const ex = mapU.get(u.id);
            mapU.set(u.id, ex ? { ...ex, ...u } : u);
          });
          const mergedUsers = Array.from(mapU.values());
          useAuthStore.setState({ users: mergedUsers });
          await saveUsersToDb(mergedUsers);
        }

        // Merge Leads
        if (mongoData.leads?.length) {
          const mapL = new Map<string, Lead>();
          useLeadStore.getState().leads.forEach((l) => mapL.set(l.id, l));
          mongoData.leads.forEach((rl) => {
            const ex = mapL.get(rl.id);
            if (!ex || new Date(rl.updatedAt || 0).getTime() >= new Date(ex.updatedAt || 0).getTime()) {
              mapL.set(rl.id, rl);
            }
          });
          const mergedLeads = Array.from(mapL.values());
          useLeadStore.setState({ leads: mergedLeads });
          await saveLeadsToDb(mergedLeads);
        }

        // Merge Activities
        if (mongoData.activities?.length) {
          const mapA = new Map<string, Activity>();
          useLeadStore.getState().activities.forEach((a) => mapA.set(a.id, a));
          mongoData.activities.forEach((a) => mapA.set(a.id, a));
          const mergedActs = Array.from(mapA.values());
          useLeadStore.setState({ activities: mergedActs });
          await saveActivitiesToDb(mergedActs);
        }

        // Merge Follow-ups
        if (mongoData.follow_ups?.length) {
          const mapF = new Map<string, FollowUp>();
          useFollowUpStore.getState().followUps.forEach((f) => mapF.set(f.id, f));
          mongoData.follow_ups.forEach((f) => mapF.set(f.id, f));
          const mergedFu = Array.from(mapF.values());
          useFollowUpStore.setState({ followUps: mergedFu });
          await saveFollowUpsToDb(mergedFu);
        }

        // Merge Quotations
        if (mongoData.quotations?.length) {
          const mapQ = new Map<string, Quotation>();
          useQuotationStore.getState().quotations.forEach((q) => mapQ.set(q.id, q));
          mongoData.quotations.forEach((q) => mapQ.set(q.id, q));
          const mergedQuotes = Array.from(mapQ.values());
          useQuotationStore.setState({ quotations: mergedQuotes });
          await saveQuotationsToDb(mergedQuotes);
        }

        // Merge Execution Projects
        if (mongoData.projects?.length) {
          const mapP = new Map<string, Project>();
          useProjectStore.getState().projects.forEach((p) => mapP.set(p.id, p));
          mongoData.projects.forEach((p) => mapP.set(p.id, p));
          const mergedProjs = Array.from(mapP.values());
          useProjectStore.setState({ projects: mergedProjs });
          await saveProjectsToDb(mergedProjs);
        }

        // Merge Audit Logs
        if (mongoData.audit_logs?.length) {
          const mapLog = new Map<string, AuditLog>();
          useAuditStore.getState().logs.forEach((l) => mapLog.set(l.id, l));
          mongoData.audit_logs.forEach((l) => mapLog.set(l.id, l));
          const mergedLogs = Array.from(mapLog.values())
            .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
            .slice(0, 1000);
          useAuditStore.setState({ logs: mergedLogs });
          await saveAuditLogsToDb(mergedLogs);
        }

        // Push any local-only items back up to MongoDB so both devices & MongoDB stay 100% synced
        await pushAllToMongo({
          users: useAuthStore.getState().users,
          leads: useLeadStore.getState().leads,
          activities: useLeadStore.getState().activities,
          follow_ups: useFollowUpStore.getState().followUps,
          quotations: useQuotationStore.getState().quotations,
          projects: useProjectStore.getState().projects,
          audit_logs: useAuditStore.getState().logs,
        }).catch(() => {});
      }
    } catch (mongoErr) {
      console.warn('MongoDB auto-sync bypassed:', mongoErr);
    }

    // 8. Live Google Sheet Auto-Sync (Loads shared leads from connected Google Sheet on any device)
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
  }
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

  // Also sync restored backup up to MongoDB Cloud immediately
  await pushAllToMongo({
    users: useAuthStore.getState().users,
    leads: useLeadStore.getState().leads,
    activities: useLeadStore.getState().activities,
    follow_ups: useFollowUpStore.getState().followUps,
    quotations: useQuotationStore.getState().quotations,
    projects: useProjectStore.getState().projects,
    audit_logs: useAuditStore.getState().logs,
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
