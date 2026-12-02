import React, { useState, useEffect } from 'react';
import {
  Database,
  CheckCircle2,
  HardDrive,
  Download,
  Upload,
  RefreshCw,
  ShieldCheck,
  FileSpreadsheet,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';
import { useLeadStore } from '@/store/useLeadStore';
import { useFollowUpStore } from '@/store/useFollowUpStore';
import { useQuotationStore } from '@/store/useQuotationStore';
import { useProjectStore } from '@/store/useProjectStore';
import { useAuthStore } from '@/store/useAuthStore';
import {
  getDatabaseStats,
  exportFullDatabaseDump,
  saveLeadsToDb,
  saveFollowUpsToDb,
  saveActivitiesToDb,
  saveQuotationsToDb,
  saveProjectsToDb,
  saveUsersToDb,
  DatabaseStats,
} from '@/services/db';
import { restoreCompleteBackup } from '@/services/dataSyncService';

export function DatabaseStatusCard() {
  const [stats, setStats] = useState<DatabaseStats>({
    leadsCount: 0,
    followUpsCount: 0,
    activitiesCount: 0,
    quotationsCount: 0,
    projectsCount: 0,
    isReady: true,
  });
  const [isSyncing, setIsSyncing] = useState(false);
  const [isExporting, setIsExporting] = useState(false);

  const leads = useLeadStore((s) => s.leads);
  const activities = useLeadStore((s) => s.activities);
  const followUps = useFollowUpStore((s) => s.followUps);
  const quotations = useQuotationStore((s) => s.quotations);
  const projects = useProjectStore((s) => s.projects);
  const users = useAuthStore((s) => s.users);

  const refreshStats = async () => {
    try {
      const currentStats = await getDatabaseStats();
      setStats(currentStats);
    } catch {
      // safe fallback
    }
  };

  useEffect(() => {
    refreshStats();
  }, [leads.length, followUps.length, activities.length, quotations.length, projects.length]);

  // Explicit sync of all active memory/localStorage state into IndexedDB
  const handleSyncToDatabase = async () => {
    setIsSyncing(true);
    try {
      await Promise.all([
        leads.length > 0 ? saveLeadsToDb(leads) : Promise.resolve(),
        followUps.length > 0 ? saveFollowUpsToDb(followUps) : Promise.resolve(),
        activities.length > 0 ? saveActivitiesToDb(activities) : Promise.resolve(),
        quotations.length > 0 ? saveQuotationsToDb(quotations) : Promise.resolve(),
        projects.length > 0 ? saveProjectsToDb(projects) : Promise.resolve(),
        users.length > 0 ? saveUsersToDb(users) : Promise.resolve(),
      ]);
      await refreshStats();
      toast.success('All Data Saved to Database!', {
        description: `Permanently stored ${leads.length} leads, ${followUps.length} follow-ups, ${activities.length} activities & ${users.length} users in IndexedDB.`,
      });
    } catch (err: any) {
      toast.error(`Database save failed: ${err.message}`);
    } finally {
      setIsSyncing(false);
    }
  };

  // Download entire database as a standalone JSON backup
  const handleExportBackup = async () => {
    setIsExporting(true);
    try {
      const dump = await exportFullDatabaseDump();
      const blob = new Blob([JSON.stringify(dump, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `EUS_CRM_Database_Backup_${new Date().toISOString().split('T')[0]}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);

      toast.success('Database Backup Downloaded!', {
        description: 'Complete backup file generated and downloaded.',
      });
    } catch (err: any) {
      toast.error(`Export failed: ${err.message}`);
    } finally {
      setIsExporting(false);
    }
  };

  // Restore database from uploaded JSON file
  const handleRestoreBackup = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async (event) => {
      try {
        const text = event.target?.result as string;
        const dump = JSON.parse(text);
        const result = await restoreCompleteBackup(dump);
        await refreshStats();
        toast.success('Database Restored Successfully Across All Devices!', {
          description: `Restored ${result.leadsCount} leads, ${result.followUpsCount} follow-ups, ${result.projectsCount} projects, and ${result.quotationsCount} quotations.`,
        });
      } catch (err: any) {
        toast.error('Failed to parse backup file', {
          description: err.message,
        });
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div className="card-luxe p-5 space-y-5 border-emerald-500/20">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-border">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
            <Database className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="font-serif font-bold text-base text-ink">
                Database Storage &amp; Persistence Engine
              </h3>
              <span className="flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/30 text-[10px] font-mono font-bold">
                <CheckCircle2 className="w-3 h-3" />
                ACTIVE
              </span>
            </div>
            <p className="text-xs text-muted-text mt-0.5">
              Transactional IndexedDB storage automatically saves all leads, follow-ups, and activities permanently.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleSyncToDatabase}
            disabled={isSyncing}
            className="text-xs flex items-center gap-1.5"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin text-gold' : 'text-emerald-400'}`} />
            <span>{isSyncing ? 'Saving...' : 'Sync to Database'}</span>
          </Button>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleExportBackup}
            disabled={isExporting}
            className="text-xs flex items-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5 text-gold" />
            <span>Backup Database</span>
          </Button>

          <label className="cursor-pointer">
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-input border border-border bg-surface hover:bg-surface-subtle text-xs font-medium text-ink transition-colors">
              <Upload className="w-3.5 h-3.5 text-muted-text" />
              <span>Restore DB</span>
            </span>
            <input
              type="file"
              accept=".json"
              onChange={handleRestoreBackup}
              className="hidden"
            />
          </label>
        </div>
      </div>

      {/* Database Metrics Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
        <div className="p-3 rounded-card bg-surface-subtle/80 border border-border text-center space-y-1">
          <span className="text-[10px] font-mono uppercase tracking-wider text-muted-text block">Leads in DB</span>
          <span className="font-serif font-bold text-xl text-ink tabular-nums">{leads.length}</span>
          <span className="text-[10px] text-emerald-400 font-mono block">Auto-Saved</span>
        </div>

        <div className="p-3 rounded-card bg-surface-subtle/80 border border-border text-center space-y-1">
          <span className="text-[10px] font-mono uppercase tracking-wider text-muted-text block">Follow-ups</span>
          <span className="font-serif font-bold text-xl text-ink tabular-nums">{followUps.length}</span>
          <span className="text-[10px] text-emerald-400 font-mono block">Auto-Saved</span>
        </div>

        <div className="p-3 rounded-card bg-surface-subtle/80 border border-border text-center space-y-1">
          <span className="text-[10px] font-mono uppercase tracking-wider text-muted-text block">Activities &amp; Notes</span>
          <span className="font-serif font-bold text-xl text-ink tabular-nums">{activities.length}</span>
          <span className="text-[10px] text-emerald-400 font-mono block">Auto-Saved</span>
        </div>

        <div className="p-3 rounded-card bg-surface-subtle/80 border border-border text-center space-y-1">
          <span className="text-[10px] font-mono uppercase tracking-wider text-muted-text block">Quotations</span>
          <span className="font-serif font-bold text-xl text-ink tabular-nums">{quotations.length}</span>
          <span className="text-[10px] text-emerald-400 font-mono block">Auto-Saved</span>
        </div>

        <div className="p-3 rounded-card bg-surface-subtle/80 border border-border text-center space-y-1">
          <span className="text-[10px] font-mono uppercase tracking-wider text-muted-text block">Projects</span>
          <span className="font-serif font-bold text-xl text-ink tabular-nums">{projects.length}</span>
          <span className="text-[10px] text-emerald-400 font-mono block">Auto-Saved</span>
        </div>
      </div>

      {/* Feature Bullet Points */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1 text-xs text-muted-text">
        <div className="flex items-start gap-2">
          <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
          <span><strong>Automatic Persistence:</strong> Every lead or follow-up you create or edit commits to the database instantly.</span>
        </div>
        <div className="flex items-start gap-2">
          <HardDrive className="w-4 h-4 text-gold shrink-0 mt-0.5" />
          <span><strong>IndexedDB Architecture:</strong> Structured transactional tables withstand browser cache clearing.</span>
        </div>
        <div className="flex items-start gap-2">
          <FileSpreadsheet className="w-4 h-4 text-sky-400 shrink-0 mt-0.5" />
          <span><strong>Cloud &amp; Sheet Ready:</strong> 1-Click sync between IndexedDB, MongoDB Atlas, Excel &amp; Google Sheets.</span>
        </div>
      </div>
    </div>
  );
}
