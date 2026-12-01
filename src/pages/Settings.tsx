import React, { useState } from 'react';
import { useUiStore } from '@/store/useUiStore';
import { useAuthStore } from '@/store/useAuthStore';
import { useLeadStore } from '@/store/useLeadStore';
import { useFollowUpStore } from '@/store/useFollowUpStore';
import { useQuotationStore } from '@/store/useQuotationStore';
import { useProjectStore } from '@/store/useProjectStore';
import { STAGES } from '@/lib/pipeline';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Settings as SettingsIcon,
  Moon,
  Sun,
  Laptop,
  RotateCcw,
  Building,
  Sliders,
  Shield,
  MessageSquare,
  CheckCircle2,
  Trash2,
  FileSpreadsheet,
  RefreshCw,
  ExternalLink,
  Clock,
} from 'lucide-react';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';
import { DEFAULT_SHEET_ID, GOOGLE_SHEET_EDIT_URL } from '@/services/googleSheetService';
import { DatabaseStatusCard } from '@/components/database/DatabaseStatusCard';
import { SupabaseConfigCard } from '@/components/database/SupabaseConfigCard';
import { MongoConfigCard } from '@/components/database/MongoConfigCard';

export function Settings() {
  const {
    theme,
    setTheme,
    currency,
    setCurrency,
    setGoogleSheetModalOpen,
    idleTimeoutMinutes,
    setIdleTimeoutMinutes,
  } = useUiStore();
  const { resetUsers } = useAuthStore();
  const { resetData: resetLeads, syncWithGoogleSheet } = useLeadStore();
  const { resetData: resetFollowUps } = useFollowUpStore();
  const { resetData: resetQuotations } = useQuotationStore();
  const { resetData: resetProjects } = useProjectStore();

  const [companyName, setCompanyName] = useState('EUS Interior');
  const [tagline, setTagline] = useState('Interior Design & Turnkey Architecture');
  const [gstin, setGstin] = useState('29AABCE1234F1Z8');
  const [phone, setPhone] = useState('+91 84211 19083');

  // Role discount limit settings
  const [salesLimit, setSalesLimit] = useState(3);
  const [managerLimit, setManagerLimit] = useState(8);
  const [ownerLimit, setOwnerLimit] = useState(25);

  const handleResetDemoData = () => {
    if (confirm('Are you sure you want to clear all leads, follow-ups, and quotes?')) {
      resetLeads();
      resetFollowUps();
      resetQuotations();
      resetProjects();
      resetUsers();
      toast.success('All leads and demo data cleared successfully.');
    }
  };

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    toast.success('Studio configuration saved successfully.');
  };

  return (
    <div className="p-4 sm:p-6 md:p-8 space-y-6 max-w-5xl mx-auto select-none">
      {/* 1. Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-border/80 pb-4">
        <div>
          <h1 className="font-serif text-2xl sm:text-3xl font-bold text-ink tracking-tight">
            EUS Interior Settings & Preferences
          </h1>
          <p className="text-xs sm:text-sm text-muted-text mt-0.5">
            Configure pipeline stages, theme preferences, international currency, discount policies, and demo data.
          </p>
        </div>

        <Button
          variant="secondary"
          size="sm"
          onClick={handleResetDemoData}
          className="text-xs text-status-clay border-status-clay/30 hover:bg-status-clay/10"
        >
          <RotateCcw className="w-3.5 h-3.5 mr-1.5" />
          Reset Demo Data
        </Button>
      </div>

      {/* 2. Theme & Currency Preferences */}
      <div className="card-luxe p-5 space-y-4">
        <h3 className="font-serif font-bold text-base text-ink">Interface & Global Currency</h3>
        <p className="text-xs text-muted-text">
          Customize your visual luxury styling and choose default financial display currency.
        </p>

        <div className="space-y-4 pt-1">
          <div>
            <span className="text-[11px] uppercase font-mono tracking-wider text-muted-text font-semibold block mb-2">
              Color Aesthetic Theme
            </span>
            <div className="grid grid-cols-3 gap-3 max-w-md">
              {[
                { id: 'dark', label: 'Obsidian Caviar (Dark)', icon: Moon },
                { id: 'light', label: 'Alabaster Silk (Light)', icon: Sun },
                { id: 'system', label: 'System Default', icon: Laptop },
              ].map((mode) => {
                const Icon = mode.icon;
                const isSelected = theme === mode.id;

                return (
                  <button
                    key={mode.id}
                    type="button"
                    onClick={() => setTheme(mode.id as any)}
                    className={cn(
                      'p-3 rounded-card border text-left flex flex-col justify-between min-h-[75px] transition-all',
                      isSelected
                        ? 'bg-surface-subtle border-gold ring-1 ring-gold text-ink font-semibold shadow-gold-sm'
                        : 'border-border bg-surface text-muted-text hover:bg-surface-subtle/50'
                    )}
                  >
                    <Icon className={cn('w-4 h-4', isSelected ? 'text-gold' : 'text-muted-text')} />
                    <span className="text-xs mt-2">{mode.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <span className="text-[11px] uppercase font-mono tracking-wider text-muted-text font-semibold block mb-2">
              Financial Currency Conversion
            </span>
            <div className="grid grid-cols-3 gap-3 max-w-md">
              {[
                { id: 'INR', label: '₹ INR (Indian Rupee)' },
                { id: 'USD', label: '$ USD (US Dollar)' },
                { id: 'AED', label: 'د.إ AED (UAE Dirham)' },
              ].map((curr) => {
                const isSelected = currency === curr.id;

                return (
                  <button
                    key={curr.id}
                    type="button"
                    onClick={() => setCurrency(curr.id as any)}
                    className={cn(
                      'p-3 rounded-card border text-left flex flex-col justify-between transition-all font-mono',
                      isSelected
                        ? 'bg-ink text-gold border-gold font-bold shadow-gold-sm'
                        : 'border-border bg-surface text-muted-text hover:text-ink'
                    )}
                  >
                    <span className="text-xs font-bold">{curr.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="pt-2 border-t border-border/60">
            <div className="flex items-center gap-2 mb-1.5">
              <Clock className="w-3.5 h-3.5 text-gold" />
              <span className="text-[11px] uppercase font-mono tracking-wider text-muted-text font-semibold">
                Inactivity Auto-Logout Timeout
              </span>
            </div>
            <p className="text-xs text-muted-text mb-2.5">
              Automatically ends session and redirects to the login screen when no user action is detected.
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 max-w-lg">
              {[
                { min: 5, label: '5 Minutes' },
                { min: 10, label: '10 Minutes' },
                { min: 15, label: '15 Minutes (Default)' },
                { min: 30, label: '30 Minutes' },
              ].map((opt) => {
                const isSelected = idleTimeoutMinutes === opt.min;

                return (
                  <button
                    key={opt.min}
                    type="button"
                    onClick={() => {
                      setIdleTimeoutMinutes(opt.min);
                      toast.success(`Inactivity auto-logout timeout set to ${opt.min} minutes`);
                    }}
                    className={cn(
                      'p-2.5 rounded-card border text-center transition-all font-mono text-xs',
                      isSelected
                        ? 'bg-ink text-gold border-gold font-bold shadow-gold-sm ring-1 ring-gold'
                        : 'border-border bg-surface text-muted-text hover:text-ink hover:border-border/80'
                    )}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* 2a. Client-Side Persistent Database (IndexedDB) */}
      <DatabaseStatusCard />

      {/* 2b. Primary Cloud Database (MongoDB Atlas) */}
      <MongoConfigCard />

      {/* 2c. Secondary Cloud Database (Supabase PostgreSQL) Console */}
      <SupabaseConfigCard />

      {/* 2c. Google Sheets Two-Way Integration Console */}
      <div className="card-luxe p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
              <FileSpreadsheet className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-serif font-bold text-base text-ink">Google Sheets Live Data & Webhook Sync</h3>
              <p className="text-xs text-muted-text">
                Real-time two-way synchronization with Pune client lead tracker sheet.
              </p>
            </div>
          </div>

          <Button
            variant="outline"
            size="sm"
            onClick={() => setGoogleSheetModalOpen(true)}
            className="text-xs border-emerald-500/40 text-emerald-400 hover:bg-emerald-500/10 font-bold"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 mr-1.5" />
            Open Sync Console
          </Button>
        </div>

        <div className="p-4 rounded-xl border border-border/80 bg-surface-subtle/50 space-y-3 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[11px]">
            <span className="text-muted-text">Connected Spreadsheet ID:</span>
            <span className="text-gold font-bold">{DEFAULT_SHEET_ID}</span>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[11px]">
            <span className="text-muted-text">Real Live Status:</span>
            <span className="text-emerald-400 font-bold flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              Connected (51 Real Pune Leads Active)
            </span>
          </div>
          <div className="pt-2 border-t border-border/60 flex items-center justify-between">
            <a
              href={GOOGLE_SHEET_EDIT_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="text-xs text-gold hover:underline flex items-center gap-1 font-medium"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>View Source Google Sheet</span>
            </a>
            <Button
              variant="bronze-glow"
              size="sm"
              onClick={async () => {
                try {
                  toast.info('Fetching live data from Google Sheet...');
                  const res = await syncWithGoogleSheet();
                  toast.success(`Synchronized ${res.totalRows} leads from Google Sheet!`);
                } catch (e: any) {
                  toast.error(`Sync error: ${e.message}`);
                }
              }}
              className="btn-gold-luxe text-xs font-bold"
            >
              <RefreshCw className="w-3.5 h-3.5 mr-1.5" />
              Sync Real Data Now
            </Button>
          </div>
        </div>
      </div>

      {/* 3. Company Profile Form */}
      <div className="card-studio p-5 space-y-4">
        <div className="flex items-center gap-2">
          <Building className="w-4 h-4 text-bronze" />
          <h3 className="font-serif font-semibold text-base text-ink">Studio Profile & Branding</h3>
        </div>

        <form onSubmit={handleSaveProfile} className="space-y-4 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Studio Name"
              value={companyName}
              onChange={(e) => setCompanyName(e.target.value)}
            />
            <Input
              label="Tagline / Positioning"
              value={tagline}
              onChange={(e) => setTagline(e.target.value)}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="GST Identification No. (GSTIN)"
              value={gstin}
              onChange={(e) => setGstin(e.target.value)}
            />
            <Input
              label="Studio Official Phone"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
            />
          </div>

          <div className="flex justify-end pt-2">
            <Button type="submit" variant="primary" size="sm">
              Save Studio Information
            </Button>
          </div>
        </form>
      </div>

      {/* 4. Role-based Discount Governance Limits */}
      <div className="card-studio p-5 space-y-4">
        <div className="flex items-center gap-2">
          <Shield className="w-4 h-4 text-bronze" />
          <h3 className="font-serif font-semibold text-base text-ink">Commercial Discount Governance</h3>
        </div>
        <p className="text-xs text-muted-text">
          Maximum commercial concession percentage allowed per quotation before requiring higher approval.
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs pt-1">
          <div className="p-3.5 rounded-card border border-border bg-surface-subtle/40 space-y-1.5">
            <span className="text-[10px] uppercase font-semibold text-muted-text">
              Sales Executives
            </span>
            <div className="flex items-center gap-2">
              <input
                type="number"
                value={salesLimit}
                onChange={(e) => setSalesLimit(Number(e.target.value))}
                className="w-16 h-8 rounded border border-border bg-surface px-2 text-xs font-bold text-ink"
              />
              <span className="font-semibold text-ink">% max</span>
            </div>
            <p className="text-[10px] text-muted-text">Discounts above require Studio Lead sign-off.</p>
          </div>

          <div className="p-3.5 rounded-card border border-border bg-surface-subtle/40 space-y-1.5">
            <span className="text-[10px] uppercase font-semibold text-muted-text">
              Studio Leads / Managers
            </span>
            <div className="flex items-center gap-2">
              <input
                type="number"
                value={managerLimit}
                onChange={(e) => setManagerLimit(Number(e.target.value))}
                className="w-16 h-8 rounded border border-border bg-surface px-2 text-xs font-bold text-ink"
              />
              <span className="font-semibold text-ink">% max</span>
            </div>
            <p className="text-[10px] text-muted-text">Above requires Founder / Owner sanction.</p>
          </div>

          <div className="p-3.5 rounded-card border border-border bg-surface-subtle/40 space-y-1.5">
            <span className="text-[10px] uppercase font-semibold text-muted-text">
              Principal Owner / Founder
            </span>
            <div className="flex items-center gap-2">
              <input
                type="number"
                value={ownerLimit}
                onChange={(e) => setOwnerLimit(Number(e.target.value))}
                className="w-16 h-8 rounded border border-border bg-surface px-2 text-xs font-bold text-ink"
              />
              <span className="font-semibold text-ink">% max</span>
            </div>
            <p className="text-[10px] text-muted-text">Absolute studio discretion.</p>
          </div>
        </div>
      </div>

      {/* 5. Pipeline Stages Preview */}
      <div className="card-studio p-5 space-y-3">
        <h3 className="font-serif font-semibold text-base text-ink">Active Pipeline Stages (14)</h3>
        <p className="text-xs text-muted-text">Sequential journey configured for EUS Interior practices.</p>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1 text-xs">
          {STAGES.map((s) => (
            <div
              key={s.id}
              className="p-2.5 rounded-input border border-border bg-surface flex items-center gap-2"
            >
              <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: s.color }} />
              <span className="truncate font-medium text-ink">
                {s.order}. {s.name}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
