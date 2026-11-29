import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { Project, ProjectMilestone, PaymentScheduleItem, SiteUpdate } from '@/types';
import { SEED_PROJECTS } from '@/data/seed';
import { formatISO } from 'date-fns';
import { saveProjectToDb } from '@/services/db';

interface ProjectState {
  projects: Project[];
  addProject: (project: Project) => void;
  getProjectById: (id: string) => Project | undefined;
  getProjectByLeadId: (leadId: string) => Project | undefined;
  updateMilestoneStatus: (projectId: string, milestoneId: string, status: ProjectMilestone['status']) => void;
  recordPayment: (projectId: string, paymentId: string, details: Partial<PaymentScheduleItem>) => void;
  toggleChecklistItem: (projectId: string, checklistId: string) => void;
  addSiteUpdate: (projectId: string, update: Omit<SiteUpdate, 'id'>) => void;
  resetData: () => void;
}

export const useProjectStore = create<ProjectState>()(
  persist(
    (set, get) => ({
      projects: SEED_PROJECTS,

      addProject: (project) => {
        set((state) => ({
          projects: [project, ...state.projects],
        }));
        saveProjectToDb(project).catch(() => {});
      },

      getProjectById: (id) => {
        return get().projects.find((p) => p.id === id);
      },

      getProjectByLeadId: (leadId) => {
        return get().projects.find((p) => p.leadId === leadId);
      },

      updateMilestoneStatus: (projectId, milestoneId, status) => {
        const now = formatISO(new Date());
        set((state) => ({
          projects: state.projects.map((p) => {
            if (p.id !== projectId) return p;
            const updatedMilestones = p.milestones.map((m) =>
              m.id === milestoneId
                ? {
                  ...m,
                  status,
                  completedDate: status === 'completed' ? now : undefined,
                }
                : m
            );
            const completedCount = updatedMilestones.filter((m) => m.status === 'completed').length;
            const progressPercent = Math.round((completedCount / updatedMilestones.length) * 100);
            return {
              ...p,
              milestones: updatedMilestones,
              progressPercent,
            };
          }),
        }));
      },

      recordPayment: (projectId, paymentId, details) => {
        const now = formatISO(new Date());
        set((state) => ({
          projects: state.projects.map((p) => {
            if (p.id !== projectId) return p;
            const updatedPayments = p.payments.map((py) =>
              py.id === paymentId
                ? {
                  ...py,
                  ...details,
                  status: 'received' as const,
                  paidDate: details.paidDate || now,
                }
                : py
            );
            const totalPaid = updatedPayments
              .filter((py) => py.status === 'received')
              .reduce((sum, py) => sum + py.amount, 0);

            return {
              ...p,
              payments: updatedPayments,
              totalPaid,
            };
          }),
        }));
      },

      toggleChecklistItem: (projectId, checklistId) => {
        set((state) => ({
          projects: state.projects.map((p) => {
            if (p.id !== projectId) return p;
            return {
              ...p,
              checklist: p.checklist.map((c) =>
                c.id === checklistId ? { ...c, checked: !c.checked } : c
              ),
            };
          }),
        }));
      },

      addSiteUpdate: (projectId, update) => {
        const newUpdate: SiteUpdate = {
          ...update,
          id: `su-${Date.now()}`,
        };
        set((state) => ({
          projects: state.projects.map((p) => {
            if (p.id !== projectId) return p;
            return {
              ...p,
              siteUpdates: [newUpdate, ...p.siteUpdates],
            };
          }),
        }));
      },

      resetData: () => set({ projects: SEED_PROJECTS }),
    }),
    {
      name: 'eus_project_storage',
      version: 4,
      migrate: (persistedState: any, version: number) => {
        if (!persistedState || version < 4 || !persistedState.projects || persistedState.projects.some((p: any) => p.leadId?.startsWith('lead-'))) {
          return {
            ...persistedState,
            projects: [],
          };
        }
        return persistedState;
      },
    }
  )
);
