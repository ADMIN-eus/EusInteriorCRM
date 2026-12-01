import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { Project, ProjectMilestone, PaymentScheduleItem, SiteUpdate, DailyWorkLog } from '@/types';
import { SEED_PROJECTS } from '@/data/seed';
import { formatISO } from 'date-fns';
import { saveProjectToDb } from '@/services/db';
import { pushProjectToSupabase } from '@/services/supabaseService';
import { pushProjectToMongo } from '@/services/mongoService';
import { auditLog } from '@/store/useAuditStore';

interface ProjectState {
  projects: Project[];
  addProject: (project: Project) => void;
  getProjectById: (id: string) => Project | undefined;
  getProjectByLeadId: (leadId: string) => Project | undefined;
  updateMilestoneStatus: (projectId: string, milestoneId: string, status: ProjectMilestone['status']) => void;
  recordPayment: (projectId: string, paymentId: string, details: Partial<PaymentScheduleItem>) => void;
  toggleChecklistItem: (projectId: string, checklistId: string) => void;
  addSiteUpdate: (projectId: string, update: Omit<SiteUpdate, 'id'>) => void;
  addDailyWorkLog: (projectId: string, log: Omit<DailyWorkLog, 'id'>) => void;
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
        pushProjectToSupabase(project).catch(() => {});
        pushProjectToMongo(project).catch(() => {});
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
            const updatedProject = {
              ...p,
              milestones: updatedMilestones,
              progressPercent,
              status: progressPercent === 100 ? ('completed' as const) : progressPercent >= 80 ? ('handover_ready' as const) : ('execution' as const),
            };
            saveProjectToDb(updatedProject).catch(() => {});
            pushProjectToSupabase(updatedProject).catch(() => {});
            pushProjectToMongo(updatedProject).catch(() => {});
            return updatedProject;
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

            const updatedProject = {
              ...p,
              payments: updatedPayments,
              totalPaid,
            };
            saveProjectToDb(updatedProject).catch(() => {});
            pushProjectToSupabase(updatedProject).catch(() => {});
            pushProjectToMongo(updatedProject).catch(() => {});
            return updatedProject;
          }),
        }));
      },

      toggleChecklistItem: (projectId, checklistId) => {
        set((state) => ({
          projects: state.projects.map((p) => {
            if (p.id !== projectId) return p;
            const updatedProject = {
              ...p,
              checklist: p.checklist.map((c) =>
                c.id === checklistId ? { ...c, checked: !c.checked } : c
              ),
            };
            saveProjectToDb(updatedProject).catch(() => {});
            pushProjectToSupabase(updatedProject).catch(() => {});
            pushProjectToMongo(updatedProject).catch(() => {});
            return updatedProject;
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
            const updatedProject = {
              ...p,
              siteUpdates: [newUpdate, ...p.siteUpdates],
            };
            saveProjectToDb(updatedProject).catch(() => {});
            pushProjectToSupabase(updatedProject).catch(() => {});
            pushProjectToMongo(updatedProject).catch(() => {});
            return updatedProject;
          }),
        }));
      },

      addDailyWorkLog: (projectId, log) => {
        const newDailyLog: DailyWorkLog = {
          ...log,
          id: `dwl-${Date.now()}`,
          date: log.date || formatISO(new Date(), { representation: 'date' }),
        };

        set((state) => ({
          projects: state.projects.map((p) => {
            if (p.id !== projectId) return p;
            const updatedProject = {
              ...p,
              progressPercent: log.progressPercent !== undefined ? log.progressPercent : p.progressPercent,
              dailyWorkLogs: [newDailyLog, ...(p.dailyWorkLogs || [])],
            };
            saveProjectToDb(updatedProject).catch(() => {});
            pushProjectToSupabase(updatedProject).catch(() => {});
            pushProjectToMongo(updatedProject).catch(() => {});
            return updatedProject;
          }),
        }));

        auditLog({
          action: 'update',
          category: 'project',
          severity: 'info',
          title: `Daily Work Logged`,
          description: `${log.engineerName} logged daily progress (${log.progressPercent}%): ${log.workDescription}`,
          targetId: projectId,
          metadata: log,
        });
      },

      resetData: () => set({ projects: SEED_PROJECTS }),
    }),
    {
      name: 'eus_project_storage',
      version: 5,
      migrate: (persistedState: any, version: number) => {
        if (!persistedState || version < 4 || !Array.isArray(persistedState.projects)) {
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
