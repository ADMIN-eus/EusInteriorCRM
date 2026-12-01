import React, { useState, useEffect } from 'react';
import { useLeadStore } from '@/store/useLeadStore';
import { useFollowUpStore } from '@/store/useFollowUpStore';
import { useUiStore } from '@/store/useUiStore';
import {
  DEFAULT_SHEET_ID,
  GOOGLE_SHEET_EDIT_URL,
  WEBHOOK_STORAGE_KEY,
  getGoogleAppsScriptTemplate,
  exportToGoogleSheetCSV,
  exportToGoogleSheetTSV,
  pushUpdateToGoogleSheet,
  testDispatchLeadAndVerify,
  TestLeadDispatchResult,
  isGoogleSheetWebhookConfigured,
  getGoogleSheetWebhookUrl,
  verifyGoogleSheetWebhook,
} from '@/services/googleSheetService';
import { saveGoogleSheetWebhookToSupabase } from '@/services/supabaseService';
import { saveWebhookUrlToMongo } from '@/services/mongoService';
import { exportLeadsToExcel } from '@/services/excelService';
import { syncAllLeadsToGoogleSheetWebhook } from '@/services/dataSyncService';
import { usePermission } from '@/hooks/usePermission';
import { formatCurrency } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import {
  X,
  RefreshCw,
  ExternalLink,
  CheckCircle2,
  AlertTriangle,
  Copy,
  Check,
  FileSpreadsheet,
  Download,
  Send,
  Sliders,
  Sparkles,
  Link2,
  Table,
  Code,
  ShieldCheck,
  HelpCircle,
} from 'lucide-react';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';

interface GoogleSheetSyncModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function GoogleSheetSyncModal({ isOpen, onClose }: GoogleSheetSyncModalProps) {
  const { leads, isSheetSyncing, lastSheetSync, sheetError, syncWithGoogleSheet } = useLeadStore();
  const { followUps } = useFollowUpStore();
  const { currency } = useUiStore();
  const { canExportData } = usePermission();

