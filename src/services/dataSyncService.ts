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
  importFullDatabaseDump,
  exportFullDatabaseDump,
  DatabaseDump,
} from '@/services/db';
import { useLeadStore } from '@/store/useLeadStore';
import { useFollowUpStore } from '@/store/useFollowUpStore';
import { useProjectStore } from '@/store/useProjectStore';
import { useQuotationStore } from '@/store/useQuotationStore';
import { useAuditStore, auditLog } from '@/store/useAuditStore';
import { getSupabaseConfig, fetchLeadsFromSupabase, pushLeadToSupabase } from '@/services/supabaseService';
import { fetchGoogleSheetLive, pushUpdateToGoogleSheet } from '@/services/googleSheetService';
import { Lead, FollowUp, Project, Activity, Quotation, AuditLog } from '@/types';

/**
 * Automatically hydrates all Zustand stores from persistent IndexedDB, Supabase cloud,
 * and live Google Sheet. Guarantees that all leads, site visits, follow-ups, and
 * 60-day project tracking data are preserved across browser refreshes, sessions, and device updates.
 */
export async function hydrateStoresFromDatabase(): Promise<void> {
  try {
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

    // 7. Supabase Sync (if configured)
    if (getSupabaseConfig().isConfigured) {
      try {
        const remoteLeads = await fetchLeadsFromSupabase();
        if (remoteLeads && remoteLeads.length > 0) {
          const currentLeads = useLeadStore.getState().leads;
          const mergedMap = new Map<string, Lead>();
          currentLeads.forEach((l) => mergedMap.set(l.id, l));
          remoteLeads.forEach((l) => mergedMap.set(l.id, l));
          const allLeads = Array.from(mergedMap.values());
          useLeadStore.setState({ leads: allLeads });
          await saveLeadsToDb(allLeads);
        } else {
          // Supabase is empty: backup any current local leads to Supabase
          const currentLeads = useLeadStore.getState().leads;
          if (currentLeads.length > 0) {
            for (const l of currentLeads) {
              await pushLeadToSupabase(l).catch(() => {});
            }
          }
        }
      } catch (sbErr) {
        console.warn('Supabase auto-sync bypassed:', sbErr);
      }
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
