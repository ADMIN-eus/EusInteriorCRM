import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { FollowUp, FollowUpStatus, StageId } from '@/types';
import { SEED_FOLLOWUPS } from '@/data/seed';
import { formatISO } from 'date-fns';
import { pushFollowUpToSupabase } from '@/services/supabaseService';

export interface CompleteFollowUpData {
  completedBy: string;          // userId
  completedByName: string;      // user's name
  outcomeSummary?: string;      // what was discussed / outcome
  sentimentScore?: FollowUp['sentimentScore'];
  stageAtCompletion?: StageId;  // lead's current stage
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
        pushFollowUpToSupabase(newFu).catch(() => {});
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
            };
          }),
        }));
        const updated = get().followUps.find((f) => f.id === id);
        if (updated) pushFollowUpToSupabase(updated).catch(() => {});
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
        if (updated) pushFollowUpToSupabase(updated).catch(() => {});
      },

      deleteFollowUp: (id) => {
        set((state) => ({
          followUps: state.followUps.filter((f) => f.id !== id),
        }));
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
          // Keep locally-created follow-ups (fu- prefix) that are done/rescheduled (they have tracking data)
          const localCompleted = state.followUps.filter(
            (f) => f.id.startsWith('fu-') && (f.status === 'done' || f.outcomeSummary)
          );
          const cleanExisting = state.followUps.filter((f) => !f.id.startsWith('fu-') && !f.leadId.startsWith('lead-'));
          if (options.replace) {
            const sheetFollowUps = newFollowUps.filter((f) => !f.id.startsWith('fu-') && !f.leadId.startsWith('lead-'));
            return { followUps: [...localCompleted, ...sheetFollowUps] };
          }
          const existingIds = new Set(cleanExisting.map((f) => f.id));
          const toAdd = newFollowUps.filter((f) => !existingIds.has(f.id) && !f.id.startsWith('fu-') && !f.leadId.startsWith('lead-'));
          return { followUps: [...localCompleted, ...toAdd, ...cleanExisting] };
        });
      },

      resetData: () => set({ followUps: SEED_FOLLOWUPS }),
    }),
    {
      name: 'eus_followup_storage',
      version: 3,
      migrate: (persistedState: any, version: number) => {
        if (!persistedState || version < 3) {
          // v3: adds tracking fields. Keep any completed follow-ups with data, reset rest.
          const existing = persistedState?.followUps || [];
          const completed = existing.filter((f: any) => f.status === 'done' && f.outcomeSummary);
          return {
            ...persistedState,
            followUps: [...completed, ...SEED_FOLLOWUPS],
          };
        }
        return persistedState;
      },
    }
  )
);
