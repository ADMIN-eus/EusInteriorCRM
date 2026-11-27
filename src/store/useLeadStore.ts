import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { Lead, Activity, StageId, LeadFilters } from '@/types';
import { SEED_LEADS } from '@/data/seed';
import { getPhaseForStage, getStageConfig } from '@/lib/pipeline';
import { formatISO } from 'date-fns';
import {
  fetchGoogleSheetLive,
  pushUpdateToGoogleSheet,
  GoogleSheetSyncResult,
} from '@/services/googleSheetService';
import {
  pushLeadToSupabase,
  deleteLeadFromSupabase,
  pushActivityToSupabase,
} from '@/services/supabaseService';
import { useFollowUpStore } from '@/store/useFollowUpStore';

const initialFilters: LeadFilters = {
  search: '',
  stage: 'all',
  phase: 'all',
  source: 'all',
  temperature: 'all',
  assignedTo: 'all',
  propertyType: 'all',
  sortBy: 'createdAt',
  sortOrder: 'desc',
  savedView: 'all',
};

const initialActivities: Activity[] = [
  {
    id: 'act-real-1',
    leadId: 'gs-lead-1',
    type: 'note',
    userId: 'user-4',
    userName: 'Anubhav',
    timestamp: '2026-10-19T10:30:00Z',
    remark: 'Client Akshay: Under-construction site in Pimple Saudagar. Planned site visit after Diwali for wall moulding scope.',
  },
  {
    id: 'act-real-2',
    leadId: 'gs-lead-4',
    type: 'site_visit',
    userId: 'user-3',
    userName: 'Satyam Raj',
    timestamp: '2026-10-19T14:15:00Z',
    outcome: 'Site Visit Fixed for 31st Oct',
    remark: 'Manoj savale: Travelling currently, site visit scheduled for 31st in Hinjawadi Phase 3 (Budget ~₹8 Lakhs).',
  },
  {
    id: 'act-real-3',
    leadId: 'gs-lead-5',
    type: 'quotation',
    userId: 'user-1',
    userName: 'Rahul Upadhyay',
    timestamp: '2026-10-20T11:00:00Z',
    outcome: 'BOQ Sent',
    remark: 'Sent detailed 2BHK BOQ estimation of ₹6,00,000 to Satyawan Bhosle. Client will review and visit office.',
  },
  {
    id: 'act-real-4',
    leadId: 'gs-lead-50',
    type: 'stage_change',
    userId: 'user-4',
    userName: 'Anubhav',
    timestamp: '2026-10-25T16:00:00Z',
    outcome: 'High Value Commercial Discovery',
    remark: 'Commercial / Office Space 7000 sq ft at Chaphekar Chowk Chinchwad. ₹50 Lakhs budget. Meeting post-Diwali.',
  },
];

interface LeadState {
  leads: Lead[];
  activities: Activity[];
  filters: LeadFilters;
  isSheetSyncing: boolean;
  lastSheetSync: string | null;
  sheetError: string | null;
  sheetLeadsCount: number;
  setFilters: (updates: Partial<LeadFilters>) => void;
  resetFilters: () => void;
  getLeadById: (id: string) => Lead | undefined;
  checkDuplicatePhone: (phone: string, excludeId?: string) => Lead | undefined;
  addLead: (lead: Omit<Lead, 'id' | 'leadCode' | 'createdAt' | 'updatedAt' | 'lastActivityAt' | 'phase'>) => Lead;
  updateLead: (id: string, updates: Partial<Lead>, actorName?: string) => void;
  deleteLead: (id: string) => void;
  changeLeadStage: (
    id: string,
    newStage: StageId,
    actor: { id: string; name: string },
    stageData?: Record<string, any>
  ) => void;
  addActivity: (leadId: string, activity: Omit<Activity, 'id' | 'leadId' | 'timestamp'>) => void;
  getActivitiesForLead: (leadId: string) => Activity[];
  syncWithGoogleSheet: (sheetId?: string) => Promise<GoogleSheetSyncResult>;
  importSheetLeads: (newLeads: Lead[], options?: { replace?: boolean }) => void;
  resetData: () => void;
}

