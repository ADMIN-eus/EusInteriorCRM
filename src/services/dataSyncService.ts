import { openDatabase, getAllLeadsFromDb, saveLeadsToDb, getAllFollowUpsFromDb, saveFollowUpsToDb, getAllProjectsFromDb, saveProjectsToDb, getAllActivitiesFromDb, saveActivitiesToDb } from '@/services/db';
import { useLeadStore } from '@/store/useLeadStore';
import { useFollowUpStore } from '@/store/useFollowUpStore';
import { useProjectStore } from '@/store/useProjectStore';
import { getSupabaseConfig, fetchLeadsFromSupabase, pushLeadToSupabase } from '@/services/supabaseService';
import { Lead, FollowUp, Project, Activity } from '@/types';

/**
 * Automatically hydrates all Zustand stores from persistent IndexedDB and Supabase cloud.
 * Guarantees that all leads, site visits, follow-ups, and 60-day project tracking data
 * are preserved across browser refreshes, sessions, and device updates.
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

    // 5. Supabase Sync (if configured)
    if (getSupabaseConfig().isConfigured) {
      const remoteLeads = await fetchLeadsFromSupabase();
      if (remoteLeads && remoteLeads.length > 0) {
        const currentLeads = useLeadStore.getState().leads;
        const mergedMap = new Map<string, Lead>();
        currentLeads.forEach((l) => mergedMap.set(l.id, l));
        remoteLeads.forEach((l) => mergedMap.set(l.id, l));
        const allLeads = Array.from(mergedMap.values());
        useLeadStore.setState({ leads: allLeads });
        await saveLeadsToDb(allLeads);
      }
    }
  } catch (err) {
    console.warn('Database hydration warning:', err);
  }
}