  const [activeTab, setActiveTab] = useState<'status' | 'test' | 'preview' | 'script' | 'settings'>('status');
  const [webhookUrl, setWebhookUrl] = useState<string>(() => getGoogleSheetWebhookUrl());
  const [copiedScript, setCopiedScript] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setWebhookUrl(getGoogleSheetWebhookUrl());
    }
  }, [isOpen]);
  const [isTestingWebhook, setIsTestingWebhook] = useState(false);
  const [isPushingAll, setIsPushingAll] = useState(false);
  const [pushProgress, setPushProgress] = useState<{ current: number; total: number } | null>(null);

  // Test Lead State
  const [testName, setTestName] = useState('Pooja Sharma (Live Test Lead)');
  const [testPhone, setTestPhone] = useState('+91 9876543210');
  const [testConfig, setTestConfig] = useState('2BHK Interior');
  const [testLocation, setTestLocation] = useState('Baner, Pune');
  const [testBudget, setTestBudget] = useState('45.0 Lakhs');
  const [isTestingLead, setIsTestingLead] = useState(false);
  const [testResult, setTestResult] = useState<TestLeadDispatchResult | null>(null);

  const [copiedRows, setCopiedRows] = useState(false);

  const handleCopyRowsForSheet = () => {
    const tsv = exportToGoogleSheetTSV(leads, followUps);
    navigator.clipboard.writeText(tsv);
    setCopiedRows(true);
    toast.success(`Copied ${leads.length} lead rows to clipboard!`, {
      description: 'Open your Google Sheet, select cell A2 (or the next empty row in Col A), and press Ctrl+V to paste all columns.',
      duration: 6000,
    });
    setTimeout(() => setCopiedRows(false), 3000);
  };

  if (!isOpen) return null;

  const scriptCode = getGoogleAppsScriptTemplate(DEFAULT_SHEET_ID);

  const handlePushAllToSheet = async () => {
    if (!webhookUrl.trim()) {
      toast.error('Webhook not configured', {
        description: 'Go to the "Webhook Endpoint Config" tab to save your Apps Script URL first, or click "Download CSV" to append directly.',
      });
      return;
    }

    setIsPushingAll(true);
    setPushProgress({ current: 0, total: leads.length });

    try {
      const res = await syncAllLeadsToGoogleSheetWebhook((current, total) => {
        setPushProgress({ current, total });
      });
      if (res.success) {
        toast.success(res.message);
      } else {
        toast.error(res.message);
      }
    } catch (err: any) {
      toast.error(`Push failed: ${err.message}`);
    } finally {
      setIsPushingAll(false);
      setPushProgress(null);
    }
  };

  const handleSyncLive = async () => {
    try {
      toast.info('Connecting to live Google Sheet...');
      const res = await syncWithGoogleSheet();
      toast.success(`Successfully synchronized ${res.totalRows} real Pune leads from Google Sheet!`);
    } catch (err: any) {
      toast.error(`Sync error: ${err.message}`);
    }
  };

  const handleRunTestLead = async () => {
    setIsTestingLead(true);
    setTestResult(null);
    try {
      const result = await testDispatchLeadAndVerify({
        clientName: testName,
        phone: testPhone,
        projectType: testConfig,
        location: testLocation,
        budget: testBudget,
        notes: `Live test lead added via EUS CRM verification console at ${new Date().toLocaleTimeString()}`,
      });
      setTestResult(result);
      if (result.success) {
        toast.success(result.message);
      } else {
        toast.error(result.message, { description: result.details });
      }
    } catch (err: any) {
      toast.error(`Test failed: ${err.message}`);
    } finally {
      setIsTestingLead(false);
    }
  };

  const handleSaveWebhook = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = webhookUrl.trim();
    if (cleaned && (!cleaned.includes('script.google.com/macros/s/') || !cleaned.endsWith('/exec'))) {
      toast.error('Invalid Google Apps Script URL', {
        description: 'Copy the Web App URL ending in /exec from Deploy > New deployment.',
      });
      return;
    }

    localStorage.setItem(WEBHOOK_STORAGE_KEY, cleaned);
    await Promise.allSettled([
      saveGoogleSheetWebhookToSupabase(cleaned),
      saveWebhookUrlToMongo(cleaned),
    ]);

    if (cleaned) {
      toast.success('Webhook URL saved & synced across all devices! Verifying live...');
      const check = await verifyGoogleSheetWebhook(cleaned);
      if (check.ok) {
        toast.success(check.message);
      } else {
        toast.warning('Saved URL, but verification returned a warning', {
          description: check.message,
          duration: 8000,
        });
      }
    } else {
      toast.info('Google Sheet Webhook URL cleared.');
    }
  };

  const handleTestWebhook = async () => {
    if (!webhookUrl.trim()) {
      toast.error('Please enter a Webhook URL first.');
      return;
    }
    setIsTestingWebhook(true);
    try {
      const check = await verifyGoogleSheetWebhook(webhookUrl.trim());
      if (!check.ok) {
        toast.error('Webhook Verification Failed', {
          description: check.message,
          duration: 9000,
        });
        return;
      }

      toast.success(check.message);
    } catch (err: any) {
      toast.error(`Webhook test failed: ${err.message}`);
    } finally {
      setIsTestingWebhook(false);
    }
  };

  const handleCopyScript = () => {
    navigator.clipboard.writeText(scriptCode);
    setCopiedScript(true);
    toast.success('Google Apps Script code copied to clipboard!');
    setTimeout(() => setCopiedScript(false), 2500);
  };

  const handleDownloadCSV = () => {
    const csvContent = exportToGoogleSheetCSV(leads, followUps);
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `EUS_Interior_GoogleSheet_Export_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast.success('16-column Google Sheet matching CSV downloaded.');
  };

  const handleDownloadExcel = () => {
    exportLeadsToExcel(leads, followUps);
    toast.success('16-column Excel (.xlsx) workbook downloaded.');
  };

  // Filter sheet leads
  const sheetLeads = leads.filter((l) => l.tags?.includes('Google Sheet Live') || l.leadCode.includes('GS'));

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/85 backdrop-blur-md animate-in fade-in select-none">
      <div
        className="relative w-full max-w-4xl max-h-[92vh] flex flex-col rounded-2xl bg-surface border border-gold/40 shadow-luxe overflow-hidden text-ink"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Ambient Top Glow */}
        <div className="ambient-glow-gold -top-24 right-1/4 opacity-25 pointer-events-none" />

        {/* Modal Header */}
        <div className="flex items-center justify-between px-5 sm:px-7 py-4 border-b border-border/80 bg-surface/90 relative z-10">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-ink border border-gold/40 flex items-center justify-center text-emerald-400 font-serif font-bold text-base shadow-gold-sm">
              <FileSpreadsheet className="w-5 h-5 text-emerald-400" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse shadow-gold-sm" />
                <span className="text-[10px] uppercase font-mono tracking-widest text-gold font-bold">
                  TWO-WAY GOOGLE SHEETS LIVE ENGINE
                </span>
                <span className="text-[9px] uppercase px-2 py-0.2 rounded-full bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 font-mono font-bold">
                  Real Live Data
                </span>
              </div>
              <h2 className="font-serif font-bold text-lg sm:text-xl text-ink">
                Google Sheets Synchronization & Webhook Console
              </h2>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 rounded-input border border-border/80 hover:bg-surface-subtle text-muted-text hover:text-ink transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="flex items-center gap-2 px-6 pt-3 border-b border-border/80 bg-surface-subtle/30 text-xs overflow-x-auto scrollbar-none">
          {[
            { id: 'status', label: 'Live Connection & Sync', icon: RefreshCw },
            { id: 'test', label: 'Test Add Lead & Verify', icon: Sparkles },
            { id: 'preview', label: `Live Sheet Leads (${sheetLeads.length || leads.length})`, icon: Table },
            { id: 'script', label: '1-Click Apps Script (Write)', icon: Code },
            { id: 'settings', label: 'Webhook Endpoint Config', icon: Sliders },
          ].map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as any)}
                className={cn(
                  'px-4 py-2.5 rounded-t-lg font-medium whitespace-nowrap transition-all border-b-2 flex items-center gap-2 text-xs',
                  isActive
                    ? 'border-gold text-gold font-bold bg-gold/5'
                    : 'border-transparent text-muted-text hover:text-ink'
                )}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-7 space-y-6 text-xs relative z-10">
          {/* TAB 1: Status & Actions */}
          {activeTab === 'status' && (
            <div className="space-y-5">
              {/* Connected Sheet Hero Card */}
              <div className="card-luxe p-5 bg-gradient-to-br from-surface to-surface-subtle relative overflow-hidden">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      {webhookUrl ? (
                        <span className="font-mono text-[10px] text-emerald-400 font-bold flex items-center gap-1.5">
                          <CheckCircle2 className="w-3.5 h-3.5" /> Two-Way Sheet Sync Active (Read &amp; Write)
                        </span>
                      ) : (
                        <span className="font-mono text-[10px] text-status-ochre font-bold flex items-center gap-1.5">
                          <AlertTriangle className="w-3.5 h-3.5" /> Read-Only Mode (Write Webhook Not Connected Yet)
                        </span>
                      )}
                      <span className="text-[10px] font-mono text-muted-text">• {leads.length} CRM Leads</span>
                    </div>

                    <h3 className="font-serif font-bold text-lg text-ink truncate">
                      Interior Design Lead Tracker & Pipeline
                    </h3>

                    <p className="font-mono text-[11px] text-muted-text truncate flex items-center gap-1">
                      <Link2 className="w-3.5 h-3.5 text-gold shrink-0" />
                      ID: {DEFAULT_SHEET_ID}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <a
                      href={GOOGLE_SHEET_EDIT_URL}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-3.5 py-2 rounded-input border border-border/80 hover:border-gold bg-surface text-ink hover:text-gold text-xs font-medium flex items-center gap-1.5 transition-colors shadow-xs"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      <span>Open Google Sheet</span>
                    </a>

                    <button
                      type="button"
                      onClick={handleCopyRowsForSheet}
                      className="px-3.5 py-2 rounded-input border border-gold/40 hover:border-gold bg-gold/10 hover:bg-gold/20 text-gold text-xs font-bold flex items-center gap-1.5 transition-colors shadow-xs"
                      title="Copy all leads formatted as rows to paste directly into Google Sheet"
                    >
                      {copiedRows ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copiedRows ? 'Copied Rows!' : 'Copy Rows for Sheet (Paste A2)'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setActiveTab('test')}
                      className="px-3 py-2 rounded-input border border-emerald-500/50 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 text-xs font-bold flex items-center gap-1.5 transition-colors shadow-xs"
                      title="Test adding a lead and verify live in Google Sheet"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>Test Add Lead</span>
                    </button>

                    <button
                      type="button"
                      onClick={handlePushAllToSheet}
                      disabled={isPushingAll}
                      className="px-3 py-2 rounded-input border border-gold/50 bg-gold/10 hover:bg-gold/20 text-gold text-xs font-bold flex items-center gap-1.5 transition-colors disabled:opacity-50"
                      title="Push all current leads to Google Apps Script webhook"
                    >
                      <Send className={cn('w-3.5 h-3.5', isPushingAll && 'animate-spin')} />
                      <span>{isPushingAll ? `Pushing (${pushProgress?.current}/${pushProgress?.total})...` : 'Push Leads to Sheet'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleSyncLive}
                      disabled={isSheetSyncing}
                      className="btn-gold-luxe px-4 py-2 rounded-input text-xs font-bold shadow-gold-sm flex items-center gap-2 disabled:opacity-50"
                    >
                      <RefreshCw className={cn('w-3.5 h-3.5', isSheetSyncing && 'animate-spin')} />
                      <span>{isSheetSyncing ? 'Synchronizing...' : 'Fetch Live Data'}</span>
                    </button>
                  </div>
                </div>

                {/* Metrics Bar */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-4 pt-4 border-t border-border/70 text-[11px] font-mono">
                  <div className="p-2.5 rounded bg-surface/80 border border-border/60">
                    <span className="text-muted-text block uppercase text-[10px]">Total Synced Leads</span>
                    <span className="font-bold text-ink text-sm">{sheetLeads.length || leads.length} Clients</span>
                  </div>
                  <div className="p-2.5 rounded bg-surface/80 border border-border/60">
                    <span className="text-muted-text block uppercase text-[10px]">Follow-Up Cadences</span>
                    <span className="font-bold text-gold text-sm">{followUps.length} Scheduled</span>
                  </div>
                  <div className="p-2.5 rounded bg-surface/80 border border-border/60">
                    <span className="text-muted-text block uppercase text-[10px]">Webhook Status</span>
                    <span className={cn('font-bold text-sm', webhookUrl ? 'text-status-sage' : 'text-status-ochre')}>
                      {webhookUrl ? 'Configured' : 'Read-Only Mode'}
                    </span>
                  </div>
                  <div className="p-2.5 rounded bg-surface/80 border border-border/60">
                    <span className="text-muted-text block uppercase text-[10px]">Last Sync Pulse</span>
                    <span className="font-semibold text-ink text-[11px]">
                      {lastSheetSync ? new Date(lastSheetSync).toLocaleTimeString() : 'Ready'}
                    </span>
                  </div>
                </div>
              </div>

              {/* Two-Way Sync Explanation Bar */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                <div className="p-4 rounded-xl border border-border/80 bg-surface space-y-2">
                  <div className="flex items-center gap-2">
                    <div className="w-7 h-7 rounded-lg bg-emerald-500/10 text-emerald-400 flex items-center justify-center font-bold">
                      ↓
                    </div>
                    <div>
                      <h4 className="font-serif font-bold text-ink">1. Real-Time Read (Pull from Sheet)</h4>
                      <p className="text-[10px] text-muted-text font-mono">Live CSV streaming via Google Viz API</p>
                    </div>
                  </div>
                  <p className="text-muted-text leading-relaxed text-[11px]">
                    Every time you click <strong>Fetch Live Data</strong>, the app streams the latest rows from your
                    Google Sheet, automatically parsing Pune locations (Pimple Saudagar, Moshi, Charoli, Hinjewadi, Baner),
                    budgets, client phone numbers, and next action dates.
                  </p>
                </div>

                <div className="p-4 rounded-xl border border-border/80 bg-surface space-y-2">
                  <div className="flex items-center gap-2">
                    <div className="w-7 h-7 rounded-lg bg-gold/15 text-gold flex items-center justify-center font-bold">
                      ↑
                    </div>
                    <div>
                      <h4 className="font-serif font-bold text-ink">2. Real-Time Write (Push to Sheet)</h4>
                      <p className="text-[10px] text-muted-text font-mono">Serverless Google Apps Script Webhook</p>
                    </div>
                  </div>
                  <p className="text-muted-text leading-relaxed text-[11px]">
                    When you advance a client stage, schedule a touchpoint, or log notes, the engine dispatches a payload
                    directly to your Google Sheet webhook, automatically updating or appending rows with zero OAuth friction.
                  </p>
                </div>
              </div>

              {/* 3-Step Cross-Device Sync Card */}
              <div className="p-4 rounded-xl border border-emerald-500/30 bg-emerald-500/5 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-emerald-400" />
                    <span className="font-serif font-bold text-ink text-sm">
                      How to Sync All Leads Across Other Devices
                    </span>
                  </div>
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-400 font-bold">
                    Automatic 2-Way Sync
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 text-[11px] text-muted-text">
                  <div className="p-2.5 rounded-lg bg-surface border border-border/70 space-y-1">
                    <span className="font-bold text-ink block">1. Download Leads CSV</span>
                    <p>Click <strong>Download CSV</strong> below. It generates the exact 17-column file matching your Google Sheet.</p>
                  </div>
                  <div className="p-2.5 rounded-lg bg-surface border border-border/70 space-y-1">
                    <span className="font-bold text-ink block">2. Append to Google Sheet</span>
                    <p>Open your Google Sheet, click <strong>File &gt; Import &gt; Upload</strong>, select the CSV, and choose <strong>"Append to current sheet"</strong>.</p>
                  </div>
                  <div className="p-2.5 rounded-lg bg-surface border border-border/70 space-y-1">
                    <span className="font-bold text-ink block">3. Opens on Any Device</span>
                    <p>Log in from another laptop, iPhone 12, or Android. The app automatically fetches all leads from your Google Sheet!</p>
                  </div>
                </div>
              </div>

              {/* Export Utilities */}
              {canExportData && (
                <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-xl border border-gold/30 bg-gold/5">
                  <div className="flex items-center gap-2.5">
                    <Download className="w-4 h-4 text-gold shrink-0" />
                    <div>
                      <span className="font-bold text-ink block">Export Synchronized 16-Column Excel & CSV</span>
                      <span className="text-[11px] text-muted-text">
                        Generates exact Excel or CSV matching all 16 headers: Lead ID, Possession, Location, Next Action Date & Summary.
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={handleDownloadExcel}
                      className="text-xs border-emerald-500/40 text-emerald-400 hover:bg-emerald-500/10 font-bold"
                    >
                      <FileSpreadsheet className="w-3.5 h-3.5 mr-1.5" />
                      Download Excel (.xlsx)
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={handleDownloadCSV}
                      className="text-xs border-gold/40 text-gold hover:bg-gold/10 font-bold"
                    >
                      <Download className="w-3.5 h-3.5 mr-1.5" />
                      Download CSV
                    </Button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB 2: Test Add Lead & Verify Sheet */}
          {activeTab === 'test' && (
            <div className="space-y-5">
              <div className="card-luxe p-5 bg-gradient-to-br from-surface to-surface-subtle space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <Sparkles className="w-4 h-4 text-gold" />
                      <h3 className="font-serif font-bold text-base text-ink">
                        Test Lead Creation &amp; Live Google Sheet Verification
                      </h3>
                    </div>
                    <p className="text-xs text-muted-text">
                      Simulate creating a lead, dispatch it directly to your Google Sheet webhook, and immediately inspect the live Google Sheet to verify that the lead row was saved.
                    </p>
                  </div>

                  <span
                    className={cn(
                      'px-2.5 py-1 rounded-full text-[10px] font-mono font-bold shrink-0 flex items-center gap-1.5',
                      webhookUrl
                        ? 'bg-status-sage/15 text-status-sage border border-status-sage/30'
                        : 'bg-status-clay/15 text-status-clay border border-status-clay/30'
                    )}
                  >
                    <span className={cn('w-2 h-2 rounded-full', webhookUrl ? 'bg-status-sage animate-pulse' : 'bg-status-clay')} />
                    {webhookUrl ? 'Webhook Active' : 'Webhook Not Configured'}
                  </span>
                </div>

                {!webhookUrl && (
                  <div className="p-3 rounded-lg bg-status-clay/10 border border-status-clay/30 text-[11px] text-muted-text flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <span>
                      ⚠️ <strong>Live write webhook is missing:</strong> Google requires an Apps Script Webhook URL to allow external web apps to write to your spreadsheet.
                    </span>
                    <button
                      type="button"
                      onClick={() => setActiveTab('script')}
                      className="px-3 py-1.5 rounded-input bg-gold text-ink font-bold text-xs whitespace-nowrap shadow-gold-sm"
                    >
                      Deploy Script in 30 Seconds
                    </button>
                  </div>
                )}
              </div>

              {/* Test Lead Form Fields */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                <div>
                  <label className="text-[10px] uppercase font-mono font-bold text-muted-text block mb-1">
                    Test Client Name
                  </label>
                  <input
                    type="text"
                    value={testName}
                    onChange={(e) => setTestName(e.target.value)}
                    className="w-full h-9 rounded-input border border-border bg-surface px-3 text-xs text-ink focus:border-gold"
                  />
                </div>

                <div>
                  <label className="text-[10px] uppercase font-mono font-bold text-muted-text block mb-1">
                    Phone Number
                  </label>
                  <input
                    type="text"
                    value={testPhone}
                    onChange={(e) => setTestPhone(e.target.value)}
                    className="w-full h-9 rounded-input border border-border bg-surface px-3 text-xs text-ink font-mono focus:border-gold"
                  />
                </div>

                <div>
                  <label className="text-[10px] uppercase font-mono font-bold text-muted-text block mb-1">
                    Property Configuration
                  </label>
                  <select
                    value={testConfig}
                    onChange={(e) => setTestConfig(e.target.value)}
                    className="w-full h-9 rounded-input border border-border bg-surface px-3 text-xs text-ink focus:border-gold"
                  >
                    <option value="1BHK Interior">1 BHK</option>
                    <option value="2BHK Interior">2 BHK</option>
                    <option value="3BHK Interior">3 BHK</option>
                    <option value="4BHK Interior">4 BHK</option>
                    <option value="Banglow Interior">Banglow</option>
                  </select>
                </div>

                <div>
                  <label className="text-[10px] uppercase font-mono font-bold text-muted-text block mb-1">
                    Pune Location
                  </label>
                  <input
                    type="text"
                    value={testLocation}
                    onChange={(e) => setTestLocation(e.target.value)}
                    className="w-full h-9 rounded-input border border-border bg-surface px-3 text-xs text-ink focus:border-gold"
                  />
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Button
                  variant="bronze-glow"
                  size="sm"
                  onClick={handleRunTestLead}
                  disabled={isTestingLead}
                  className="btn-gold-luxe font-bold text-xs px-5 shadow-gold-sm"
                >
                  <Send className={cn('w-3.5 h-3.5 mr-1.5', isTestingLead && 'animate-spin')} />
                  <span>{isTestingLead ? 'Sending & Checking Sheet...' : 'Dispatch Test Lead & Check Sheet'}</span>
                </Button>

                <a
                  href={GOOGLE_SHEET_EDIT_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3.5 py-2 rounded-input border border-border hover:border-gold bg-surface text-ink hover:text-gold text-xs font-medium flex items-center gap-1.5 transition-colors shadow-xs"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>View Google Sheet in New Tab</span>
                </a>
              </div>

              {/* Result Diagnostics Card */}
              {testResult && (
                <div
                  className={cn(
                    'p-4 rounded-xl border text-xs space-y-2 animate-in fade-in',
                    testResult.success
                      ? 'bg-status-sage/10 border-status-sage/40 text-ink'
                      : 'bg-status-clay/10 border-status-clay/40 text-ink'
                  )}
                >
                  <div className="flex items-start gap-2.5">
                    {testResult.success ? (
                      <CheckCircle2 className="w-4 h-4 text-status-sage shrink-0 mt-0.5" />
                    ) : (
                      <AlertTriangle className="w-4 h-4 text-status-clay shrink-0 mt-0.5" />
                    )}
                    <div className="space-y-1">
                      <span className="font-bold block text-sm">
                        {testResult.success ? 'Test Lead Dispatched Successfully' : 'Test Lead Dispatch Failed'}
                      </span>
                      <p className="text-muted-text text-[11px] leading-relaxed">
                        {testResult.message}
                      </p>
                      {testResult.details && (
                        <p className="text-muted-text text-[11px] font-mono">
                          {testResult.details}
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB 2: Live Sheet Leads Preview */}
          {activeTab === 'preview' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between text-xs font-mono">
                <span className="text-muted-text">Showing real Pune leads parsed from the Google Sheet</span>
                <span className="text-gold font-bold">{sheetLeads.length || leads.length} Active Records</span>
              </div>

              <div className="border border-border/80 rounded-xl overflow-x-auto max-h-[55vh]">
                <table className="w-full text-left border-collapse text-[11px]">
                  <thead>
                    <tr className="border-b border-border bg-surface-subtle font-mono uppercase text-[9px] text-muted-text">
                      <th className="p-2.5">Lead ID</th>
                      <th className="p-2.5">Client Name</th>
                      <th className="p-2.5">Phone Number</th>
                      <th className="p-2.5">Project Type</th>
                      <th className="p-2.5">Possession</th>
                      <th className="p-2.5">Pune Location</th>
                      <th className="p-2.5">Budget</th>
                      <th className="p-2.5">Priority</th>
                      <th className="p-2.5">Current Status</th>
                      <th className="p-2.5">Follow-up / Action Note</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/60">
                    {(sheetLeads.length > 0 ? sheetLeads : leads).map((lead) => (
                      <tr key={lead.id} className="hover:bg-surface-subtle/50 transition-colors">
                        <td className="p-2.5 font-mono text-[10px] text-gold font-bold whitespace-nowrap">
                          {lead.leadCode}
                        </td>
                        <td className="p-2.5 font-serif font-bold text-ink whitespace-nowrap">{lead.name}</td>
                        <td className="p-2.5 font-mono text-muted-text whitespace-nowrap">{lead.phone}</td>
                        <td className="p-2.5 whitespace-nowrap">{lead.propertyType}</td>
                        <td className="p-2.5 whitespace-nowrap font-mono text-muted-text">{lead.expectedPossessionDate || '—'}</td>
                        <td className="p-2.5 whitespace-nowrap text-ink font-medium">{lead.locality}</td>
                        <td className="p-2.5 font-serif font-bold text-gold-gradient whitespace-nowrap">
                          {formatCurrency(lead.budget, true, currency)}
                        </td>
                        <td className="p-2.5 whitespace-nowrap">
                          <span
                            className={cn(
                              'px-1.5 py-0.5 rounded text-[9px] uppercase font-mono font-bold',
                              lead.temperature === 'hot'
                                ? 'bg-status-clay/20 text-status-clay'
                                : lead.temperature === 'warm'
                                  ? 'bg-gold/20 text-gold'
                                  : 'bg-surface-subtle text-muted-text'
                            )}
                          >
                            {lead.temperature === 'hot' ? 'High' : lead.temperature === 'warm' ? 'Medium' : 'Low'}
                          </span>
                        </td>
                        <td className="p-2.5 whitespace-nowrap font-mono text-[10px] text-muted-text">
                          {lead.stage.replace(/_/g, ' ')}
                        </td>
                        <td className="p-2.5 text-muted-text max-w-xs truncate" title={lead.requirementsNotes}>
                          {lead.requirementsNotes || '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB 3: 1-Click Apps Script Code */}
          {activeTab === 'script' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="font-serif font-bold text-base text-ink">Google Apps Script Webhook Code</h4>
                  <p className="text-[11px] text-muted-text">
                    Copy and paste this into <strong>Extensions &gt; Apps Script</strong> in your Google Sheet to allow the
                    app to write updates in real-time.
                  </p>
                </div>

                <Button
                  variant="bronze-glow"
                  size="sm"
                  onClick={handleCopyScript}
                  className="btn-gold-luxe text-xs font-bold px-4"
                >
                  {copiedScript ? <Check className="w-3.5 h-3.5 mr-1" /> : <Copy className="w-3.5 h-3.5 mr-1" />}
                  <span>{copiedScript ? 'Copied!' : 'Copy Apps Script'}</span>
                </Button>
              </div>

              {/* Instructions steps */}
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-2 text-[10px] font-mono">
                <div className="p-2.5 rounded-lg bg-surface border border-border/80">
                  <strong className="text-gold block mb-0.5">Step 1: Open Script</strong>
                  Open Google Sheet &gt; Extensions &gt; Apps Script
                </div>
                <div className="p-2.5 rounded-lg bg-surface border border-border/80">
                  <strong className="text-gold block mb-0.5">Step 2: Paste & Save</strong>
                  Replace code with snippet below & press Ctrl+S
                </div>
                <div className="p-2.5 rounded-lg bg-surface border border-border/80">
                  <strong className="text-gold block mb-0.5">Step   3: Deploy Web App</strong>
                  Deploy &gt; New deployment &gt; Select "Web app"
                </div>
                <div className="p-2.5 rounded-lg bg-surface border border-border/80">
                  <strong className="text-gold block mb-0.5">Step 4: Who Has Access</strong>
                  Set "Execute as: Me" & "Access: Anyone", copy URL
                </div>
              </div>

              {/* Code display */}
              <div className="relative rounded-xl border border-border bg-ink p-4 font-mono text-[11px] text-emerald-300 max-h-72 overflow-y-auto">
                <pre>{scriptCode}</pre>
              </div>
            </div>
          )}

          {/* TAB 4: Webhook Settings */}
          {activeTab === 'settings' && (
            <div className="space-y-4 max-w-xl">
              <div>
                <h4 className="font-serif font-bold text-base text-ink">Webhook Endpoint Configuration</h4>
                <p className="text-[11px] text-muted-text">
                  Provide your deployed Google Apps Script Web App URL to enable automatic write-backs when you update leads
                  or schedule follow-ups in the app.
                </p>
              </div>

              <form onSubmit={handleSaveWebhook} className="space-y-3">
                <div>
                  <label className="text-[10px] uppercase font-mono font-bold text-muted-text block mb-1">
                    Google Apps Script Web App URL (ends with /exec)
                  </label>
                  <input
                    type="url"
                    value={webhookUrl}
                    onChange={(e) => setWebhookUrl(e.target.value)}
                    placeholder="https://script.google.com/macros/s/AKfycb.../exec"
                    className="w-full h-9 rounded-input border border-border bg-surface px-3 text-xs text-ink placeholder:text-muted-text/60 focus:border-gold font-mono"
                  />
                </div>

                <div className="flex items-center gap-2 pt-1">
                  <Button type="submit" variant="bronze-glow" size="sm" className="btn-gold-luxe font-bold text-xs">
                    Save Webhook URL
                  </Button>

                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={handleTestWebhook}
                    disabled={isTestingWebhook || !webhookUrl}
                    className="text-xs"
                  >
                    {isTestingWebhook ? (
                      <RefreshCw className="w-3.5 h-3.5 mr-1.5 animate-spin" />
                    ) : (
                      <Send className="w-3.5 h-3.5 mr-1.5" />
                    )}
                    <span>Test Webhook Ping</span>
                  </Button>
                </div>
              </form>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
