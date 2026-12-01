import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { FollowUp, FollowUpStatus, StageId } from '@/types';
import { SEED_FOLLOWUPS } from '@/data/seed';
import { formatISO } from 'date-fns';
import { pushFollowUpToSupabase, deleteFollowUpFromSupabase, pushLeadToSupabase } from '@/services/supabaseService';
import { pushFollowUpToMongo, deleteFollowUpFromMongo } from '@/services/mongoService';
import {
  saveFollowUpToDb,
  saveFollowUpsToDb,
  deleteFollowUpFromDb,
  clearAllFollowUpsFromDb,
} from '@/services/db';
import { pushUpdateToGoogleSheet } from '@/services/googleSheetService';
import { useLeadStore } from '@/store/useLeadStore';
import { getStageConfig } from '@/lib/pipeline';
import { auditLog } from '@/store/useAuditStore';

export interface CompleteFollowUpData {
  completedBy?: string;          // userId
  completedByName?: string;      // user's name
  outcomeSummary?: string;      // what was discussed / outcome
  sentimentScore?: FollowUp['sentimentScore'];
  stageAtCompletion?: StageId;  // lead's current stage
  visitAttendeeId?: string;
  visitAttendeeName?: string;
  visitFeedback?: string;
  clientFeedback?: string;
  siteObservations?: string;
  measurementsTaken?: boolean;
  nextVisitAction?: string;
}

export interface RescheduleData {
  newDate: string;
  newTime?: string;
  reason?: string;
  rescheduledBy?: string;
  rescheduledByName?: string;
}

interface FollowUpState {
  followUps: FollowUp[];
  addFollowUp: (followUp: Omit<FollowUp, 'id'>) => FollowUp;
  completeFollowUp: (id: string, data?: CompleteFollowUpData) => void;
  rescheduleFollowUp: (id: string, newDate: string, newTime?: string, reason?: string) => void;
  deleteFollowUp: (id: string) => void;
  getFollowUpsForLead: (leadId: string) => FollowUp[];
  getFollowUpHistory: (leadId: string) => FollowUp[];
  importFollowUps: (newFollowUps: FollowUp[], options?: { replace?: boolean }) => void;
  resetData: () => void;
}

