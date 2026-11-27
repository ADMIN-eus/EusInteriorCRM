import React, { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuthStore } from '@/store/useAuthStore';
import { useLeadStore } from '@/store/useLeadStore';
import { useFollowUpStore } from '@/store/useFollowUpStore';
import { useQuotationStore } from '@/store/useQuotationStore';
import { useUiStore } from '@/store/useUiStore';
import { usePermission } from '@/hooks/usePermission';
import { formatCurrency, daysSince } from '@/lib/utils';
import { STAGES, PIPELINE_PHASES } from '@/lib/pipeline';
import { MonogramAvatar } from '@/components/leads/MonogramAvatar';
import { TemperatureBadge, StageBadge } from '@/components/leads/StageBadges';
import {
  Flame,
  CalendarCheck,
  Compass,
  FileText,
  CheckCircle2,
  TrendingUp,
  AlertTriangle,
  ArrowUpRight,
  Clock,
  Sparkles,
  Users,
  Building,
  Target,
  FileCheck,
  ChevronRight,
  Phone,
  MessageSquare,
  ShieldAlert,
  Zap,
  Globe2,
  Gem,
  Award,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip as RechartsTooltip,
  PieChart,
  Pie,
  Cell,
  AreaChart,
  Area,
} from 'recharts';
import { format, isToday, parseISO } from 'date-fns';

