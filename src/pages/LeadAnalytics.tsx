import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useLeadStore } from '@/store/useLeadStore';
import { useFollowUpStore } from '@/store/useFollowUpStore';
import { useQuotationStore } from '@/store/useQuotationStore';
import { useAuthStore } from '@/store/useAuthStore';
import { useUiStore } from '@/store/useUiStore';
import { usePermission } from '@/hooks/usePermission';
import { formatCurrency, cn } from '@/lib/utils';
import { getStageConfig } from '@/lib/pipeline';
import { computeLeadPerformanceAnalytics } from '@/lib/leadPerformanceAnalytics';
import { hydrateStoresFromDatabase } from '@/services/dataSyncService';
import { MonogramAvatar } from '@/components/leads/MonogramAvatar';
import { TemperatureBadge, StageBadge } from '@/components/leads/StageBadges';
import { Button } from '@/components/ui/button';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip as RechartsTooltip,
  Legend,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import {
  Activity as ActivityIcon,
  ShieldCheck,
  Users,
  PhoneCall,
  PhoneOff,
  MapPin,
  XCircle,
  Trophy,
  FileText,
  Download,
  RefreshCw,
  ArrowUpRight,
  Filter,
  TrendingUp,
  Layers,
} from 'lucide-react';
import { toast } from 'sonner';
import { subDays, startOfMonth, isAfter, isBefore, parseISO, format } from 'date-fns';

type DatePreset = 'all' | 'this_month' | 'last_30' | 'last_90' | 'custom';
type DrillStatus = 'all' | 'connected' | 'not_connected' | 'site_visited' | 'visit_scheduled' | 'won' | 'lost';

const DISTRIBUTION_COLORS = ['#6B8F71', '#D4AF37', '#38BDF8', '#C07A5B', '#F43F5E'];