export const useFollowUpStore = create<FollowUpState>()(
  persist(
    (set, get) => ({
      followUps: SEED_FOLLOWUPS,

      addFollowUp: (data) => {
        const now = formatISO(new Date());
        const newFu: FollowUp = {
          ...data,
          id: `fu-${Date.now()}`,
          createdAt: data.createdAt || now,
        };
        set((state) => ({
          followUps: [newFu, ...state.followUps],
        }));
        saveFollowUpToDb(newFu).catch(() => {});
        pushFollowUpToMongo(newFu).catch(() => {});
        const parentLead = useLeadStore.getState().getLeadById(data.leadId);
        pushFollowUpToSupabase(newFu)
          .then((ok) => {
            if (!ok && parentLead) {
              pushLeadToSupabase(parentLead).then((leadOk) => {
                if (leadOk) pushFollowUpToSupabase(newFu).catch(() => {});
              }).catch(() => {});
            }
          })
          .catch(() => {});

        // Background sync to Google Sheet / Excel
        const lead = useLeadStore.getState().getLeadById(data.leadId);
        if (lead) {
          auditLog({
            action: 'create',
            category: 'followup',
            severity: 'info',
            title: `Follow-up Scheduled: ${lead.name}`,
            description: `Scheduled ${data.type === 'site_visit' ? 'Site Visit / Measurement' : 'Client Touchpoint'} on ${data.dueDate} (${data.time || 'General'}) for ${lead.name}. Note: ${data.note || 'None'}.`,
            targetId: lead.id,
            targetName: lead.name,
            metadata: newFu,
          });

          pushUpdateToGoogleSheet({
            action: 'update',
            leadId: lead.leadCode,
            clientName: lead.name,
            phone: lead.phone,
            projectType: lead.propertyType,
            possession: lead.expectedPossessionDate,
            location: lead.locality,
            budget: `${(lead.budget / 100000).toFixed(1)} Lakhs`,
            priority: lead.temperature === 'hot' ? 'High' : 'Medium',
            status: getStageConfig(lead.stage).name,
            leadType: lead.source || 'Meta Ads',
            notes: lead.requirementsNotes,
            followUpStage: data.type === 'site_visit' ? 'Site Visit / Measurement' : data.type === 'quote_followup' ? 'Quotation Follow-up' : 'Call Follow-up',
            outcome: 'Scheduled',
            nextActionDate: data.dueDate,
            summary: data.note || 'Follow-up scheduled',
          }).catch(() => {});
        }

        return newFu;
      },

      completeFollowUp: (id, data) => {
        const now = formatISO(new Date());
        set((state) => ({
          followUps: state.followUps.map((f) => {
            if (f.id !== id) return f;
            return {
              ...f,
              status: 'done' as const,
              completedAt: now,
              // Store who completed it and at what stage
              completedBy: data?.completedBy || f.assignedTo,
              completedByName: data?.completedByName || '',
              outcomeSummary: data?.outcomeSummary || '',
              sentimentScore: data?.sentimentScore,
              stageAtCompletion: data?.stageAtCompletion,
              visitAttendeeId: data?.visitAttendeeId || f.visitAttendeeId,
              visitAttendeeName: data?.visitAttendeeName || f.visitAttendeeName,
              visitFeedback: data?.visitFeedback || f.visitFeedback,
              clientFeedback: data?.clientFeedback || f.clientFeedback,
              siteObservations: data?.siteObservations || f.siteObservations,
              measurementsTaken: data?.measurementsTaken !== undefined ? data.measurementsTaken : f.measurementsTaken,
              nextVisitAction: data?.nextVisitAction || f.nextVisitAction,
            };
          }),
        }));
        const updated = get().followUps.find((f) => f.id === id);
        if (updated) {
          saveFollowUpToDb(updated).catch(() => {});
          pushFollowUpToSupabase(updated).catch(() => {});
          pushFollowUpToMongo(updated).catch(() => {});
          const lead = useLeadStore.getState().getLeadById(updated.leadId);
          if (lead) {
            auditLog({
              action: 'update',
              category: 'followup',
              severity: 'success',
              title: `Follow-up Completed: ${lead.name}`,
              description: `${data?.completedByName || 'Agent'} completed touchpoint for ${lead.name}. Summary: ${data?.outcomeSummary || 'Done'}.`,
              targetId: lead.id,
              targetName: lead.name,
              actorId: data?.completedBy,
              actorName: data?.completedByName,
              metadata: { followUpId: id, outcome: data?.outcomeSummary },
            });

            pushUpdateToGoogleSheet({
              action: 'update',
              leadId: lead.leadCode,
              clientName: lead.name,
              phone: lead.phone,
              projectType: lead.propertyType,
              possession: lead.expectedPossessionDate,
              location: lead.locality,
              budget: `${(lead.budget / 100000).toFixed(1)} Lakhs`,
              priority: lead.temperature === 'hot' ? 'High' : 'Medium',
              status: getStageConfig(data?.stageAtCompletion || lead.stage).name,
              leadType: lead.source || 'Meta Ads',
              notes: lead.requirementsNotes,
              followUpStage: updated.type === 'site_visit' ? 'Site Visit / Measurement' : 'Client Touchpoint',
              outcome: data?.outcomeSummary || 'Completed',
              nextActionDate: '',
              summary: data?.outcomeSummary || updated.note || 'Interaction completed',
            }).catch(() => {});
          }
        }
      },

      rescheduleFollowUp: (id, newDate, newTime, reason) => {
        set((state) => ({
          followUps: state.followUps.map((f) => {
            if (f.id !== id) return f;
            return {
              ...f,
              dueDate: newDate,
              time: newTime || f.time,
              status: 'rescheduled' as const,
              rescheduledCount: (f.rescheduledCount || 0) + 1,
              rescheduleReason: reason || f.rescheduleReason,
            };
          }),
        }));
        const updated = get().followUps.find((f) => f.id === id);
        if (updated) {
          saveFollowUpToDb(updated).catch(() => {});
          pushFollowUpToSupabase(updated).catch(() => {});
          pushFollowUpToMongo(updated).catch(() => {});
          const lead = useLeadStore.getState().getLeadById(updated.leadId);
          if (lead) {
            auditLog({
              action: 'update',
              category: 'followup',
              severity: 'warning',
              title: `Follow-up Rescheduled: ${lead.name}`,
              description: `Rescheduled follow-up for ${lead.name} to ${newDate}${newTime ? ` at ${newTime}` : ''}. Reason: ${reason || 'Client request'}.`,
              targetId: lead.id,
              targetName: lead.name,
              metadata: { followUpId: id, newDate, newTime, reason },
            });

            pushUpdateToGoogleSheet({
              action: 'update',
              leadId: lead.leadCode,
              clientName: lead.name,
              phone: lead.phone,
              projectType: lead.propertyType,
              possession: lead.expectedPossessionDate,
              location: lead.locality,
              budget: `${(lead.budget / 100000).toFixed(1)} Lakhs`,
              priority: lead.temperature === 'hot' ? 'High' : 'Medium',
              status: getStageConfig(lead.stage).name,
              leadType: lead.source || 'Meta Ads',
              notes: lead.requirementsNotes,
              followUpStage: 'Rescheduled Touchpoint',
              outcome: reason || 'Rescheduled',
              nextActionDate: newDate,
              summary: reason ? `Rescheduled to ${newDate}: ${reason}` : `Rescheduled to ${newDate}`,
            }).catch(() => {});
          }
        }
      },

      deleteFollowUp: (id) => {
        const target = get().followUps.find((f) => f.id === id);
        if (target) {
          auditLog({
            action: 'delete',
            category: 'followup',
            severity: 'warning',
            title: `Follow-up Removed`,
            description: `Deleted ${target.type} follow-up scheduled for ${target.dueDate} (Note: ${target.note || 'None'}).`,
            targetId: target.leadId,
            metadata: target,
          });
        }
        set((state) => ({
          followUps: state.followUps.filter((f) => f.id !== id),
        }));
        deleteFollowUpFromDb(id).catch(() => {});
        deleteFollowUpFromSupabase(id).catch(() => {});
        deleteFollowUpFromMongo(id).catch(() => {});
      },

      getFollowUpsForLead: (leadId) => {
        return get().followUps.filter((f) => f.leadId === leadId);
      },

      // Get FULL follow-up history for a lead (all statuses, sorted newest first)
      getFollowUpHistory: (leadId) => {
        return get()
          .followUps.filter((f) => f.leadId === leadId)
          .sort((a, b) => {
            // Completed/done first by completedAt, then pending by dueDate
            const dateA = a.completedAt || a.dueDate;
            const dateB = b.completedAt || b.dueDate;
            return dateB.localeCompare(dateA);
          });
      },

      importFollowUps: (newFollowUps, options = { replace: false }) => {
        set((state) => {
          if (options.replace) {
            saveFollowUpsToDb(newFollowUps).catch(() => {});
            return { followUps: newFollowUps };
          }
          const existingIds = new Set(state.followUps.map((f) => f.id));
          const toAdd = newFollowUps.filter((f) => !existingIds.has(f.id));
          const combined = [...toAdd, ...state.followUps];
          saveFollowUpsToDb(combined).catch(() => {});
          return { followUps: combined };
        });
      },

      resetData: () => {
        clearAllFollowUpsFromDb().catch(() => {});
        set({ followUps: [] });
      },
    }),
    {
      name: 'eus_followup_storage',
      version: 6,
      migrate: (persistedState: any, version: number) => {
        if (!persistedState || version < 6) {
          return {
            ...persistedState,
            followUps: [],
          };
        }
        return persistedState;
      },
    }
  )
);