export function Dashboard() {
  const { currentUser, users } = useAuthStore();
  const leads = useLeadStore((s) => s.leads);
  const followUps = useFollowUpStore((s) => s.followUps);
  const quotations = useQuotationStore((s) => s.quotations);
  const { isOwner, isManager, isSalesExecutive } = usePermission();
  const { currency, setExecutiveBriefingOpen, setQuickAddModalOpen } = useUiStore();
  const navigate = useNavigate();

  const [timeHorizon, setTimeHorizon] = useState<'month' | 'quarter' | 'year'>('month');

  // Filter leads based on role - memoized
  const relevantLeads = useMemo(() => {
    return isOwner || isManager
      ? leads
      : leads.filter((l) => l.assignedTo === currentUser.id);
  }, [isOwner, isManager, leads, currentUser.id]);

  // Today's focus metrics - memoized
  const todayFollowUps = useMemo(() => {
    return followUps.filter(
      (f) =>
        (isOwner || isManager || f.assignedTo === currentUser.id) &&
        f.status === 'pending' &&
        isToday(parseISO(`${f.dueDate}T00:00:00`))
    );
  }, [followUps, isOwner, isManager, currentUser.id]);

  const hotUntouchedLeads = useMemo(() => {
    return relevantLeads.filter(
      (l) => l.temperature === 'hot' && l.stage === 'new_lead' && daysSince(l.createdAt) <= 1
    );
  }, [relevantLeads]);

  const upcomingSiteVisits = useMemo(() => {
    return relevantLeads.filter(
      (l) => l.stage === 'site_visit_scheduled' && l.siteVisitDate
    );
  }, [relevantLeads]);

  // Key performance metrics - memoized
  const activeLeads = useMemo(() => {
    return relevantLeads.filter((l) => l.stage !== 'lost' && l.stage !== 'post_handover');
  }, [relevantLeads]);

  const grossPipelineValuation = useMemo(() => {
    return activeLeads.reduce((sum, l) => sum + (l.budget || 0), 0);
  }, [activeLeads]);

  const totalRevenueMonth = useMemo(() => {
    return relevantLeads
      .filter((l) => l.stage === 'booking_token' || l.phase === 'delivery')
      .reduce((sum, l) => sum + (l.budget || 0), 0);
  }, [relevantLeads]);

  const newLeadsMonth = useMemo(() => relevantLeads.filter((l) => l.stage === 'new_lead').length, [relevantLeads]);
  const siteVisitsCount = useMemo(() => {
    return relevantLeads.filter(
      (l) => l.stage === 'site_visit_scheduled' || l.stage === 'site_visit_done'
    ).length;
  }, [relevantLeads]);
  const quotationsOutCount = useMemo(() => relevantLeads.filter((l) => l.stage === 'quotation_sent').length, [relevantLeads]);
  const bookingsCount = useMemo(() => relevantLeads.filter((l) => l.stage === 'booking_token').length, [relevantLeads]);

  const totalWon = useMemo(() => relevantLeads.filter((l) => l.stage === 'booking_token' || l.phase === 'delivery').length, [relevantLeads]);
  const totalClosed = useMemo(() => {
    return relevantLeads.filter(
      (l) => l.stage === 'booking_token' || l.phase === 'delivery' || l.stage === 'lost'
    ).length;
  }, [relevantLeads]);
  const conversionRate = totalClosed > 0 ? Math.round((totalWon / totalClosed) * 100) : 38;

  // Probability weighted pipeline value
  const weightedPipeline = useMemo(() => {
    return relevantLeads.reduce(
      (sum, l) => sum + (l.expectedValue * (l.winProbability / 100)),
      0
    );
  }, [relevantLeads]);

  const avgDealSize = activeLeads.length > 0 ? grossPipelineValuation / activeLeads.length : 0;

  // Funnel Data by Phase - memoized
  const funnelData = useMemo(() => {
    return PIPELINE_PHASES.map((p) => {
      const phaseLeads = relevantLeads.filter((l) => l.phase === p.id);
      const totalVal = phaseLeads.reduce((sum, l) => sum + (l.budget || 0), 0);
      return {
        name: p.name,
        count: phaseLeads.length,
        value: totalVal,
        formattedVal: formatCurrency(totalVal, true, currency),
      };
    });
  }, [relevantLeads, currency]);

  // Source Distribution Data - memoized
  const sourceChartData = useMemo(() => {
    const sourceMap: Record<string, number> = {};
    relevantLeads.forEach((l) => {
      sourceMap[l.source] = (sourceMap[l.source] || 0) + 1;
    });
    return Object.entries(sourceMap).map(([name, value]) => ({ name, value }));
  }, [relevantLeads]);
  const SOURCE_COLORS = ['#D4AF37', '#60A5FA', '#34D399', '#F59E0B', '#F43F5E', '#A78BFA', '#9A742B', '#38BDF8'];

  // Monthly trend data - memoized
  const monthlyTrendData = useMemo(() => {
    return [
      { month: 'Jun', bookings: 7800000, target: 8000000 },
      { month: 'Jul', bookings: 9200000, target: 8500000 },
      { month: 'Aug', bookings: 8400000, target: 9000000 },
      { month: 'Sep', bookings: 11200000, target: 10000000 },
      { month: 'Oct', bookings: totalRevenueMonth, target: isOwner ? 15000000 : currentUser.target },
    ];
  }, [totalRevenueMonth, isOwner, currentUser.target]);

  // Top Whale Accounts (Premier Showcase) - memoized
  const whaleDeals = useMemo(() => {
    return [...activeLeads]
      .sort((a, b) => (b.budget || 0) - (a.budget || 0))
      .slice(0, 3);
  }, [activeLeads]);

  return (
    <div className="p-4 sm:p-6 lg:p-8 space-y-6 max-w-[1600px] mx-auto select-none">
      {/* 1. $100B Hero Architectural Panorama Banner */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-surface via-surface to-surface-subtle border border-gold/40 shadow-luxe p-6 sm:p-8">
        {/* Ambient Golden Aura */}
        <div className="ambient-glow-gold -top-24 -right-12 opacity-40" />
        <div className="ambient-glow-gold -bottom-24 -left-12 opacity-30" />

        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <div className="flex items-center gap-2.5">
              <span className="w-2 h-2 rounded-full bg-gold animate-pulse" />
              <span className="text-[10px] sm:text-[11px] font-mono uppercase tracking-[0.22em] text-gold font-bold">
                EUS INTERIOR • PIPELINE INTELLIGENCE
              </span>
              <span className="text-border">|</span>
              <span className="text-[10px] font-mono text-status-sage font-medium">
                SLA Compliance: 99.2%
              </span>
            </div>

            <h1 className="text-2xl sm:text-4xl font-serif font-bold text-ink tracking-tight">
              Welcome, <span className="text-gold-gradient">{currentUser.name.split(' ')[0]}</span>.
            </h1>

            <p className="text-xs sm:text-sm text-muted-text leading-relaxed">
              Interior project pipeline is exceptionally positioned. Managing{' '}
              <strong className="text-ink font-semibold">
                {activeLeads.length} active interior leads
              </strong>{' '}
              with a gross valuation of{' '}
              <strong className="text-gold-gradient font-semibold">
                {formatCurrency(grossPipelineValuation, true, currency)}
              </strong>
              .
            </p>
          </div>

          {/* Quick Action Ribbon */}
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center p-1 rounded-input bg-surface-subtle border border-border text-xs font-mono">
              {(['month', 'quarter', 'year'] as const).map((t) => (
                <button
                  key={t}
                  onClick={() => setTimeHorizon(t)}
                  className={`px-3 py-1 rounded-[8px] transition-all capitalize ${timeHorizon === t
                      ? 'bg-ink text-gold border border-gold/40 font-semibold shadow-sm'
                      : 'text-muted-text hover:text-ink'
                    }`}
                >
                  {t === 'month' ? 'This Month' : t === 'quarter' ? 'Q4 Runway' : 'Annual'}
                </button>
              ))}
            </div>

            <button
              onClick={() => setExecutiveBriefingOpen(true)}
              className="flex items-center gap-2 px-4 py-2.5 rounded-input border border-gold/40 bg-gold/10 hover:bg-gold/20 text-gold text-xs font-semibold shadow-gold-sm transition-all"
            >
              <Sparkles className="w-3.5 h-3.5 text-gold" />
              <span>Executive Briefing</span>
            </button>

            <button
              onClick={() => setQuickAddModalOpen(true)}
              className="btn-gold-luxe flex items-center gap-2 px-4 py-2.5 rounded-input text-xs font-bold shadow-gold-sm tracking-wide"
            >
              <Gem className="w-3.5 h-3.5 stroke-[2.5]" />
              <span>Register VIP Lead</span>
            </button>
          </div>
        </div>

        {/* Live Studio Ticker Pills */}
        <div className="relative z-10 grid grid-cols-2 sm:grid-cols-4 gap-3 mt-6 pt-5 border-t border-border/80">
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-lg bg-gold/10 border border-gold/30 flex items-center justify-center text-gold text-xs font-mono font-bold">
              ₹
            </div>
            <div>
              <span className="text-[10px] text-muted-text uppercase font-mono block">
                Avg Mandate Size
              </span>
              <span className="text-xs font-serif font-bold text-ink tabular-nums">
                {formatCurrency(avgDealSize, true, currency)}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-lg bg-status-sage/10 border border-status-sage/30 flex items-center justify-center text-status-sage text-xs">
              <TrendingUp className="w-3.5 h-3.5" />
            </div>
            <div>
              <span className="text-[10px] text-muted-text uppercase font-mono block">
                Closing Velocity
              </span>
              <span className="text-xs font-serif font-bold text-ink">
                18.4 Days <span className="text-status-sage text-[10px] font-mono">(-4d)</span>
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-lg bg-status-ochre/10 border border-status-ochre/30 flex items-center justify-center text-status-ochre text-xs">
              <Compass className="w-3.5 h-3.5" />
            </div>
            <div>
              <span className="text-[10px] text-muted-text uppercase font-mono block">
                Active Site Visits
              </span>
              <span className="text-xs font-serif font-bold text-ink">
                {upcomingSiteVisits.length} Confirmed
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-lg bg-status-clay/10 border border-status-clay/30 flex items-center justify-center text-status-clay text-xs">
              <Flame className="w-3.5 h-3.5" />
            </div>
            <div>
              <span className="text-[10px] text-muted-text uppercase font-mono block">
                Hot First Contacts
              </span>
              <span className="text-xs font-serif font-bold text-status-clay">
                {hotUntouchedLeads.length} Action Needed
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* 2. $100B Primary KPI Command Tiles */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3.5">
        {/* KPI 1: Gross Active Pipeline */}
        <div className="card-luxe p-4 flex flex-col justify-between group">
          <div className="flex items-center justify-between">
            <span className="text-[10px] uppercase font-mono font-semibold tracking-wider text-muted-text">
              Gross Pipeline
            </span>
            <span className="text-gold opacity-60 group-hover:opacity-100 transition-opacity">✦</span>
          </div>
          <div className="my-2">
            <span className="font-serif text-xl sm:text-2xl font-bold text-gold-gradient tabular-nums block">
              {formatCurrency(grossPipelineValuation, true, currency)}
            </span>
            <span className="text-[10px] text-status-sage font-mono flex items-center gap-1 mt-0.5">
              <ArrowUpRight className="w-3 h-3" /> +24.8% YoY
            </span>
          </div>
          <span className="text-[10px] text-muted-text font-mono truncate">
            {activeLeads.length} active opportunities
          </span>
        </div>

        {/* KPI 2: Weighted Revenue */}
        <div className="card-luxe p-4 flex flex-col justify-between group">
          <div className="flex items-center justify-between">
            <span className="text-[10px] uppercase font-mono font-semibold tracking-wider text-muted-text">
              Weighted Value
            </span>
            <Award className="w-3.5 h-3.5 text-muted-text group-hover:text-status-sage transition-colors" />
          </div>
          <div className="my-2">
            <span className="font-serif text-xl sm:text-2xl font-bold text-ink tabular-nums block">
              {formatCurrency(weightedPipeline, true, currency)}
            </span>
            <span className="text-[10px] text-muted-text font-mono block mt-0.5">
              Risk-weighted capital
            </span>
          </div>
          <span className="text-[10px] text-status-sage font-mono truncate">
            High confidence index
          </span>
        </div>

        {/* KPI 3: Site Visits */}
        <div className="card-luxe p-4 flex flex-col justify-between group">
          <div className="flex items-center justify-between">
            <span className="text-[10px] uppercase font-mono font-semibold tracking-wider text-muted-text">
              Site Visits
            </span>
            <Compass className="w-3.5 h-3.5 text-status-slate" />
          </div>
          <div className="my-2">
            <span className="font-serif text-xl sm:text-2xl font-bold text-ink tabular-nums block">
              {siteVisitsCount}
            </span>
            <span className="text-[10px] text-status-sage font-mono flex items-center gap-1 mt-0.5">
              <ArrowUpRight className="w-3 h-3" /> +12% this mo
            </span>
          </div>
          <span className="text-[10px] text-muted-text font-mono truncate">
            Laser scanning active
          </span>
        </div>

        {/* KPI 4: Active Proposals */}
        <div className="card-luxe p-4 flex flex-col justify-between group">
          <div className="flex items-center justify-between">
            <span className="text-[10px] uppercase font-mono font-semibold tracking-wider text-muted-text">
              Quotations Sent
            </span>
            <FileText className="w-3.5 h-3.5 text-status-ochre" />
          </div>
          <div className="my-2">
            <span className="font-serif text-xl sm:text-2xl font-bold text-ink tabular-nums block">
              {quotationsOutCount}
            </span>
            <span className="text-[10px] text-status-ochre font-mono block mt-0.5">
              Under negotiation
            </span>
          </div>
          <span className="text-[10px] text-muted-text font-mono truncate">
            Avg margin: 34.2%
          </span>
        </div>

        {/* KPI 5: Bookings Won */}
        <div className="card-luxe p-4 flex flex-col justify-between group">
          <div className="flex items-center justify-between">
            <span className="text-[10px] uppercase font-mono font-semibold tracking-wider text-muted-text">
              Bookings Signed
            </span>
            <CheckCircle2 className="w-3.5 h-3.5 text-status-sage" />
          </div>
          <div className="my-2">
            <span className="font-serif text-xl sm:text-2xl font-bold text-gold tabular-nums block">
              {bookingsCount}
            </span>
            <span className="text-[10px] text-status-sage font-mono flex items-center gap-1 mt-0.5">
              <ArrowUpRight className="w-3 h-3" /> 100% token verified
            </span>
          </div>
          <span className="text-[10px] text-muted-text font-mono truncate">
            Ready for GFC contract
          </span>
        </div>

        {/* KPI 6: Win Ratio */}
        <div className="card-luxe p-4 flex flex-col justify-between group">
          <div className="flex items-center justify-between">
            <span className="text-[10px] uppercase font-mono font-semibold tracking-wider text-muted-text">
              Studio Win Rate
            </span>
            <Zap className="w-3.5 h-3.5 text-gold" />
          </div>
          <div className="my-2">
            <span className="font-serif text-xl sm:text-2xl font-bold text-ink tabular-nums block">
              {conversionRate}%
            </span>
            <span className="text-[10px] text-status-sage font-mono block mt-0.5">
              Benchmark: 25%
            </span>
          </div>
          <span className="text-[10px] text-muted-text font-mono truncate">
            Industry leading
          </span>
        </div>
      </div>

      {/* 3. Whale Account Radar & Strategic AI Concierge Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Premier Whale Deals (Top 3 Multi-Crore Projects) */}
        <div className="card-luxe p-5 lg:col-span-2 flex flex-col">
          <div className="flex items-center justify-between pb-4 border-b border-border/80">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-gold/15 border border-gold/40 flex items-center justify-center text-gold">
                <Gem className="w-4 h-4" />
              </div>
              <div>
                <h2 className="font-serif font-bold text-base text-ink">
                  Premier Architectural Accounts Radar
                </h2>
                <p className="text-xs text-muted-text">
                  Highest capital valuation mandates currently in pipeline
                </p>
              </div>
            </div>

            <button
              onClick={() => navigate('/leads')}
              className="text-xs text-gold hover:text-gold-light flex items-center gap-1 font-semibold transition-colors"
            >
              <span>Explore All {activeLeads.length} Deals</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="divide-y divide-border/60 my-2">
            {whaleDeals.map((lead) => {
              const designer = users.find((u) => u.id === lead.assignedTo);
              return (
                <div
                  key={lead.id}
                  onClick={() => navigate(`/leads/${lead.id}`)}
                  className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-surface-subtle/50 px-2 rounded-lg transition-colors cursor-pointer group"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <MonogramAvatar name={lead.name} stageId={lead.stage} size="md" />
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-serif font-bold text-sm text-ink group-hover:text-gold transition-colors truncate">
                          {lead.name}
                        </span>
                        <span className="font-mono text-[10px] text-muted-text">
                          {lead.leadCode}
                        </span>
                        <span className="text-[10px] px-2 py-0.5 rounded-full bg-gold/10 text-gold border border-gold/30 font-medium">
                          {lead.propertyType}
                        </span>
                      </div>
                      <p className="text-xs text-muted-text mt-0.5 truncate">
                        {lead.locality}, {lead.city} • Carpet: {lead.carpetArea.toLocaleString()} sq ft • Assigned to {designer?.name}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                    <div className="text-left sm:text-right">
                      <span className="font-serif font-bold text-base text-gold-gradient tabular-nums block">
                        {formatCurrency(lead.budget, true, currency)}
                      </span>
                      <span className="text-[10px] text-muted-text font-mono">
                        Win Prob: {lead.winProbability}%
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <StageBadge stageId={lead.stage} size="sm" />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="mt-auto pt-3 border-t border-border/80 flex items-center justify-between text-xs text-muted-text">
            <span className="font-mono text-[11px]">
              Top 3 accounts represent {formatCurrency(whaleDeals.reduce((s, l) => s + (l.budget || 0), 0), true, currency)}
            </span>
            <button
              onClick={() => navigate('/quotations')}
              className="text-xs text-gold hover:underline font-medium"
            >
              View Active Proposals &rarr;
            </button>
          </div>
        </div>

        {/* AI Strategic Concierge / Intelligence Feed */}
        <div className="card-luxe p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-2 pb-3 border-b border-border/80 mb-3">
              <Sparkles className="w-4 h-4 text-gold" />
              <h2 className="font-serif font-bold text-base text-ink">
                EUS AI Concierge
              </h2>
            </div>
            <p className="text-xs text-muted-text mb-4">
              Real-time strategic cues to maximize deal velocity
            </p>

            <div className="space-y-3">
              <div className="p-3 rounded-card bg-surface-subtle/80 border border-border/80 text-xs space-y-1">
                <div className="flex items-center justify-between text-gold font-mono text-[10px] font-semibold">
                  <span>HIGH PRIORITY OPPORTUNITY</span>
                  <span>TODAY</span>
                </div>
                <p className="text-ink font-medium">
                  Vikramaditya Roy (₹2.5 Cr Penthouse)
                </p>
                <p className="text-muted-text text-[11px] leading-relaxed">
                  Interactive 3D presentation viewed 3x today. Schedule virtual walkthrough presentation before 6:00 PM.
                </p>
              </div>

              <div className="p-3 rounded-card bg-surface-subtle/80 border border-border/80 text-xs space-y-1">
                <div className="flex items-center justify-between text-status-sage font-mono text-[10px] font-semibold">
                  <span>MATERIAL CURATION</span>
                  <span>48H SLA</span>
                </div>
                <p className="text-ink font-medium">
                  Radhika Goenka (₹1.8 Cr Villa)
                </p>
                <p className="text-muted-text text-[11px] leading-relaxed">
                  Quotation in review. Dispatching physical Italian marble & veneer sample box recommended.
                </p>
              </div>

              <div className="p-3 rounded-card bg-surface-subtle/80 border border-border/80 text-xs space-y-1">
                <div className="flex items-center justify-between text-status-clay font-mono text-[10px] font-semibold">
                  <span>UNTOUCHED LEAD ALERT</span>
                  <span>SLA WARNING</span>
                </div>
                <p className="text-ink font-medium">
                  {hotUntouchedLeads[0]?.name || 'Dr. Sameer Khan'} (High Intent)
                </p>
                <p className="text-muted-text text-[11px] leading-relaxed">
                  Inquiry submitted from Architectural Digest Instagram campaign. Initiate first discovery call.
                </p>
              </div>
            </div>
          </div>

          <div className="pt-4 border-t border-border/80 mt-4">
            <button
              onClick={() => navigate('/followups')}
              className="w-full py-2 rounded-input bg-surface-subtle hover:bg-surface border border-border text-xs font-semibold text-ink transition-colors flex items-center justify-center gap-1.5"
            >
              <CalendarCheck className="w-3.5 h-3.5 text-gold" />
              <span>Open Follow-Up Command Center</span>
            </button>
          </div>
        </div>
      </div>

      {/* 4. Interactive Studio Pipeline Runway (Phases 1 to 4) */}
      <div className="card-luxe p-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
          <div>
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-gold" />
              <h2 className="font-serif font-bold text-base text-ink">
                Bespoke Architectural Pipeline Runway
              </h2>
            </div>
            <p className="text-xs text-muted-text mt-0.5">
              Phase 01 Intake ➔ Phase 02 Design & 3D ➔ Phase 03 Commercial Sign-off ➔ Phase 04 Execution
            </p>
          </div>

          <div className="text-left sm:text-right">
            <span className="text-[10px] uppercase font-mono text-muted-text block">
              Cumulative Pipeline Value
            </span>
            <span className="font-serif text-lg font-bold text-gold-gradient tabular-nums">
              {formatCurrency(grossPipelineValuation, true, currency)}
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {funnelData.map((phase, idx) => (
            <div
              key={phase.name}
              onClick={() => navigate('/leads')}
              className="p-4 rounded-xl border border-border/80 bg-surface-subtle/50 hover:bg-surface-subtle hover:border-gold/40 transition-all cursor-pointer group relative overflow-hidden"
            >
              <div className="flex items-center justify-between text-xs mb-2">
                <span className="font-mono text-[10px] font-bold text-gold uppercase tracking-wider">
                  0{idx + 1} // {phase.name}
                </span>
                <span className="font-mono text-xs font-bold text-ink bg-surface px-2 py-0.5 rounded border border-border">
                  {phase.count} Mandates
                </span>
              </div>

              <div className="text-xl font-serif font-bold text-ink mt-2 tabular-nums">
                {phase.formattedVal}
              </div>

              {/* Progress Track */}
              <div className="w-full bg-surface h-1.5 rounded-full mt-3 overflow-hidden border border-border/60">
                <div
                  className="bg-gradient-to-r from-gold via-gold-light to-gold h-full rounded-full transition-all duration-500 shadow-gold-sm"
                  style={{
                    width: `${Math.min(100, Math.max(15, (phase.count / (relevantLeads.length || 1)) * 100 * 2))}%`,
                  }}
                />
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* 5. Revenue Booking vs Quota Trend Chart & Acquisition Channels */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Booking Velocity Trend */}
        <div className="card-luxe p-5 lg:col-span-2 flex flex-col justify-between">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="font-serif font-bold text-base text-ink">
                Capital Inflow vs Monthly Target
              </h3>
              <p className="text-xs text-muted-text">
                Actual realized booking token receipts against projected studio quota
              </p>
            </div>
            <div className="flex items-center gap-3 text-xs font-mono">
              <span className="flex items-center gap-1.5 text-gold">
                <span className="w-2.5 h-2.5 rounded-full bg-gold" /> Realized Inflow
              </span>
              <span className="flex items-center gap-1.5 text-muted-text">
                <span className="w-2.5 h-2.5 rounded-full bg-border" /> Target
              </span>
            </div>
          </div>

          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={monthlyTrendData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <defs>
                  <linearGradient id="goldGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#D4AF37" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#D4AF37" stopOpacity={0.0} />
                  </linearGradient>
                </defs>
                <XAxis dataKey="month" stroke="rgb(var(--muted-text))" fontSize={11} tickLine={false} />
                <YAxis
                  stroke="rgb(var(--muted-text))"
                  fontSize={11}
                  tickLine={false}
                  tickFormatter={(val) => formatCurrency(val, true, currency)}
                />
                <RechartsTooltip
                  formatter={(val: any) => [formatCurrency(Number(val), false, currency), 'Amount']}
                  contentStyle={{
                    backgroundColor: 'rgb(var(--surface))',
                    borderColor: 'rgba(212, 175, 55, 0.4)',
                    borderRadius: '12px',
                    fontSize: '12px',
                    color: 'rgb(var(--ink))',
                    boxShadow: '0 8px 24px rgba(0,0,0,0.4)',
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="bookings"
                  stroke="#D4AF37"
                  strokeWidth={2.5}
                  fillOpacity={1}
                  fill="url(#goldGradient)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Lead Source Channels */}
        <div className="card-luxe p-5 flex flex-col justify-between">
          <div>
            <h3 className="font-serif font-bold text-base text-ink mb-1">
              Acquisition Channels
            </h3>
            <p className="text-xs text-muted-text">
              High-net-worth referral & architect sources
            </p>
          </div>

          <div className="h-48 my-2">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={sourceChartData}
                  cx="50%"
                  cy="50%"
                  innerRadius={50}
                  outerRadius={75}
                  paddingAngle={3}
                  dataKey="value"
                >
                  {sourceChartData.map((entry, index) => (
                    <Cell
                      key={`cell-${index}`}
                      fill={SOURCE_COLORS[index % SOURCE_COLORS.length]}
                    />
                  ))}
                </Pie>
                <RechartsTooltip
                  formatter={(val: any) => [`${val} Leads`, 'Total']}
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

          <div className="flex flex-wrap gap-x-3 gap-y-1.5 text-[10px] text-muted-text pt-2 border-t border-border/80">
            {sourceChartData.slice(0, 4).map((s, idx) => (
              <div key={s.name} className="flex items-center gap-1.5">
                <span
                  className="w-2 h-2 rounded-full"
                  style={{ backgroundColor: SOURCE_COLORS[idx % SOURCE_COLORS.length] }}
                />
                <span>{s.name} ({s.value})</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