export const useLeadStore = create<LeadState>()(
  persist(
    (set, get) => ({
      leads: SEED_LEADS,
      activities: initialActivities,
      filters: initialFilters,
      isSheetSyncing: false,
      lastSheetSync: null,
      sheetError: null,
      sheetLeadsCount: 0,

      setFilters: (updates) => {
        set((state) => ({
          filters: { ...state.filters, ...updates },
        }));
      },

      resetFilters: () => set({ filters: initialFilters }),

      getLeadById: (id: string) => {
        return get().leads.find((l) => l.id === id);
      },

      checkDuplicatePhone: (phone: string, excludeId?: string) => {
        const cleaned = phone.replace(/[^0-9]/g, '');
        if (!cleaned) return undefined;
        return get().leads.find((l) => {
          if (excludeId && l.id === excludeId) return false;
          const targetCleaned = l.phone.replace(/[^0-9]/g, '');
          return targetCleaned.endsWith(cleaned.slice(-10)) || cleaned.endsWith(targetCleaned.slice(-10));
        });
      },

      addLead: (newLeadData) => {
        const nextNumber = get().leads.length + 2401;
        const leadCode = `EUS-${nextNumber}`;
        const now = formatISO(new Date());
        const phase = getPhaseForStage(newLeadData.stage);

        const newLead: Lead = {
          ...newLeadData,
          id: `lead-${Date.now()}`,
          leadCode,
          phase,
          createdAt: now,
          updatedAt: now,
          lastActivityAt: now,
        };

        set((state) => ({
          leads: [newLead, ...state.leads],
        }));

        // Log creation activity
        get().addActivity(newLead.id, {
          type: 'note',
          userId: newLeadData.assignedTo,
          userName: 'System',
          remark: `Lead created from ${newLead.source} with budget ₹${(newLead.budget / 100000).toFixed(1)}L.`,
        });

        // Background dispatch to Google Sheet Webhook if active
        pushUpdateToGoogleSheet({
          action: 'append',
          leadId: leadCode,
          clientName: newLead.name,
          phone: newLead.phone,
          projectType: newLead.propertyType,
          location: newLead.locality,
          budget: `${(newLead.budget / 100000).toFixed(1)} Lakhs`,
          priority: newLead.temperature === 'hot' ? 'High' : 'Medium',
          status: newLead.stage,
          notes: newLead.requirementsNotes,
        }).catch(() => {});

        // Background dispatch to Supabase Cloud DB
        pushLeadToSupabase(newLead).catch(() => {});

        return newLead;
      },

      updateLead: (id: string, updates: Partial<Lead>, actorName = 'User') => {
        const now = formatISO(new Date());
        set((state) => ({
          leads: state.leads.map((l) => {
            if (l.id !== id) return l;
            const updated = { ...l, ...updates, updatedAt: now, lastActivityAt: now };
            if (updates.stage && updates.stage !== l.stage) {
              updated.phase = getPhaseForStage(updates.stage);
            }
            return updated;
          }),
        }));

        // Background dispatch to Google Sheet Webhook & Supabase
        const targetLead = get().leads.find((l) => l.id === id);
        if (targetLead) {
          pushUpdateToGoogleSheet({
            action: 'update',
            leadId: targetLead.leadCode,
            clientName: targetLead.name,
            phone: targetLead.phone,
            projectType: targetLead.propertyType,
            location: targetLead.locality,
            budget: `${(targetLead.budget / 100000).toFixed(1)} Lakhs`,
            priority: targetLead.temperature === 'hot' ? 'High' : targetLead.temperature === 'cold' ? 'Low' : 'Medium',
            status: updates.stage || targetLead.stage,
            notes: updates.requirementsNotes || targetLead.requirementsNotes,
          }).catch(() => {});

          pushLeadToSupabase(targetLead).catch(() => {});
        }
      },

      deleteLead: (id: string) => {
        set((state) => ({
          leads: state.leads.filter((l) => l.id !== id),
        }));
        deleteLeadFromSupabase(id).catch(() => {});
      },

      changeLeadStage: (id, newStage, actor, stageData) => {
        const lead = get().leads.find((l) => l.id === id);
        if (!lead) return;

        const oldStageConfig = getStageConfig(lead.stage);
        const newStageConfig = getStageConfig(newStage);
        const now = formatISO(new Date());

        const leadUpdates: Partial<Lead> = {
          stage: newStage,
          phase: getPhaseForStage(newStage),
          updatedAt: now,
          lastActivityAt: now,
          ...stageData,
        };

        // If moved to lost, update winProbability to 0
        if (newStage === 'lost') {
          leadUpdates.winProbability = 0;
        } else if (newStage === 'booking_token') {
          leadUpdates.winProbability = 100;
        }

        set((state) => ({
          leads: state.leads.map((l) => (l.id === id ? { ...l, ...leadUpdates } : l)),
        }));

        // Log stage change activity
        let remark = `Stage advanced from "${oldStageConfig.name}" to "${newStageConfig.name}"`;
        if (newStage === 'site_visit_scheduled' && stageData?.siteVisitDate) {
          remark += ` on ${stageData.siteVisitDate}`;
        } else if (newStage === 'booking_token' && stageData?.tokenAmount) {
          remark += ` with token advance of ₹${Number(stageData.tokenAmount).toLocaleString('en-IN')}`;
        } else if (newStage === 'lost' && stageData?.lostReason) {
          remark = `Lead closed lost. Reason: ${stageData.lostReason}. Note: ${stageData.lostNotes || 'None'}`;
        }

        get().addActivity(id, {
          type: 'stage_change',
          userId: actor.id,
          userName: actor.name,
          outcome: `Moved to ${newStageConfig.name}`,
          remark,
          metadata: stageData,
        });

        // Background dispatch to Google Sheet Webhook
        pushUpdateToGoogleSheet({
          action: 'update',
          leadId: lead.leadCode,
          clientName: lead.name,
          phone: lead.phone,
          projectType: lead.propertyType,
          location: lead.locality,
          budget: `${(lead.budget / 100000).toFixed(1)} Lakhs`,
          priority: lead.temperature === 'hot' ? 'High' : 'Medium',
          status: newStage,
          notes: stageData?.lostReason || stageData?.notes,
        }).catch(() => {});

        const updatedLead = get().leads.find((l) => l.id === id);
        if (updatedLead) {
          pushLeadToSupabase(updatedLead).catch(() => {});
        }
      },

      addActivity: (leadId, activityData) => {
        const newActivity: Activity = {
          ...activityData,
          id: `act-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
          leadId,
          timestamp: formatISO(new Date()),
        };

        set((state) => ({
          activities: [newActivity, ...state.activities],
          leads: state.leads.map((l) =>
            l.id === leadId
              ? { ...l, lastActivityAt: newActivity.timestamp, updatedAt: newActivity.timestamp }
              : l
          ),
        }));

        pushActivityToSupabase(newActivity).catch(() => {});
      },

      getActivitiesForLead: (leadId: string) => {
        return get().activities.filter((a) => a.leadId === leadId);
      },

      importSheetLeads: (newLeads, options = { replace: false }) => {
        set((state) => {
          const cleanExisting = state.leads.filter((l) => !l.id.startsWith('lead-'));
          if (options.replace) {
            return { leads: newLeads.filter((l) => !l.id.startsWith('lead-')) };
          }
          const existingIds = new Set(cleanExisting.map((l) => l.id));
          const existingPhones = new Set(
            cleanExisting.map((l) => l.phone.replace(/[^0-9]/g, '').slice(-10)).filter(Boolean)
          );

          const toAdd = newLeads.filter((l) => {
            if (l.id.startsWith('lead-')) return false;
            const p = l.phone.replace(/[^0-9]/g, '').slice(-10);
            return !existingIds.has(l.id) && (!p || !existingPhones.has(p));
          });

          return {
            leads: [...toAdd, ...cleanExisting],
          };
        });
      },

      syncWithGoogleSheet: async (sheetId) => {
        set({ isSheetSyncing: true, sheetError: null });
        try {
          const result = await fetchGoogleSheetLive(sheetId);
          if (result.success && result.leads.length > 0) {
            get().importSheetLeads(result.leads, { replace: true });
            useFollowUpStore.getState().importFollowUps(result.followUps, { replace: true });
            set({
              isSheetSyncing: false,
              lastSheetSync: result.syncTimestamp,
              sheetLeadsCount: result.totalRows,
              sheetError: null,
            });
          }
          return result;
        } catch (err: any) {
          set({ isSheetSyncing: false, sheetError: err.message || 'Sync failed' });
          throw err;
        }
      },

      resetData: () => {
        set({
          leads: SEED_LEADS,
          activities: initialActivities,
          filters: initialFilters,
          isSheetSyncing: false,
          lastSheetSync: null,
          sheetError: null,
          sheetLeadsCount: 0,
        });
      },
    }),
    {
      name: 'eus_lead_storage',
      version: 2,
      migrate: (persistedState: any, version: number) => {
        if (!persistedState || version < 2 || !persistedState.leads || persistedState.leads.some((l: any) => l.id?.startsWith('lead-'))) {
          return {
            ...persistedState,
            leads: SEED_LEADS,
            activities: initialActivities,
          };
        }
        return persistedState;
      },
    }
  )
);
