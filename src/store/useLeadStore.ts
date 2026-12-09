import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { Lead, Activity, StageId, LeadFilters } from '@/types';
import { SEED_LEADS } from '@/data/seed';
import { getPhaseForStage, getStageConfig } from '@/lib/pipeline';
import { formatIndianPhoneInput } from '@/lib/utils';
import { formatISO } from 'date-fns';
import {
  fetchGoogleSheetLive,
  pushUpdateToGoogleSheet,
  GoogleSheetSyncResult,
} from '@/services/googleSheetService';
import {
  pushLeadToMongo,
  pushAllToMongo,
  deleteLeadFromMongo,
  deleteLeadsFromMongo,
  clearLeadsInMongo,
  pushActivityToMongo,
} from '@/services/mongoService';
import { toast } from 'sonner';
import {
  saveLeadToDb,
  saveLeadsToDb,
  deleteLeadFromDb,
  deleteLeadsFromDb,
  clearAllLeadsFromDb,
  saveActivityToDb,
  clearAllActivitiesFromDb,
  getAllLeadsFromDb,
  getAllActivitiesFromDb,
} from '@/services/db';
import { useFollowUpStore } from '@/store/useFollowUpStore';
import { auditLog } from '@/store/useAuditStore';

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

const initialActivities: Activity[] = [];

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
  bulkAssignLeads: (ids: string[], targetUserId: string, actorName?: string, targetUserName?: string) => number;
  deleteLead: (id: string) => void;
  deleteLeads: (ids: string[]) => void;
  clearAllLeads: () => void;
  changeLeadStage: (
    id: string,
    newStage: StageId,
    actor: { id: string; name: string },
    stageData?: Record<string, any>
  ) => void;
  addActivity: (
    leadId: string,
    activity: Omit<Activity, 'id' | 'leadId' | 'timestamp'>,
    options?: { skipCloudSync?: boolean }
  ) => void;
  getActivitiesForLead: (leadId: string) => Activity[];
  syncWithGoogleSheet: (sheetId?: string) => Promise<GoogleSheetSyncResult>;
  importSheetLeads: (newLeads: Lead[], options?: { replace?: boolean }) => void;
  resetData: () => void;
  purgeAllPipelineData: () => void;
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
        const existingMaxNum = get().leads.reduce((max, l) => {
          const match = l.leadCode?.match(/^EUS-(\d+)/);
          const num = match ? parseInt(match[1], 10) : 0;
          return num > max ? num : max;
        }, 2400);
        const nextNumber = existingMaxNum + 1;
        const leadCode = `EUS-${nextNumber}`;
        const now = formatISO(new Date());
        const phase = getPhaseForStage(newLeadData.stage);

        const normalizedPhone = formatIndianPhoneInput(newLeadData.phone) || newLeadData.phone;
        const normalizedWhatsapp = newLeadData.whatsappNumber
          ? formatIndianPhoneInput(newLeadData.whatsappNumber) || newLeadData.whatsappNumber
          : undefined;

        const newLead: Lead = {
          ...newLeadData,
          phone: normalizedPhone,
          ...(normalizedWhatsapp ? { whatsappNumber: normalizedWhatsapp } : {}),
          id: `lead-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
          leadCode,
          phase,
          createdAt: now,
          updatedAt: now,
          lastActivityAt: now,
        };

        set((state) => ({
          leads: [newLead, ...state.leads],
        }));

        // Log creation activity locally first
        get().addActivity(
          newLead.id,
          {
            type: 'note',
            userId: newLeadData.assignedTo,
            userName: 'System',
            remark: `Lead created from ${newLead.source} with budget ₹${(newLead.budget / 100000).toFixed(1)}L.`,
          },
          { skipCloudSync: true }
        );

        // Background dispatch to Google Sheet Webhook if active
        pushUpdateToGoogleSheet({
          action: 'append',
          leadId: leadCode,
          dateReceived: newLead.createdAt ? newLead.createdAt.split('T')[0] : '',
          clientName: newLead.name,
          phone: newLead.phone,
          projectType: newLead.propertyType,
          possession: newLead.expectedPossessionDate,
          location: newLead.locality,
          budget: `${(newLead.budget / 100000).toFixed(1)} Lakhs`,
          priority: newLead.temperature === 'hot' ? 'High' : 'Medium',
          status: newLead.stage,
          leadType: newLead.source || 'Meta Ads',
          notes: newLead.requirementsNotes,
          followUpStage: 'New Lead',
          outcome: 'Pending Outreach',
          nextActionDate: '',
          summary: newLead.requirementsNotes,
        }).catch(() => {});

        // Save immediately to persistent IndexedDB database
        saveLeadToDb(newLead).catch(() => {});

        // Audit Trail: Record lead creation for Admin
        auditLog({
          action: 'create',
          category: 'lead',
          severity: 'success',
          title: `New Lead Created: ${newLead.name}`,
          description: `Added client ${newLead.name} (${newLead.propertyType}, ₹${(newLead.budget / 100000).toFixed(1)}L, ${newLead.locality}) via ${newLead.source}.`,
          targetId: newLead.id,
          targetName: newLead.name,
          metadata: {
            leadCode: newLead.leadCode,
            phone: newLead.phone,
            budget: newLead.budget,
            source: newLead.source,
            propertyType: newLead.propertyType,
          },
        });

        // Push parent lead + activities directly to MongoDB Atlas
        pushLeadToMongo(newLead)
          .then(async (res) => {
            if (res.ok) {
              const leadActs = get().activities.filter((a) => a.leadId === newLead.id);
              for (const act of leadActs) {
                await pushActivityToMongo(act).catch(() => {});
              }
            } else if (typeof window !== 'undefined' && typeof document !== 'undefined') {
              toast.error('MongoDB Cloud Save Issue', {
                description: res.error || 'Lead saved locally, but could not sync to MongoDB Atlas right now.',
              });
            }
          })
          .catch((err) => {
            console.error(`[useLeadStore] Error pushing lead to MongoDB:`, err);
          });

        return newLead;
      },

      updateLead: (id: string, updates: Partial<Lead>, actorName = 'User') => {
        const now = formatISO(new Date());
        const normalizedUpdates: Partial<Lead> = { ...updates };
        if (typeof updates.phone === 'string') {
          normalizedUpdates.phone = formatIndianPhoneInput(updates.phone) || updates.phone;
        }
        if (typeof updates.whatsappNumber === 'string' && updates.whatsappNumber.trim()) {
          normalizedUpdates.whatsappNumber =
            formatIndianPhoneInput(updates.whatsappNumber) || updates.whatsappNumber;
        }
        set((state) => ({
          leads: state.leads.map((l) => {
            if (l.id !== id) return l;
            const updated = { ...l, ...normalizedUpdates, updatedAt: now, lastActivityAt: now };
            if (normalizedUpdates.stage && normalizedUpdates.stage !== l.stage) {
              updated.phase = getPhaseForStage(normalizedUpdates.stage);
            }
            return updated;
          }),
        }));

        // Background dispatch to Database, Google Sheet Webhook & MongoDB
        const targetLead = get().leads.find((l) => l.id === id);
        if (targetLead) {
          saveLeadToDb(targetLead).catch(() => {});

          // Audit Trail: Record lead updates
          auditLog({
            action: 'update',
            category: 'lead',
            severity: 'info',
            title: `Lead Updated: ${targetLead.name}`,
            description: `${actorName} updated lead fields (${Object.keys(updates).join(', ')}) for ${targetLead.name} (${targetLead.leadCode}).`,
            targetId: targetLead.id,
            targetName: targetLead.name,
            metadata: updates,
          });

          pushUpdateToGoogleSheet({
            action: 'update',
            leadId: targetLead.leadCode,
            dateReceived: targetLead.createdAt ? targetLead.createdAt.split('T')[0] : '',
            clientName: targetLead.name,
            phone: targetLead.phone,
            projectType: targetLead.propertyType,
            possession: targetLead.expectedPossessionDate,
            location: targetLead.locality,
            budget: `${(targetLead.budget / 100000).toFixed(1)} Lakhs`,
            priority: targetLead.temperature === 'hot' ? 'High' : targetLead.temperature === 'cold' ? 'Low' : 'Medium',
            status: updates.stage || targetLead.stage,
            leadType: targetLead.source || 'Meta Ads',
            notes: updates.requirementsNotes || targetLead.requirementsNotes,
          }).catch(() => {});

          pushLeadToMongo(targetLead).catch(() => {});
        }
      },

      bulkAssignLeads: (ids: string[], targetUserId: string, actorName = 'Admin', targetUserName = 'Team Member') => {
        if (!ids.length || !targetUserId) return 0;
        const idSet = new Set(ids);
        const now = formatISO(new Date());
        const updatedList: Lead[] = [];

        set((state) => ({
          leads: state.leads.map((l) => {
            if (!idSet.has(l.id)) return l;
            const next = { ...l, assignedTo: targetUserId, updatedAt: now };
            updatedList.push(next);
            return next;
          }),
        }));

        if (updatedList.length > 0) {
          saveLeadsToDb(get().leads).catch(() => {});
          pushAllToMongo({ leads: updatedList }).catch(() => {});
          auditLog({
            action: 'update',
            category: 'lead',
            severity: 'info',
            title: `Bulk Assigned ${updatedList.length} Leads to ${targetUserName}`,
            description: `${actorName} assigned ${updatedList.length} lead(s) to ${targetUserName}.`,
            metadata: { count: updatedList.length, targetUserId, leadIds: ids.slice(0, 50) },
          });
        }

        return updatedList.length;
      },

      deleteLead: (id: string) => {
        const target = get().leads.find((l) => l.id === id);
        if (target) {
          // Audit Trail: Prominent delete record with full lead snapshot
          auditLog({
            action: 'delete',
            category: 'lead',
            severity: 'danger',
            title: `Lead Deleted: ${target.name} (${target.leadCode})`,
            description: `Permanently removed client ${target.name} (Phone: ${target.phone}, Budget: ₹${(target.budget / 100000).toFixed(1)}L, ${target.propertyType}, ${target.locality}) from system database.`,
            targetId: target.id,
            targetName: target.name,
            metadata: target,
          });
        }

        set((state) => ({
          leads: state.leads.filter((l) => l.id !== id),
          activities: state.activities.filter((a) => a.leadId !== id),
        }));
        deleteLeadFromDb(id).catch(() => {});
        deleteLeadFromMongo(id).catch(() => {});
      },

      deleteLeads: (ids: string[]) => {
        const idSet = new Set(ids);
        const deletedTargets = get().leads.filter((l) => idSet.has(l.id));

        auditLog({
          action: 'delete',
          category: 'lead',
          severity: 'danger',
          title: `Batch Delete: ${ids.length} Leads Removed`,
          description: `Deleted ${ids.length} leads: ${deletedTargets.map((l) => `${l.name} (${l.leadCode})`).slice(0, 5).join(', ')}${ids.length > 5 ? '...' : ''}.`,
          metadata: { deletedCount: ids.length, deletedIds: ids, deletedLeads: deletedTargets },
        });

        set((state) => ({
          leads: state.leads.filter((l) => !idSet.has(l.id)),
          activities: state.activities.filter((a) => !idSet.has(a.leadId)),
        }));
        deleteLeadsFromDb(ids).catch(() => {});
        deleteLeadsFromMongo(ids).catch(() => {});
      },

      clearAllLeads: () => {
        const currentLeads = get().leads;
        auditLog({
          action: 'delete',
          category: 'system',
          severity: 'danger',
          title: `EMERGENCY PURGE: All ${currentLeads.length} Leads Cleared`,
          description: `All lead records and follow-ups were cleared from the CRM database.`,
          metadata: { previousLeadCount: currentLeads.length },
        });

        set({
          leads: [],
          activities: [],
          sheetLeadsCount: 0,
        });
        useFollowUpStore.getState().resetData();
        clearAllLeadsFromDb().catch(() => {});
        clearAllActivitiesFromDb().catch(() => {});
        clearLeadsInMongo().catch(() => {});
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

        // Audit Trail: Record stage progression
        auditLog({
          action: 'update',
          category: 'lead',
          severity: newStage === 'lost' ? 'warning' : newStage === 'booking_token' ? 'success' : 'info',
          title: `Stage Change: ${lead.name} -> ${newStageConfig.name}`,
          description: `${actor.name} moved ${lead.name} (${lead.leadCode}) from ${oldStageConfig.name} to ${newStageConfig.name}. ${remark}`,
          targetId: lead.id,
          targetName: lead.name,
          actorId: actor.id,
          actorName: actor.name,
          metadata: { oldStage: lead.stage, newStage, stageData },
        });

        // Background dispatch to Google Sheet Webhook
        pushUpdateToGoogleSheet({
          action: 'update',
          leadId: lead.leadCode,
          dateReceived: lead.createdAt ? lead.createdAt.split('T')[0] : '',
          clientName: lead.name,
          phone: lead.phone,
          projectType: lead.propertyType,
          possession: lead.expectedPossessionDate,
          location: lead.locality,
          budget: `${(lead.budget / 100000).toFixed(1)} Lakhs`,
          priority: lead.temperature === 'hot' ? 'High' : 'Medium',
          status: newStageConfig.name,
          leadType: lead.source || 'Meta Ads',
          notes: stageData?.lostReason || stageData?.notes || lead.requirementsNotes,
          followUpStage: newStage === 'site_visit_scheduled' ? 'Site Visit / Measurement' : newStageConfig.name,
          outcome: newStage === 'site_visit_scheduled' ? 'Site Visit Scheduled' : `Advanced to ${newStageConfig.name}`,
          nextActionDate: stageData?.siteVisitDate || '',
          summary: remark,
        }).catch(() => {});

        const updatedLead = get().leads.find((l) => l.id === id);
        if (updatedLead) {
          saveLeadToDb(updatedLead).catch(() => {});
          pushLeadToMongo(updatedLead).catch(() => {});
        }
      },

      addActivity: (leadId, activityData, options) => {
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

        saveActivityToDb(newActivity).catch(() => {});
        if (!options?.skipCloudSync) {
          pushActivityToMongo(newActivity).catch(() => {});
        }
      },

      getActivitiesForLead: (leadId: string) => {
        return get().activities.filter((a) => a.leadId === leadId);
      },

      importSheetLeads: (newLeads, options = { replace: false }) => {
        set((state) => {
          if (options.replace) {
            saveLeadsToDb(newLeads).catch(() => {});
            return { leads: newLeads };
          }
          const existingIds = new Set(state.leads.map((l) => l.id));
          const existingPhones = new Set(
            state.leads.map((l) => l.phone.replace(/[^0-9]/g, '').slice(-10)).filter(Boolean)
          );

          const toAdd = newLeads.filter((l) => {
            const p = l.phone.replace(/[^0-9]/g, '').slice(-10);
            return !existingIds.has(l.id) && (!p || !existingPhones.has(p));
          });

          const combined = [...toAdd, ...state.leads];
          saveLeadsToDb(combined).catch(() => {});
          return {
            leads: combined,
          };
        });
      },

      syncWithGoogleSheet: async (sheetId) => {
        set({ isSheetSyncing: true, sheetError: null });
        try {
          const result = await fetchGoogleSheetLive(sheetId);
          if (result.success) {
            if (result.leads.length > 0) {
              get().importSheetLeads(result.leads, { replace: false });
              useFollowUpStore.getState().importFollowUps(result.followUps, { replace: false });
            }
            auditLog({
              action: 'sync',
              category: 'system',
              severity: 'info',
              title: 'Google Sheet Synchronized',
              description: `Synchronized ${result.leads.length} leads and ${result.followUps.length} follow-ups from Google Sheet ${sheetId}.`,
              metadata: { leadsCount: result.leads.length, followUpsCount: result.followUps.length },
            });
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
          leads: [],
          activities: [],
          filters: initialFilters,
          isSheetSyncing: false,
          lastSheetSync: null,
          sheetError: null,
          sheetLeadsCount: 0,
        });
      },

      purgeAllPipelineData: () => {
        set({
          leads: [],
          activities: [],
          filters: initialFilters,
          isSheetSyncing: false,
          lastSheetSync: null,
          sheetError: null,
          sheetLeadsCount: 0,
        });
        useFollowUpStore.getState().resetData();
        clearAllLeadsFromDb().catch(() => {});
        clearAllActivitiesFromDb().catch(() => {});
        // Clear local storage entries
        try {
          localStorage.removeItem('eus_lead_storage');
          localStorage.removeItem('eus_followup_storage');
          localStorage.removeItem('eus_quotation_storage');
          localStorage.removeItem('eus_project_storage');
          localStorage.removeItem('eus_notification_storage');
        } catch (_) {}
      },
    }),
    {
      name: 'eus_lead_storage',
      version: 5,
      migrate: (persistedState: any, version: number) => {
        if (!persistedState || version < 5) {
          return {
            ...persistedState,
            leads: [],
            activities: [],
            sheetLeadsCount: 0,
          };
        }
        return persistedState;
      },
    }
  )
);
