import React, { useState, useEffect } from 'react';
import {
  Database,
  CheckCircle2,
  AlertCircle,
  Copy,
  ExternalLink,
  UploadCloud,
  DownloadCloud,
  RefreshCw,
  Key,
  Globe,
  Eye,
  EyeOff,
  Sparkles,
  Download,
  Upload,
  Trash2,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { toast } from 'sonner';
import {
  getSupabaseConfig,
  setSupabaseConfig,
  testSupabaseConnection,
  pushAllLocalDataToSupabase,
  fetchLeadsFromSupabase,
} from '@/services/supabaseService';
import { SUPABASE_SCHEMA_SQL } from '@/services/supabaseSchemaSql';
import { useLeadStore } from '@/store/useLeadStore';
import { useFollowUpStore } from '@/store/useFollowUpStore';
import { useQuotationStore } from '@/store/useQuotationStore';
import { useProjectStore } from '@/store/useProjectStore';
import { useAuthStore } from '@/store/useAuthStore';
import { exportFullDatabaseDump } from '@/services/db';
import { restoreCompleteBackup, hydrateStoresFromDatabase } from '@/services/dataSyncService';

export function SupabaseConfigCard() {
  const currentConfig = getSupabaseConfig();
  const [url, setUrl] = useState(currentConfig.url);
  const [anonKey, setAnonKey] = useState(currentConfig.anonKey);
  const [showKey, setShowKey] = useState(false);
  const [isTesting, setIsTesting] = useState(false);
  const [isPushing, setIsPushing] = useState(false);
  const [isPulling, setIsPulling] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [copiedSql, setCopiedSql] = useState(false);
  const [connectionStatus, setConnectionStatus] = useState<{
    checked: boolean;
    connected: boolean;
    latencyMs: number;
    message: string;
  }>({
    checked: false,
    connected: false,
    latencyMs: 0,
    message: '',
  });

  const leads = useLeadStore((s) => s.leads);
  const activities = useLeadStore((s) => s.activities);
  const importSheetLeads = useLeadStore((s) => s.importSheetLeads);
  const followUps = useFollowUpStore((s) => s.followUps);
  const quotations = useQuotationStore((s) => s.quotations);
  const projects = useProjectStore((s) => s.projects);
  const users = useAuthStore((s) => s.users);

  const projectRef = url?.split('//')[1]?.split('.')[0] || '';
  const sqlEditorUrl = projectRef ? `https://supabase.com/dashboard/project/${projectRef}/sql/new` : 'https://supabase.com/dashboard';

  // Auto-check connection if already configured
  useEffect(() => {
    if (currentConfig.isConfigured) {
      testSupabaseConnection().then((res) => {
        setConnectionStatus({
          checked: true,
          connected: res.success,
          latencyMs: res.latencyMs,
          message: res.message,
        });
      });
    }
  }, []);

  const handleSaveAndTest = async () => {
    if (!url.trim() || !anonKey.trim()) {
      toast.error('Please enter both Supabase Project URL and Anon Public Key.');
      return;
    }

    setSupabaseConfig(url, anonKey);
    setIsTesting(true);

    try {
      const res = await testSupabaseConnection();
      setConnectionStatus({
        checked: true,
        connected: res.success,
        latencyMs: res.latencyMs,
        message: res.message,
      });

      if (res.success) {
        toast.success('Connected to Supabase PostgreSQL Database!', {
          description: `Latency: ${res.latencyMs}ms. Real-time cloud sync active.`,
        });
      } else {
        toast.error('Supabase connection check failed', {
          description: res.message,
        });
      }
    } catch (err: any) {
      toast.error(`Connection error: ${err.message}`);
    } finally {
      setIsTesting(false);
    }
  };

  const handleClearCredentials = () => {
    setSupabaseConfig('', '');
    setUrl('');
    setAnonKey('');
    setConnectionStatus({
      checked: false,
      connected: false,
      latencyMs: 0,
      message: '',
    });
    toast.info('Supabase database configuration reset.');
  };

  const handleCopySql = () => {
    navigator.clipboard.writeText(SUPABASE_SCHEMA_SQL);
    setCopiedSql(true);
    toast.success('Supabase SQL Schema copied to clipboard!', {
      description: 'Open Supabase > SQL Editor > Paste & click Run.',
    });
    setTimeout(() => setCopiedSql(false), 2500);
  };

  const handlePushAllData = async () => {
    const config = getSupabaseConfig();
    if (!config.isConfigured) {
      toast.error('Please connect your Supabase database first.');
      return;
    }

    setIsPushing(true);
    try {
      const result = await pushAllLocalDataToSupabase({
        leads,
        activities,
        followUps,
        quotations,
        projects,
        users,
      });
      toast.success('Uploaded all local data to Supabase Cloud Database!', {
        description: `Synced ${result.totalLeads} leads, ${result.totalFollowups} follow-ups, ${result.totalQuotations} quotes, ${result.totalProjects} projects & ${result.totalUsers} users.`,
      });
    } catch (err: any) {
      toast.error(`Upload error: ${err.message}`);
    } finally {
      setIsPushing(false);
    }
  };

  const handlePullCloudData = async () => {
    const config = getSupabaseConfig();
    if (!config.isConfigured) {
      toast.error('Please connect your Supabase database first.');
      return;
    }

    setIsPulling(true);
    try {
      const remoteLeads = await fetchLeadsFromSupabase();
      await hydrateStoresFromDatabase();
      if (remoteLeads.length > 0) {
        toast.success(`Synced ${remoteLeads.length} leads & all cloud tables from Supabase DB!`);
      } else {
        toast.info('Supabase tables are currently empty. Any local leads were backed up automatically.');
      }
    } catch (err: any) {
      toast.error(`Pull error: ${err.message}`);
    } finally {
      setIsPulling(false);
    }
  };

  // Cross-device full backup download
  const handleExportJsonBackup = async () => {
    setIsExporting(true);
    try {
      const dump = await exportFullDatabaseDump();
      const blob = new Blob([JSON.stringify(dump, null, 2)], { type: 'application/json' });
      const exportUrl = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = exportUrl;
      a.download = `EUS_CRM_Transfer_Backup_${new Date().toISOString().split('T')[0]}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(exportUrl);

      toast.success('Complete CRM Backup File Downloaded!', {
        description: 'You can transfer this JSON file to any other laptop, tablet, or phone.',
      });
    } catch (err: any) {
      toast.error(`Export error: ${err.message}`);
    } finally {
      setIsExporting(false);
    }
  };

  // Cross-device full backup restore
  const handleRestoreJsonBackup = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async (event) => {
      try {
        const text = event.target?.result as string;
        const dump = JSON.parse(text);
        const res = await restoreCompleteBackup(dump);
        toast.success('Backup Restored Successfully Across All Modules!', {
          description: `Loaded ${res.leadsCount} leads, ${res.followUpsCount} follow-ups, ${res.projectsCount} projects, and ${res.quotationsCount} quotes.`,
        });
      } catch (err: any) {
        toast.error('Failed to restore backup file', { description: err.message });
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div className="card-luxe p-5 sm:p-6 space-y-5 border border-gold/40 relative overflow-hidden">
      {/* Background ambient gold tint */}
      <div className="ambient-glow-gold -top-20 -right-20 opacity-30 pointer-events-none" />

      {/* Header with Cloud DB Title and Live Status */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-border/80 pb-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-ink/10 dark:bg-ink border border-gold/40 flex items-center justify-center text-gold shadow-gold-sm">
            <Database className="w-5 h-5 text-gold" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="font-serif font-bold text-lg text-ink">
                Cloud Database (Supabase PostgreSQL)
              </h3>
              {connectionStatus.checked && (
                <span
                  className={`text-[10px] font-mono px-2 py-0.5 rounded-full flex items-center gap-1 font-semibold ${
                    connectionStatus.connected
                      ? 'bg-status-sage/15 text-status-sage border border-status-sage/30'
                      : 'bg-status-clay/15 text-status-clay border border-status-clay/30'
                  }`}
                >
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      connectionStatus.connected ? 'bg-status-sage animate-pulse' : 'bg-status-clay'
                    }`}
                  />
                  {connectionStatus.connected ? `Live Connected (${connectionStatus.latencyMs}ms)` : 'Offline / Paused'}
                </span>
              )}
            </div>
            <p className="text-xs text-muted-text mt-0.5">
              Syncs leads, client remarks, follow-ups, and quotations in real-time across your entire team's laptops and mobile phones.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <a
            href="https://supabase.com/dashboard"
            target="_blank"
            rel="noopener noreferrer"
            className="p-2 rounded-input border border-border/80 hover:border-gold/40 bg-surface text-xs font-medium text-ink transition-colors flex items-center gap-1.5"
          >
            <span>Supabase Dashboard</span>
            <ExternalLink className="w-3.5 h-3.5 text-gold" />
          </a>
        </div>
      </div>

      {/* Diagnostic Alert if Connection Failed */}
      {connectionStatus.checked && !connectionStatus.connected && (
        <div className="p-3.5 rounded-xl bg-status-clay/10 border border-status-clay/30 text-xs space-y-2">
          <div className="flex items-start gap-2.5">
            <AlertCircle className="w-4 h-4 text-status-clay shrink-0 mt-0.5" />
            <div className="space-y-1">
              <span className="font-bold text-ink block">Database Status: Unreachable or Paused</span>
              <p className="text-muted-text text-[11px] leading-relaxed">
                {connectionStatus.message}
              </p>
              <p className="text-[11px] text-muted-text">
                💡 <strong>Multi-Device Note:</strong> Free Supabase projects automatically pause after 7 days of inactivity. You can unpause it in your Supabase Dashboard, create a new free project, or use the <strong>Instant Cross-Device Transfer</strong> buttons below to immediately share all data across devices!
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Actionable Banner if Tables Not Created Yet */}
      {connectionStatus.checked && connectionStatus.message.includes('Tables not created yet') && (
        <div className="p-3.5 rounded-xl bg-status-ochre/15 border border-status-ochre/40 text-xs space-y-2.5 animate-in fade-in">
          <div className="flex items-start gap-2.5">
            <Sparkles className="w-4 h-4 text-status-ochre shrink-0 mt-0.5" />
            <div className="space-y-1.5">
              <span className="font-bold text-ink block text-sm">Action Required: Initialize Database Tables</span>
              <p className="text-muted-text text-[11px] leading-relaxed">
                Your new Supabase database host is live and connected! To create the <code>leads</code>, <code>follow_ups</code>, and <code>projects</code> tables, click below to open your SQL Editor, paste the SQL schema, and click <strong>RUN</strong>. Once created, click <strong>"Push Local Data to Cloud DB"</strong>.
              </p>
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleCopySql}
                  className="text-xs font-mono border-gold/40 text-gold hover:bg-gold/10 font-bold"
                >
                  <Copy className="w-3.5 h-3.5 mr-1" />
                  {copiedSql ? 'Copied SQL Script!' : '1. Copy SQL Schema'}
                </Button>
                <a
                  href={sqlEditorUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center px-3 py-1.5 rounded-input bg-gold text-ink font-bold text-xs shadow-gold-sm hover:opacity-90 transition-opacity"
                >
                  <span>2. Open Supabase SQL Editor</span>
                  <ExternalLink className="w-3.5 h-3.5 ml-1.5" />
                </a>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Quick 3-Step Setup Guidance */}
      <div className="p-3.5 rounded-xl bg-surface-subtle/80 border border-border/70 text-xs space-y-1.5">
        <span className="font-mono text-[10px] uppercase tracking-wider text-gold font-bold flex items-center gap-1.5">
          <Sparkles className="w-3.5 h-3.5" />
          How to connect in 2 minutes:
        </span>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-2 text-[11px] text-muted-text pt-1">
          <div className="p-2 rounded-lg bg-surface border border-border/60">
            <strong className="text-ink block">1. Create Project</strong>
            Create a free project on Supabase.
          </div>
          <div className="p-2 rounded-lg bg-surface border border-border/60">
            <strong className="text-ink block">2. Run SQL Schema</strong>
            Click below to copy SQL schema and run in Supabase SQL Editor.
          </div>
          <div className="p-2 rounded-lg bg-surface border border-border/60">
            <strong className="text-ink block">3. Paste Keys Below</strong>
            Paste your Project URL &amp; Anon key, then click Save &amp; Connect.
          </div>
        </div>
      </div>

      {/* Database Credentials Form */}
      <div className="space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="text-[11px] font-mono uppercase tracking-wider text-muted-text font-semibold flex items-center gap-1.5 mb-1.5">
              <Globe className="w-3.5 h-3.5 text-gold" />
              Supabase Project URL
            </label>
            <Input
              placeholder="https://xyzabcdefg.supabase.co"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              className="font-mono text-xs"
            />
          </div>

          <div>
            <label className="text-[11px] font-mono uppercase tracking-wider text-muted-text font-semibold flex items-center gap-1.5 mb-1.5">
              <Key className="w-3.5 h-3.5 text-gold" />
              Supabase Anon (Public) API Key
            </label>
            <div className="relative">
              <Input
                type={showKey ? 'text' : 'password'}
                placeholder="eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
                value={anonKey}
                onChange={(e) => setAnonKey(e.target.value)}
                className="font-mono text-xs pr-10"
              />
              <button
                type="button"
                onClick={() => setShowKey(!showKey)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-text hover:text-ink p-1"
                title={showKey ? 'Hide key' : 'Show key'}
              >
                {showKey ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
              </button>
            </div>
          </div>
        </div>

        {/* Action Controls */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={handleCopySql}
              className="text-xs font-mono border-gold/40 text-gold hover:bg-gold/10"
            >
              <Copy className="w-3.5 h-3.5 mr-1.5" />
              {copiedSql ? 'Copied SQL Script!' : 'Copy Supabase SQL Setup'}
            </Button>

            {projectRef && (
              <a
                href={sqlEditorUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center px-3 py-1.5 rounded-input border border-border hover:border-gold/40 bg-surface text-ink hover:text-gold text-xs font-mono transition-colors shadow-xs"
              >
                <span>SQL Editor</span>
                <ExternalLink className="w-3 h-3 ml-1 text-gold" />
              </a>
            )}

            {(url || anonKey) && (
              <Button
                variant="ghost"
                size="sm"
                onClick={handleClearCredentials}
                className="text-xs text-muted-text hover:text-status-clay"
              >
                <Trash2 className="w-3.5 h-3.5 mr-1" />
                Reset Credentials
              </Button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              onClick={handleSaveAndTest}
              disabled={isTesting}
              className="text-xs font-semibold"
            >
              <RefreshCw className={`w-3.5 h-3.5 mr-1.5 ${isTesting ? 'animate-spin' : ''}`} />
              {isTesting ? 'Testing...' : 'Save & Test Connection'}
            </Button>

            <Button
              variant="primary"
              size="sm"
              onClick={handlePushAllData}
              disabled={isPushing}
              className="btn-gold-luxe text-xs font-bold"
            >
              <UploadCloud className={`w-3.5 h-3.5 mr-1.5 ${isPushing ? 'animate-bounce' : ''}`} />
              {isPushing ? 'Pushing Data...' : 'Push Local Data to Cloud DB'}
            </Button>

            <Button
              variant="outline"
              size="sm"
              onClick={handlePullCloudData}
              disabled={isPulling}
              className="text-xs font-medium border-border"
            >
              <DownloadCloud className={`w-3.5 h-3.5 mr-1.5 ${isPulling ? 'animate-pulse' : ''}`} />
              {isPulling ? 'Pulling...' : 'Pull Cloud DB'}
            </Button>
          </div>
        </div>
      </div>

      {/* Cross-Device Instant Data Migration Card */}
      <div className="p-4 rounded-xl border border-gold/30 bg-gold/5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
        <div className="space-y-1">
          <span className="font-bold text-ink block flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-gold" />
            Instant Cross-Device Data Transfer (1-Click Migration)
          </span>
          <p className="text-[11px] text-muted-text leading-relaxed">
            Transfer all leads, follow-ups, and projects to another device right now without configuring a server.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <Button
            variant="outline"
            size="sm"
            onClick={handleExportJsonBackup}
            disabled={isExporting}
            className="text-xs border-gold/40 text-gold hover:bg-gold/10 font-bold"
          >
            <Download className="w-3.5 h-3.5 mr-1.5" />
            {isExporting ? 'Exporting...' : 'Export Backup File (.json)'}
          </Button>

          <label className="inline-flex items-center px-3 py-1.5 rounded-input border border-border hover:border-gold/40 bg-surface text-ink hover:text-gold text-xs font-semibold cursor-pointer transition-colors shadow-xs">
            <Upload className="w-3.5 h-3.5 mr-1.5" />
            <span>Restore on This Device</span>
            <input
              type="file"
              accept=".json"
              onChange={handleRestoreJsonBackup}
              className="hidden"
            />
          </label>
        </div>
      </div>
    </div>
  );
}