export function LeadAnalytics() {
  const navigate = useNavigate();
  const { isAdmin } = usePermission();
  const leads = useLeadStore((s) => s.leads);
  const activities = useLeadStore((s) => s.activities);
  const followUps = useFollowUpStore((s) => s.followUps);
  const quotations = useQuotationStore((s) => s.quotations);
  const users = useAuthStore((s) => s.users);
  const currency = useUiStore((s) => s.currency);

  const [datePreset, setDatePreset] = useState<DatePreset>('all');
  const [customFrom, setCustomFrom] = useState<string>(() => format(subDays(new Date(), 30), 'yyyy-MM-dd'));
  const [customTo, setCustomTo] = useState<string>(() => format(new Date(), 'yyyy-MM-dd'));
  const [sourceFilter, setSourceFilter] = useState<string>('all');
  const [assigneeFilter, setAssigneeFilter] = useState<string>('all');
  const [drillStatus, setDrillStatus] = useState<DrillStatus>('all');
  const [isSyncing, setIsSyncing] = useState(false);

  const availableSources = useMemo(() => {
    const set = new Set<string>([
      'Meta Ads',
      'Google Ads',
      'Instagram',
      'Website',
      'Channel Partner',
      'Broker / Consultant',
      'Reference',
      'Walk-in',
      'Architect Partner',
    ]);
    leads.forEach((l) => {
      if (l.source) set.add(l.source);
    });
    return Array.from(set);
  }, [leads]);

  const filteredLeads = useMemo(() => {
    const now = new Date();
    let fromDate: Date | null = null;
    let toDate: Date | null = null;

    if (datePreset === 'this_month') {
      fromDate = startOfMonth(now);
    } else if (datePreset === 'last_30') {
      fromDate = subDays(now, 30);
    } else if (datePreset === 'last_90') {
      fromDate = subDays(now, 90);
    } else if (datePreset === 'custom') {
      if (customFrom) fromDate = parseISO(`${customFrom}T00:00:00`);
      if (customTo) toDate = parseISO(`${customTo}T23:59:59`);
    }

    return leads.filter((l) => {
      if (sourceFilter !== 'all' && l.source !== sourceFilter) return false;
      if (assigneeFilter !== 'all' && l.assignedTo !== assigneeFilter) return false;

      if (fromDate || toDate) {
        const created = l.createdAt ? new Date(l.createdAt) : null;
        if (!created || isNaN(created.getTime())) return true;
        if (fromDate && isBefore(created, fromDate)) return false;
        if (toDate && isAfter(created, toDate)) return false;
      }

      return true;
    });
  }, [leads, datePreset, customFrom, customTo, sourceFilter, assigneeFilter]);

  const summary = useMemo(() => {
    return computeLeadPerformanceAnalytics({
      leads: filteredLeads,
      activities,
      followUps,
      quotations,
      users,
    });
  }, [filteredLeads, activities, followUps, quotations, users]);

  const channelChartData = useMemo(() => {
    return summary.bySource.map((row) => ({
      name: row.source.length > 14 ? `${row.source.slice(0, 13)}…` : row.source,
      fullSource: row.source,
      Connected: row.connected,
      'Not Connected': row.notConnected,
      'Site Visited': row.siteVisited,
      Won: row.won,
      Lost: row.lost,
      'Visit %': row.siteVisitPercent,
      'Win %': row.wonPercent,
    }));
  }, [summary.bySource]);

  const outcomeDonutData = useMemo(() => {
    const connectedActive = Math.max(0, summary.connectedCount - summary.siteVisitedCount - summary.wonCount);
    const items = [
      { name: 'Site Visited', value: summary.siteVisitedCount },
      { name: 'Won / Booked', value: summary.wonCount },
      { name: 'Connected (In Progress)', value: connectedActive },
      { name: 'Not Connected', value: summary.notConnectedCount },
      { name: 'Lost', value: summary.lostCount },
    ];
    return items.filter((d) => d.value > 0);
  }, [summary]);

  const drilledLeads = useMemo(() => {
    return summary.classifiedLeads.filter((item) => {
      switch (drillStatus) {
        case 'connected':
          return item.isConnected;
        case 'not_connected':
          return item.isNotConnected;
        case 'site_visited':
          return item.isSiteVisited;
        case 'visit_scheduled':
          return item.isSiteVisitScheduled;
        case 'won':
          return item.isWon;
        case 'lost':
          return item.isLost;
        default:
          return true;
      }
    });
  }, [summary.classifiedLeads, drillStatus]);

  if (!isAdmin) {
    return (
      <div className="p-12 text-center text-muted-text space-y-3">
        <h2 className="font-serif text-2xl text-ink">Admin Access Only</h2>
        <p className="text-xs max-w-md mx-auto">
          The Lead Performance &amp; Channel Analytics Dashboard is restricted to Studio Administrators and Owners.
        </p>
        <Button size="sm" variant="outline" onClick={() => navigate('/leads')}>
          Back to Pipeline
        </Button>
      </div>
    );
  }

  const handleSyncNow = async () => {
    setIsSyncing(true);
    try {
      await hydrateStoresFromDatabase();
      toast.success('Analytics synchronized live with MongoDB Atlas!');
    } finally {
      setIsSyncing(false);
    }
  };

  const handleExportCsv = () => {
    const lines: string[] = [];
    lines.push('EUS Interior CRM — Admin Lead Performance Analytics');
    lines.push(`Generated,${new Date().toLocaleString('en-IN')}`);
    lines.push(`Filter Source,${sourceFilter},Date Range,${datePreset}`);
    lines.push('');
    lines.push('SUMMARY METRIC,COUNT,PERCENTAGE,VALUE (INR)');
    lines.push(`Total Leads,${summary.totalLeads},100%,${summary.totalPipelineValue}`);
    lines.push(`Connected Leads,${summary.connectedCount},${summary.connectedPercent}%,`);
    lines.push(`Not Connected Leads,${summary.notConnectedCount},${summary.notConnectedPercent}%,`);
    lines.push(`Site Visits Scheduled,${summary.siteVisitScheduledCount},,`);
    lines.push(`Site Visited,${summary.siteVisitedCount},${summary.siteVisitPercent}%,`);
    lines.push(`Quotations Sent,${summary.quotedCount},${summary.quotedPercent}%,`);
    lines.push(`Bookings Won,${summary.wonCount},${summary.wonPercent}%,${summary.wonValue}`);
    lines.push(`Lost Leads,${summary.lostCount},${summary.lostPercent}%,${summary.lostValue}`);
    lines.push('');
    lines.push('LEAD SOURCE,TOTAL LEADS,SHARE %,CONNECTED,CONNECT %,NOT CONNECTED,NOT CONNECT %,VISIT SCHEDULED,SITE VISITED,VISIT %,QUOTED,WON,WIN %,LOST,LOSS %,PIPELINE VALUE (INR)');
    for (const s of summary.bySource) {
      lines.push(
        `"${s.source}",${s.totalLeads},${s.sharePercent}%,${s.connected},${s.connectedPercent}%,${s.notConnected},${s.notConnectedPercent}%,${s.siteVisitScheduled},${s.siteVisited},${s.siteVisitPercent}%,${s.quoted},${s.won},${s.wonPercent}%,${s.lost},${s.lostPercent}%,${s.pipelineValue}`
      );
    }

    const blob = new Blob(['\uFEFF' + lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `EUS_Admin_Lead_Analytics_${format(new Date(), 'yyyy-MM-dd')}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success('Lead Performance Matrix exported to CSV.');
  };

  const userNameById = new Map(users.map((u) => [u.id, u.name]));

  return (
    <div className="p-4 sm:p-6 lg:p-8 space-y-6 max-w-[1600px] mx-auto select-none">
      {/* 1. Admin Header Banner */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-surface via-surface to-surface-subtle border border-gold/40 shadow-luxe p-5 sm:p-7">
        <div className="ambient-glow-gold -top-24 -right-12 opacity-35" />
        <div className="relative z-10 flex flex-col xl:flex-row xl:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-gold/15 text-gold border border-gold/40 text-[10px] font-mono font-bold uppercase">
                <ShieldCheck className="w-3 h-3" /> Admin Only Intelligence
              </span>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/30 text-[10px] font-mono font-bold">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" /> LIVE MONGODB SYNC
              </span>
            </div>
            <h1 className="font-serif text-2xl sm:text-3xl font-bold text-ink tracking-tight">
              Lead Performance &amp; Channel Analytics
            </h1>
            <p className="text-xs sm:text-sm text-muted-text max-w-2xl">
              Live funnel metrics across <strong>Meta Ads</strong>, <strong>Google Ads</strong>, referrals &amp; studio channels — tracking Connected, Not Connected, Site Visits, Quotations, Bookings &amp; Lost counts with conversion percentages.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleSyncNow}
              disabled={isSyncing}
              className="text-xs border-emerald-500/40 text-emerald-400 hover:bg-emerald-500/10"
            >
              <RefreshCw className={cn('w-3.5 h-3.5 mr-1.5', isSyncing && 'animate-spin')} />
              <span>{isSyncing ? 'Syncing...' : 'Sync Live Data'}</span>
            </Button>

            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={handleExportCsv}
              className="text-xs border-gold/40 text-gold"
            >
              <Download className="w-3.5 h-3.5 mr-1.5" />
              <span>Export CSV Report</span>
            </Button>
          </div>
        </div>

        {/* Interactive Filter Strip */}
        <div className="relative z-10 mt-5 pt-4 border-t border-border/70 flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-1.5 text-xs text-muted-text mr-1">
            <Filter className="w-3.5 h-3.5 text-gold" />
            <span className="font-mono uppercase text-[10px] font-bold">Filters:</span>
          </div>

          <div className="flex items-center p-1 rounded-input bg-surface border border-border text-[11px] font-mono flex-wrap">
            {[
              { id: 'all' as DatePreset, label: 'All Time' },
              { id: 'this_month' as DatePreset, label: 'This Month' },
              { id: 'last_30' as DatePreset, label: '30 Days' },
              { id: 'last_90' as DatePreset, label: '90 Days' },
              { id: 'custom' as DatePreset, label: 'Custom Dates' },
            ].map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setDatePreset(p.id)}
                className={cn(
                  'px-2.5 py-1 rounded-[7px] transition-colors',
                  datePreset === p.id
                    ? 'bg-ink text-gold font-bold'
                    : 'text-muted-text hover:text-ink'
                )}
              >
                {p.label}
              </button>
            ))}
          </div>

          {datePreset === 'custom' && (
            <div className="flex items-center gap-1.5 text-xs font-mono">
              <input
                type="date"
                value={customFrom}
                onChange={(e) => setCustomFrom(e.target.value)}
                className="h-8 px-2 rounded-input border border-border bg-surface text-xs text-ink"
              />
              <span className="text-muted-text">to</span>
              <input
                type="date"
                value={customTo}
                onChange={(e) => setCustomTo(e.target.value)}
                className="h-8 px-2 rounded-input border border-border bg-surface text-xs text-ink"
              />
            </div>
          )}

          <select
            value={sourceFilter}
            onChange={(e) => setSourceFilter(e.target.value)}
            className="h-8 rounded-input border border-border bg-surface px-2.5 text-xs text-ink focus:outline-none focus:border-gold"
          >
            <option value="all">All Lead Types (Meta, Google, etc.)</option>
            {availableSources.map((src) => (
              <option key={src} value={src}>
                {src}
              </option>
            ))}
          </select>

          <select
            value={assigneeFilter}
            onChange={(e) => setAssigneeFilter(e.target.value)}
            className="h-8 rounded-input border border-border bg-surface px-2.5 text-xs text-ink focus:outline-none focus:border-gold"
          >
            <option value="all">All Consultants</option>
            {users.map((u) => (
              <option key={u.id} value={u.id}>
                {u.name}
              </option>
            ))}
          </select>

          {(datePreset !== 'all' || sourceFilter !== 'all' || assigneeFilter !== 'all') && (
            <button
              type="button"
              onClick={() => {
                setDatePreset('all');
                setSourceFilter('all');
                setAssigneeFilter('all');
              }}
              className="text-xs text-gold hover:underline font-medium px-2"
            >
              Reset Filters
            </button>
          )}
        </div>
      </div>

      {/* 2. Core Outcome KPI Cards (Count + Percentage) */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-7 gap-3">
        {[
          {
            label: 'Total Leads',
            value: summary.totalLeads,
            sub: `${formatCurrency(summary.totalPipelineValue, true, currency)} value`,
            pctText: '100%',
            icon: Users,
            tone: 'border-gold/30 text-gold',
            drill: 'all' as DrillStatus,
          },
          {
            label: 'Connected',
            value: summary.connectedCount,
            sub: 'Spoke / engaged leads',
            pctText: `${summary.connectedPercent}%`,
            icon: PhoneCall,
            tone: 'border-emerald-500/30 text-emerald-400',
            drill: 'connected' as DrillStatus,
          },
          {
            label: 'Not Connected',
            value: summary.notConnectedCount,
            sub: `${summary.untouchedCount} new • ${summary.attemptedCount} tried`,
            pctText: `${summary.notConnectedPercent}%`,
            icon: PhoneOff,
            tone: 'border-amber-500/30 text-amber-400',
            drill: 'not_connected' as DrillStatus,
          },
          {
            label: 'Site Visited',
            value: summary.siteVisitedCount,
            sub: `${summary.siteVisitScheduledCount} scheduled`,
            pctText: `${summary.siteVisitPercent}%`,
            icon: MapPin,
            tone: 'border-sky-500/30 text-sky-400',
            drill: 'site_visited' as DrillStatus,
          },
          {
            label: 'Quoted',
            value: summary.quotedCount,
            sub: 'BOQ / Estimate shared',
            pctText: `${summary.quotedPercent}%`,
            icon: FileText,
            tone: 'border-purple-500/30 text-purple-400',
            drill: 'all' as DrillStatus,
          },
          {
            label: 'Won / Booked',
            value: summary.wonCount,
            sub: formatCurrency(summary.wonValue, true, currency),
            pctText: `${summary.wonPercent}%`,
            icon: Trophy,
            tone: 'border-status-sage/40 text-status-sage',
            drill: 'won' as DrillStatus,
          },
          {
            label: 'Lost Leads',
            value: summary.lostCount,
            sub: formatCurrency(summary.lostValue, true, currency),
            pctText: `${summary.lostPercent}%`,
            icon: XCircle,
            tone: 'border-status-clay/40 text-status-clay',
            drill: 'lost' as DrillStatus,
          },
        ].map((card) => {
          const Icon = card.icon;
          const isSelected = drillStatus === card.drill && card.drill !== 'all';
          return (
            <button
              key={card.label}
              type="button"
              onClick={() => setDrillStatus(card.drill)}
              className={cn(
                'card-luxe p-3.5 text-left transition-all hover:border-gold/50 flex flex-col justify-between gap-2',
                isSelected && 'ring-1 ring-gold border-gold'
              )}
            >
              <div className="flex items-center justify-between gap-1">
                <span className="text-[10px] font-mono uppercase tracking-wider text-muted-text truncate">
                  {card.label}
                </span>
                <Icon className={cn('w-3.5 h-3.5 shrink-0', card.tone.split(' ')[1])} />
              </div>
              <div className="flex items-baseline justify-between gap-1">
                <span className="font-serif text-2xl font-bold text-ink tabular-nums">
                  {card.value}
                </span>
                <span
                  className={cn(
                    'text-[11px] font-mono font-bold px-1.5 py-0.5 rounded border',
                    card.tone
                  )}
                >
                  {card.pctText}
                </span>
              </div>
              <span className="text-[10px] text-muted-text truncate block">{card.sub}</span>
            </button>
          );
        })}
      </div>

      {/* 3. Visual Channel Comparison Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Stacked / Grouped Channel Performance Chart */}
        <div className="card-luxe p-5 lg:col-span-2 flex flex-col justify-between">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
            <div>
              <h3 className="font-serif font-bold text-base text-ink flex items-center gap-2">
                <ActivityIcon className="w-4 h-4 text-gold" />
                <span>Channel Outcome Breakdown (Meta Ads, Google Ads &amp; All Sources)</span>
              </h3>
              <p className="text-xs text-muted-text">
                Compare Connected vs Not Connected vs Site Visited vs Won vs Lost volume across every lead channel
              </p>
            </div>
          </div>

          {channelChartData.length === 0 ? (
            <div className="h-64 flex items-center justify-center text-xs text-muted-text">
              No leads match the active date/channel filter.
            </div>
          ) : (
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={channelChartData} margin={{ top: 10, right: 10, left: -15, bottom: 5 }}>
                  <XAxis dataKey="name" stroke="rgb(var(--muted-text))" fontSize={11} tickLine={false} />
                  <YAxis stroke="rgb(var(--muted-text))" fontSize={11} tickLine={false} allowDecimals={false} />
                  <RechartsTooltip
                    contentStyle={{
                      backgroundColor: 'rgb(var(--surface))',
                      borderColor: 'rgba(212, 175, 55, 0.4)',
                      borderRadius: '10px',
                      fontSize: '12px',
                      color: 'rgb(var(--ink))',
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: '11px' }} />
                  <Bar dataKey="Connected" fill="#34D399" radius={[3, 3, 0, 0]} />
                  <Bar dataKey="Not Connected" fill="#F59E0B" radius={[3, 3, 0, 0]} />
                  <Bar dataKey="Site Visited" fill="#38BDF8" radius={[3, 3, 0, 0]} />
                  <Bar dataKey="Won" fill="#D4AF37" radius={[3, 3, 0, 0]} />
                  <Bar dataKey="Lost" fill="#F43F5E" radius={[3, 3, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        {/* Connectivity & Visit Health Donut + Site Visit Leaderboard */}
        <div className="card-luxe p-5 flex flex-col justify-between space-y-4">
          <div>
            <h3 className="font-serif font-bold text-base text-ink flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-gold" />
              <span>Lead Status Distribution</span>
            </h3>
            <p className="text-xs text-muted-text">
              Live ratio of Site Visits, Active Connected, Not Connected &amp; Lost
            </p>
          </div>

          {outcomeDonutData.length === 0 ? (
            <div className="h-44 flex items-center justify-center text-xs text-muted-text">
              No lead data available.
            </div>
          ) : (
            <div className="h-44">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={outcomeDonutData}
                    cx="50%"
                    cy="50%"
                    innerRadius={45}
                    outerRadius={70}
                    paddingAngle={3}
                    dataKey="value"
                  >
                    {outcomeDonutData.map((entry, idx) => (
                      <Cell key={entry.name} fill={DISTRIBUTION_COLORS[idx % DISTRIBUTION_COLORS.length]} />
                    ))}
                  </Pie>
                  <RechartsTooltip
                    formatter={(val: any) => [`${val} Leads`, 'Count']}
                    contentStyle={{
                      backgroundColor: 'rgb(var(--surface))',
                      borderColor: 'rgb(var(--border))',
                      borderRadius: '10px',
                      fontSize: '11px',
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}

          <div className="space-y-2 border-t border-border/70 pt-3">
            <span className="text-[10px] font-mono uppercase text-muted-text font-bold block">
              Top Channels by Site Visit Rate %
            </span>
            {summary.bySource
              .slice()
              .sort((a, b) => b.siteVisitPercent - a.siteVisitPercent)
              .slice(0, 4)
              .map((row) => (
                <div key={row.source} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-ink truncate">{row.source}</span>
                    <span className="font-mono text-[11px] text-sky-400 font-bold">
                      {row.siteVisited}/{row.totalLeads} ({row.siteVisitPercent}%)
                    </span>
                  </div>
                  <div className="w-full h-1.5 rounded-full bg-surface-subtle overflow-hidden">
                    <div
                      className="h-full rounded-full bg-sky-400"
                      style={{ width: `${Math.min(100, row.siteVisitPercent)}%` }}
                    />
                  </div>
                </div>
              ))}
          </div>
        </div>
      </div>

      {/* 4. Master Lead Type Performance Matrix Table */}
      <div className="card-luxe p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h3 className="font-serif font-bold text-lg text-ink flex items-center gap-2">
              <Layers className="w-4 h-4 text-gold" />
              <span>Lead Type Performance Matrix (All Sources)</span>
            </h3>
            <p className="text-xs text-muted-text">
              Click any channel row (e.g. Meta Ads or Google Ads) to filter the entire analytics dashboard to that channel.
            </p>
          </div>
          {sourceFilter !== 'all' && (
            <Button size="sm" variant="outline" onClick={() => setSourceFilter('all')} className="text-xs">
              Show All Channels
            </Button>
          )}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[920px]">
            <thead>
              <tr className="border-b border-border/80 text-[10px] font-mono uppercase tracking-wider text-muted-text">
                <th className="py-2.5 pr-3">Lead Type / Source</th>
                <th className="py-2.5 px-2 text-right">Total</th>
                <th className="py-2.5 px-2 text-right">Connected (%)</th>
                <th className="py-2.5 px-2 text-right">Not Connected (%)</th>
                <th className="py-2.5 px-2 text-right">Visit Scheduled</th>
                <th className="py-2.5 px-2 text-right">Site Visited (%)</th>
                <th className="py-2.5 px-2 text-right">Quoted</th>
                <th className="py-2.5 px-2 text-right">Won (%)</th>
                <th className="py-2.5 px-2 text-right">Lost (%)</th>
                <th className="py-2.5 pl-2 text-right">Pipeline Value</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/50 text-xs">
              {summary.bySource.length === 0 ? (
                <tr>
                  <td colSpan={10} className="py-8 text-center text-muted-text">
                    No lead data found for selected filters.
                  </td>
                </tr>
              ) : (
                summary.bySource.map((row) => (
                  <tr
                    key={row.source}
                    onClick={() => setSourceFilter(sourceFilter === row.source ? 'all' : row.source)}
                    className={cn(
                      'cursor-pointer transition-colors hover:bg-surface-subtle/60',
                      sourceFilter === row.source && 'bg-gold/10'
                    )}
                  >
                    <td className="py-3 pr-3 font-semibold text-ink">
                      <div className="flex items-center gap-2">
                        <span>{row.source}</span>
                        <span className="text-[10px] font-mono text-muted-text">
                          ({row.sharePercent}%)
                        </span>
                      </div>
                    </td>
                    <td className="py-3 px-2 text-right font-mono font-bold text-ink">{row.totalLeads}</td>
                    <td className="py-3 px-2 text-right font-mono text-emerald-400 font-semibold">
                      {row.connected} <span className="text-[10px] opacity-80">({row.connectedPercent}%)</span>
                    </td>
                    <td className="py-3 px-2 text-right font-mono text-amber-400">
                      {row.notConnected} <span className="text-[10px] opacity-80">({row.notConnectedPercent}%)</span>
                    </td>
                    <td className="py-3 px-2 text-right font-mono text-ink">{row.siteVisitScheduled}</td>
                    <td className="py-3 px-2 text-right font-mono text-sky-400 font-bold">
                      {row.siteVisited} <span className="text-[10px] opacity-90">({row.siteVisitPercent}%)</span>
                    </td>
                    <td className="py-3 px-2 text-right font-mono text-purple-400">{row.quoted}</td>
                    <td className="py-3 px-2 text-right font-mono text-gold font-bold">
                      {row.won} <span className="text-[10px] opacity-90">({row.wonPercent}%)</span>
                    </td>
                    <td className="py-3 px-2 text-right font-mono text-status-clay">
                      {row.lost} <span className="text-[10px] opacity-90">({row.lostPercent}%)</span>
                    </td>
                    <td className="py-3 pl-2 text-right font-mono font-semibold text-ink">
                      {formatCurrency(row.pipelineValue, true, currency)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* 5. Consultant Efficiency & Lost Reason Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="card-luxe p-5 lg:col-span-2 space-y-4">
          <h3 className="font-serif font-bold text-base text-ink">
            Consultant Contact &amp; Site Visit Efficiency
          </h3>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[580px]">
              <thead>
                <tr className="border-b border-border/80 text-[10px] font-mono uppercase text-muted-text">
                  <th className="py-2 pr-3">Consultant</th>
                  <th className="py-2 px-2 text-right">Assigned</th>
                  <th className="py-2 px-2 text-right">Connected (%)</th>
                  <th className="py-2 px-2 text-right">Not Connected</th>
                  <th className="py-2 px-2 text-right">Site Visited (%)</th>
                  <th className="py-2 px-2 text-right">Won</th>
                  <th className="py-2 pl-2 text-right">Lost</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/50 text-xs">
                {summary.byAssignee.map((a) => (
                  <tr key={a.userId} className="hover:bg-surface-subtle/40">
                    <td className="py-2.5 pr-3 font-medium text-ink">{a.name}</td>
                    <td className="py-2.5 px-2 text-right font-mono font-bold">{a.totalLeads}</td>
                    <td className="py-2.5 px-2 text-right font-mono text-emerald-400">
                      {a.connected} ({a.connectedPercent}%)
                    </td>
                    <td className="py-2.5 px-2 text-right font-mono text-amber-400">{a.notConnected}</td>
                    <td className="py-2.5 px-2 text-right font-mono text-sky-400 font-semibold">
                      {a.siteVisited} ({a.siteVisitPercent}%)
                    </td>
                    <td className="py-2.5 px-2 text-right font-mono text-gold font-bold">{a.won}</td>
                    <td className="py-2.5 pl-2 text-right font-mono text-status-clay">{a.lost}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="card-luxe p-5 space-y-4">
          <h3 className="font-serif font-bold text-base text-ink">
            Lost Lead Reasons ({summary.lostCount})
          </h3>
          {summary.lostReasons.length === 0 ? (
            <p className="text-xs text-muted-text py-6 text-center">
              Zero lost leads in the selected range.
            </p>
          ) : (
            <div className="space-y-3">
              {summary.lostReasons.map((r) => (
                <div key={r.reason} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-ink truncate">{r.reason}</span>
                    <span className="font-mono text-status-clay font-bold">
                      {r.count} ({r.percent}%)
                    </span>
                  </div>
                  <div className="w-full h-1.5 rounded-full bg-surface-subtle overflow-hidden">
                    <div
                      className="h-full rounded-full bg-status-clay"
                      style={{ width: `${Math.min(100, r.percent)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* 6. Live Lead Drill-Down Inspector */}
      <div className="card-luxe p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="font-serif font-bold text-base text-ink">
              Lead Drill-Down Inspector ({drilledLeads.length})
            </h3>
            <p className="text-xs text-muted-text">
              Inspect exact leads under Connected, Not Connected, Site Visited, Scheduled, Won, or Lost
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {[
              { id: 'all' as DrillStatus, label: `All (${summary.totalLeads})` },
              { id: 'connected' as DrillStatus, label: `Connected (${summary.connectedCount})` },
              { id: 'not_connected' as DrillStatus, label: `Not Connected (${summary.notConnectedCount})` },
              { id: 'site_visited' as DrillStatus, label: `Visited (${summary.siteVisitedCount})` },
              { id: 'visit_scheduled' as DrillStatus, label: `Visit Scheduled (${summary.siteVisitScheduledCount})` },
              { id: 'won' as DrillStatus, label: `Won (${summary.wonCount})` },
              { id: 'lost' as DrillStatus, label: `Lost (${summary.lostCount})` },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setDrillStatus(tab.id)}
                className={cn(
                  'px-2.5 py-1 rounded-chip text-[10px] font-mono border transition-colors',
                  drillStatus === tab.id
                    ? 'bg-ink text-gold border-gold/50 font-bold'
                    : 'bg-surface border-border text-muted-text hover:text-ink'
                )}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="divide-y divide-border/60 max-h-[380px] overflow-y-auto">
          {drilledLeads.length === 0 ? (
            <p className="py-8 text-center text-xs text-muted-text">
              No leads in this category.
            </p>
          ) : (
            drilledLeads.slice(0, 50).map(({ lead, isConnected, isSiteVisited, isLost }) => (
              <div
                key={lead.id}
                onClick={() => navigate(`/leads/${lead.id}`)}
                className="py-2.5 px-2 flex flex-col sm:flex-row sm:items-center justify-between gap-2 hover:bg-surface-subtle/50 rounded-lg cursor-pointer transition-colors"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <MonogramAvatar name={lead.name} stageId={lead.stage} size="sm" />
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-semibold text-xs text-ink truncate">{lead.name}</span>
                      <span className="text-[10px] font-mono text-muted-text">{lead.leadCode}</span>
                      <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-surface-subtle border border-border text-ink">
                        {lead.source}
                      </span>
                    </div>
                    <p className="text-[11px] text-muted-text truncate">
                      {lead.phone} • {lead.locality} • {lead.propertyType} • Assigned:{' '}
                      {userNameById.get(lead.assignedTo) || 'Unassigned'}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0 flex-wrap">
                  <TemperatureBadge temperature={lead.temperature} />
                  <StageBadge stageId={lead.stage} />
                  {isSiteVisited && (
                    <span className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-sky-500/15 text-sky-400 border border-sky-500/30 font-bold">
                      VISITED
                    </span>
                  )}
                  {!isConnected && !isLost && (
                    <span className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-400 border border-amber-500/30 font-bold">
                      NOT CONNECTED
                    </span>
                  )}
                  <span className="text-xs font-mono font-bold text-gold">
                    {formatCurrency(lead.budget, true, currency)}
                  </span>
                  <ArrowUpRight className="w-3.5 h-3.5 text-muted-text" />
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
