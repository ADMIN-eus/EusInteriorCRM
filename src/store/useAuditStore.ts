import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { AuditLog, AuditAction, AuditCategory, AuditSeverity } from '@/types';
import { useAuthStore } from './useAuthStore';
import { saveAuditLogToDb, getAllAuditLogsFromDb, clearAllAuditLogsFromDb } from '@/services/db';
import { pushAuditLogToSupabase, clearAuditLogsInSupabase } from '@/services/supabaseService';

export interface AuditEventInput {
  action: AuditAction;
  category: AuditCategory;
  severity?: AuditSeverity;
  title: string;
  description: string;
  targetId?: string;
  targetName?: string;
  metadata?: Record<string, any>;
  actorId?: string;
  actorName?: string;
  actorRole?: string;
  ipOrDevice?: string;
}

interface AuditState {
  logs: AuditLog[];
  logEvent: (input: AuditEventInput) => AuditLog;
  clearLogs: () => void;
  loadFromDatabase: () => Promise<void>;
  exportLogsAsCsv: () => string;
}

const SEED_AUDIT_LOGS: AuditLog[] = [
  {
    id: 'audit-init-01',
    timestamp: new Date(Date.now() - 3600000 * 4).toISOString(),
    action: 'auth',
    category: 'auth',
    severity: 'success',
    actorId: 'user-1',
    actorName: 'Rahul Upadhyay',
    actorRole: 'admin',
    title: 'Studio Administration Session Initialized',
    description: 'Rahul Upadhyay logged into EUS CRM via primary executive terminal.',
    ipOrDevice: 'Pune HQ Terminal 01',
  },
  {
    id: 'audit-init-02',
    timestamp: new Date(Date.now() - 3600000 * 3).toISOString(),
    action: 'sync',
    category: 'system',
    severity: 'info',
    actorId: 'user-1',
    actorName: 'Rahul Upadhyay',
    actorRole: 'admin',
    title: 'Google Sheet Master Sync Verified',
    description: 'Connected Google Sheet 1qK4Rq1wY9-o_IL7meMJ6iQLI9pqTOU39BYOc2U0XLMg with 17 standardized columns.',
    metadata: { columns: 17, leadTypeSupport: true },
  },
  {
    id: 'audit-init-03',
    timestamp: new Date(Date.now() - 3600000 * 2).toISOString(),
    action: 'security',
    category: 'auth',
    severity: 'info',
    actorId: 'system',
    actorName: 'Security Gate',
    actorRole: 'system',
    title: 'Brute-Force & Single-Device Policy Active',
    description: 'Rate-limiting locked to 5 attempts with 5-minute lockout and single-session enforcement.',
  },
];

export const useAuditStore = create<AuditState>()(
  persist(
    (set, get) => ({
      logs: SEED_AUDIT_LOGS,

      logEvent: (input: AuditEventInput) => {
        // Resolve actor from input or active auth user
        let actorId = input.actorId;
        let actorName = input.actorName;
        let actorRole = input.actorRole;

        if (!actorId || !actorName) {
          try {
            const currentUser = useAuthStore.getState().currentUser;
            if (currentUser) {
              actorId = actorId || currentUser.id;
              actorName = actorName || currentUser.name;
              actorRole = actorRole || currentUser.role;
            }
          } catch {
            // fallback
          }
        }

        const newLog: AuditLog = {
          id: `audit-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          timestamp: new Date().toISOString(),
          action: input.action,
          category: input.category,
          severity: input.severity || 'info',
          actorId: actorId || 'system',
          actorName: actorName || 'System',
          actorRole: actorRole || 'system',
          title: input.title,
          description: input.description,
          targetId: input.targetId,
          targetName: input.targetName,
          metadata: input.metadata,
          ipOrDevice: input.ipOrDevice || 'Pune HQ CRM Node',
        };

        set((state) => ({
          // Keep the newest 1000 logs in memory
          logs: [newLog, ...state.logs].slice(0, 1000),
        }));

        // Persist to IndexedDB & Supabase Cloud
        saveAuditLogToDb(newLog).catch(() => {});
        pushAuditLogToSupabase(newLog).catch(() => {});

        return newLog;
      },

      clearLogs: () => {
        set({ logs: [] });
        clearAllAuditLogsFromDb().catch(() => {});
        clearAuditLogsInSupabase().catch(() => {});
      },

      loadFromDatabase: async () => {
        try {
          const dbLogs = await getAllAuditLogsFromDb();
          if (dbLogs && dbLogs.length > 0) {
            set((state) => {
              // Merge db logs with state without duplicates
              const existingIds = new Set(state.logs.map((l) => l.id));
              const missing = dbLogs.filter((l) => !existingIds.has(l.id));
              const merged = [...state.logs, ...missing].sort(
                (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
              );
              return { logs: merged.slice(0, 1000) };
            });
          }
        } catch {
          // silently continue
        }
      },

      exportLogsAsCsv: () => {
        const logs = get().logs;
        const headers = [
          'Timestamp',
          'Action',
          'Category',
          'Severity',
          'Actor Name',
          'Actor Role',
          'Title',
          'Description',
          'Target Name',
          'Target ID',
          'Device / Node',
        ];

        const rows = logs.map((l) => [
          `"${l.timestamp}"`,
          `"${l.action}"`,
          `"${l.category}"`,
          `"${l.severity}"`,
          `"${l.actorName.replace(/"/g, '""')}"`,
          `"${l.actorRole}"`,
          `"${l.title.replace(/"/g, '""')}"`,
          `"${l.description.replace(/"/g, '""')}"`,
          `"${(l.targetName || '').replace(/"/g, '""')}"`,
          `"${l.targetId || ''}"`,
          `"${l.ipOrDevice || ''}"`,
        ]);

        return [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
      },
    }),
    {
      name: 'eus_audit_storage',
    }
  )
);

// Convenience helper for external modules
export function auditLog(input: AuditEventInput): AuditLog {
  return useAuditStore.getState().logEvent(input);
}
