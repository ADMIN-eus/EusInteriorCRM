import React, { useState, useEffect } from 'react';
import {
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  UploadCloud,
  DownloadCloud,
  Server,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';
import {
  checkMongoHealth,
  pushAllToMongo,
  MongoHealthResult,
} from '@/services/mongoService';
import { hydrateStoresFromDatabase } from '@/services/dataSyncService';
import { useLeadStore } from '@/store/useLeadStore';
import { useFollowUpStore } from '@/store/useFollowUpStore';
import { useQuotationStore } from '@/store/useQuotationStore';
import { useProjectStore } from '@/store/useProjectStore';
import { useAuthStore } from '@/store/useAuthStore';
import { useAuditStore } from '@/store/useAuditStore';

export function MongoConfigCard() {
  const [health, setHealth] = useState<MongoHealthResult | null>(null);
  const [isChecking, setIsChecking] = useState(false);
  const [isPushing, setIsPushing] = useState(false);
  const [isPulling, setIsPulling] = useState(false);

  const leads = useLeadStore((s) => s.leads);
  const activities = useLeadStore((s) => s.activities);
  const followUps = useFollowUpStore((s) => s.followUps);
  const quotations = useQuotationStore((s) => s.quotations);
  const projects = useProjectStore((s) => s.projects);
  const users = useAuthStore((s) => s.users);
  const logs = useAuditStore((s) => s.logs);

  const refreshHealth = async () => {
    setIsChecking(true);
    try {
      const res = await checkMongoHealth();
      setHealth(res);
    } finally {
      setIsChecking(false);
    }
  };

  useEffect(() => {
    refreshHealth();
  }, []);

  const handlePushAll = async () => {
    setIsPushing(true);
    try {
      const res = await pushAllToMongo({
        users,
        leads,
        activities,
        follow_ups: followUps,
        quotations,
        projects,
        audit_logs: logs,
      });

      if (res.ok) {
        await refreshHealth();
        toast.success('All CRM Data Saved to MongoDB Atlas!', {
          description: `Synced ${users.length} users, ${leads.length} leads, ${followUps.length} follow-ups, ${projects.length} execution projects, and ${logs.length} audit logs.`,
        });
      } else {
        toast.error('MongoDB Push Failed', {
          description: res.error || 'Verify MONGODB_URI is configured on Vercel.',
        });
      }
    } finally {
      setIsPushing(false);
    }
  };

  const handlePullAll = async () => {
    setIsPulling(true);
    try {
      await hydrateStoresFromDatabase();
      await refreshHealth();
      toast.success('Synchronized all collections with MongoDB Atlas!');
    } catch (err: any) {
      toast.error(`Sync error: ${err?.message || 'Failed'}`);
    } finally {
      setIsPulling(false);
    }
  };

  const isConnected = Boolean(health?.connected);

  return (
    <div className="card-luxe p-5 sm:p-6 space-y-5 border border-emerald-500/40 relative overflow-hidden">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-border/80 pb-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-emerald-500/15 border border-emerald-500/40 flex items-center justify-center text-emerald-400">
            <Server className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="font-serif font-bold text-lg text-ink">
                MongoDB Atlas Primary Cloud Database
              </h3>
              {health ? (
                isConnected ? (
                  <span className="flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 text-[10px] font-mono font-bold">
                    <CheckCircle2 className="w-3 h-3" /> CONNECTED ({health.latencyMs}ms)
                  </span>
                ) : (
                  <span className="flex items-center gap-1 px-2 py-0.5 rounded-full bg-status-clay/15 text-status-clay border border-status-clay/30 text-[10px] font-mono font-bold">
                    <AlertCircle className="w-3 h-3" /> {health.missingEnv ? 'ENV REQUIRED ON VERCEL' : 'DISCONNECTED'}
                  </span>
                )
              ) : (
                <span className="text-[10px] font-mono text-muted-text">Checking...</span>
              )}
            </div>
            <p className="text-xs text-muted-text mt-0.5">
              Unified real-time cloud database for Users, Leads, Follow-Ups, Execution Projects, Quotations, Login Telemetry &amp; Audit Logs across all devices.
            </p>
          </div>
        </div>

        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={refreshHealth}
          disabled={isChecking}
          className="text-xs"
        >
          <RefreshCw className={`w-3.5 h-3.5 mr-1.5 ${isChecking ? 'animate-spin' : ''}`} />
          <span>Check MongoDB</span>
        </Button>
      </div>

      {health?.missingEnv && (
        <div className="p-3.5 rounded-xl border border-amber-500/40 bg-amber-500/10 text-xs space-y-1.5">
          <p className="font-bold text-amber-300">
            Vercel Server Action Required: Add <code className="px-1 py-0.5 rounded bg-black/30">MONGODB_URI</code>
          </p>
          <p className="text-muted-text leading-relaxed">
            In Vercel Dashboard → Project Settings → Environment Variables, add <code className="px-1 py-0.5 rounded bg-black/30">MONGODB_URI</code> with your MongoDB Atlas connection string and redeploy so serverless API routes write to MongoDB Atlas.
          </p>
        </div>
      )}

      {!health?.missingEnv && health && !isConnected && (
        <div className="p-3.5 rounded-xl border border-status-clay/40 bg-status-clay/10 text-xs text-status-clay">
          {health.message}
        </div>
      )}

      {health?.counts && (
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2.5 text-center">
          {[
            { label: 'Users', val: health.counts.users },
            { label: 'Leads', val: health.counts.leads },
            { label: 'Activities', val: health.counts.activities },
            { label: 'Follow-ups', val: health.counts.follow_ups },
            { label: 'Execution', val: health.counts.projects },
            { label: 'Quotes', val: health.counts.quotations },
            { label: 'Audit Logs', val: health.counts.audit_logs },
            { label: 'Logins', val: health.counts.login_events },
          ].map((stat) => (
            <div key={stat.label} className="p-2.5 rounded-lg bg-surface-subtle/70 border border-border/80">
              <span className="text-[10px] font-mono uppercase text-muted-text block">{stat.label}</span>
              <span className="font-serif font-bold text-lg text-ink tabular-nums">{stat.val}</span>
            </div>
          ))}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2.5 pt-1">
        <Button
          type="button"
          variant="bronze-glow"
          size="sm"
          onClick={handlePushAll}
          disabled={isPushing}
          className="text-xs btn-gold-luxe font-bold"
        >
          <UploadCloud className={`w-3.5 h-3.5 mr-1.5 ${isPushing ? 'animate-spin' : ''}`} />
          <span>{isPushing ? 'Syncing All Collections...' : 'Push All Data to MongoDB'}</span>
        </Button>

        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={handlePullAll}
          disabled={isPulling}
          className="text-xs border-emerald-500/40 text-emerald-400 hover:bg-emerald-500/10"
        >
          <DownloadCloud className={`w-3.5 h-3.5 mr-1.5 ${isPulling ? 'animate-spin' : ''}`} />
          <span>{isPulling ? 'Syncing...' : 'Sync Two-Way with MongoDB'}</span>
        </Button>
      </div>
    </div>
  );
}
