import React, { useState, useMemo } from 'react';
import { useLeadStore } from '@/store/useLeadStore';
import { useAuthStore } from '@/store/useAuthStore';
import { usePermission } from '@/hooks/usePermission';
import { formatINR } from '@/lib/utils';
import { useUiStore } from '@/store/useUiStore';
import { Button } from '@/components/ui/button';
import {
  computeMonthlyLeadStats,
  MonthSummary,
} from '@/lib/monthlyLeadStats';
import {
  TrendingUp,
  TrendingDown,
  Printer,
  Calendar,
  Download,
  Users,
  Target,
  Clock,
  Sparkles,
  ArrowRight,
  Flame,
  Building,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  FileSpreadsheet,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';

export function Reports() {
  const { leads } = useLeadStore();
  const { users } = useAuthStore();
  const { isOwner, isManager } = usePermission();
  const currency = useUiStore((s) => s.currency);

  // Compute month stats engine
  const { availableMonths, allMonthsTrend, getMonthSummary } = useMemo(
    () => computeMonthlyLeadStats(leads, users),
    [leads, users]
  );

  // Active selected month (default to newest month)
  const [selectedMonthKey, setSelectedMonthKey] = useState<string>(() => {
    return availableMonths[0]?.monthKey || new Date().toISOString().slice(0, 7);
  });

  const [activeReportTab, setActiveReportTab] = useState<'monthly' | 'trend' | 'team'>('monthly');

  if (!isOwner && !isManager) {
    return (
      <div className="p-12 text-center text-muted-text">
        <h2 className="font-serif text-2xl text-ink">Access Restricted</h2>
        <p className="text-xs mt-1">Monthly Analytics & Reports are reserved for Studio Owners and Managers.</p>
      </div>
    );
  }

  // Active month's computed summary
  const summary: MonthSummary = getMonthSummary(selectedMonthKey);

  // Quick navigation between months
  const currentMonthIdx = availableMonths.findIndex((m) => m.monthKey === selectedMonthKey);
  const hasNewer = currentMonthIdx > 0;
  const hasOlder = currentMonthIdx !== -1 && currentMonthIdx < availableMonths.length - 1;

  const handlePrevMonth = () => {
    if (hasOlder) {
      setSelectedMonthKey(availableMonths[currentMonthIdx + 1].monthKey);
    }
  };

  const handleNextMonth = () => {
    if (hasNewer) {
      setSelectedMonthKey(availableMonths[currentMonthIdx - 1].monthKey);
    }
  };

  // CSV Export for the active month
  const handleExportMonthCsv = () => {
    const lines: string[] = [];
    lines.push(`EUS Interior Studio — Monthly Lead Performance Dossier`);
    lines.push(`Report Period: ${summary.monthFullLabel}`);
    lines.push(`Generated On: ${new Date().toLocaleString('en-IN')}`);
    lines.push(``);

    lines.push(`--- MONTHLY EXECUTIVE KPIS ---`);
    lines.push(`Metric,Value`);
    lines.push(`Total Leads Received,${summary.totalLeads}`);
    lines.push(`Total Pipeline Valuation,₹${summary.totalValue.toLocaleString('en-IN')}`);
    lines.push(`Average Budget Per Lead,₹${summary.avgBudget.toLocaleString('en-IN')}`);
    lines.push(`Site Visits Booked,${summary.siteVisitsCount} (${summary.siteVisitRate}%)`);
    lines.push(`Closed Bookings (Won),${summary.bookingsCount} (${summary.conversionRate}%)`);
    lines.push(`Booked Contract Value,₹${summary.wonValue.toLocaleString('en-IN')}`);
    lines.push(`Average Response Time,${summary.avgResponseMinutes} Minutes`);
    lines.push(``);

    lines.push(`--- AD CHANNEL / LEAD SOURCE PERFORMANCE (${summary.monthFullLabel}) ---`);
    lines.push(`Lead Source,Total Leads,Share %,Site Visits,Bookings Won,Conversion %,Pipeline Value (INR)`);
    summary.sources.forEach((s) => {
      lines.push(`"${s.source}",${s.leads},${s.sharePercent}%,${s.siteVisits},${s.bookings},${s.conversionRate}%,${s.value}`);
    });
    lines.push(``);

    lines.push(`--- SALES CONSULTANT PRODUCTIVITY (${summary.monthFullLabel}) ---`);
    lines.push(`Executive Name,Role,Leads Assigned,Site Visits Done,Bookings Won,Conversion %,Won Revenue (INR),Avg Response Mins`);
    summary.salespeople.forEach((p) => {
      lines.push(`"${p.name}","${p.role}",${p.leadsAssigned},${p.siteVisits},${p.bookings},${p.conversionRate}%,${p.wonValue},${p.avgResponseMins}`);
    });
    lines.push(``);

    lines.push(`--- PROPERTY TYPE DISTRIBUTION ---`);
    lines.push(`Property Type,Inquiry Count,Share %,Pipeline Value (INR)`);
    summary.propertyTypes.forEach((pt) => {
      lines.push(`"${pt.propertyType}",${pt.count},${pt.percentage}%,${pt.totalValue}`);
    });

    const csvContent = 'data:text/csv;charset=utf-8,' + encodeURIComponent(lines.join('\n'));
    const link = document.createElement('a');
    link.setAttribute('href', csvContent);
    link.setAttribute('download', `EUS_Lead_Stats_${summary.monthKey}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    toast.success(`Exported ${summary.monthFullLabel} detailed statistics to CSV.`);
  };

  const SOURCE_COLORS = ['#D4AF37', '#60A5FA', '#34D399', '#F59E0B', '#F43F5E', '#A78BFA', '#9A742B'];
  const TEMP_COLORS = ['#EF4444', '#F59E0B', '#3B82F6'];

  const tempChartData = [
    { name: '🔥 Hot VIP', value: summary.hotCount },
    { name: '⚡ Warm', value: summary.warmCount },
    { name: '❄️ Cold', value: summary.coldCount },
  ].filter((d) => d.value > 0);

  return (
    <div className="p-4 sm:p-6 md:p-8 space-y-6 max-w-7xl mx-auto select-none print:p-0">
      {/* 1. Header & Month Selector */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-border/80 pb-5 print:border-none">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-[11px] font-mono uppercase tracking-widest text-gold bg-gold/10 px-2.5 py-0.5 rounded-full border border-gold/30 font-bold">
              MONTHLY LEAD INTELLIGENCE
            </span>
            <span className="text-xs text-muted-text font-mono">
              • {summary.totalLeads} Total Inquiries
            </span>
          </div>
          <h1 className="font-serif text-2xl sm:text-3xl font-black text-ink tracking-tight mt-1">
            Monthly Performance &amp; Lead Analytics
          </h1>
          <p className="text-xs sm:text-sm text-muted-text mt-0.5">
            Full chronological analysis of inquiries, channel ROI, site visits, and team conversions for each month.
          </p>
        </div>

        {/* Month Selector Controls */}
        <div className="flex flex-wrap items-center gap-2 print:hidden">
          <div className="flex items-center rounded-input border border-border bg-surface p-0.5 shadow-xs">
            <button
              onClick={handlePrevMonth}
              disabled={!hasOlder}
              className="p-1.5 rounded text-muted-text hover:text-ink disabled:opacity-30 disabled:hover:text-muted-text transition-colors"
              title="Previous Month"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>

            <select
              value={selectedMonthKey}
              onChange={(e) => setSelectedMonthKey(e.target.value)}
              className="bg-transparent border-none text-xs font-serif font-bold text-ink px-2 py-1 focus:outline-none cursor-pointer"
            >
              <option value="all">🌐 All Months (Cumulative)</option>
              {availableMonths.map((m) => (
                <option key={m.monthKey} value={m.monthKey}>
                  📅 {m.label} ({m.count} leads)
                </option>
              ))}
            </select>

            <button
              onClick={handleNextMonth}
              disabled={!hasNewer}
              className="p-1.5 rounded text-muted-text hover:text-ink disabled:opacity-30 disabled:hover:text-muted-text transition-colors"
              title="Next Month"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <Button
            variant="outline"
            size="sm"
            onClick={handleExportMonthCsv}
            className="text-xs font-semibold h-8"
          >
            <Download className="w-3.5 h-3.5 mr-1 text-gold" />
            Export Month (.csv)
          </Button>

          <Button
            variant="outline"
            size="sm"
            onClick={() => window.print()}
            className="text-xs font-semibold h-8"
          >
            <Printer className="w-3.5 h-3.5 mr-1" />
            Print
          </Button>
        </div>
      </div>

      {/* 2. Month Dossier Badge & Navigation Tabs */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-surface border border-border/80 p-3 rounded-card shadow-xs">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gold/10 border border-gold/30 flex items-center justify-center text-gold">
            <Calendar className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-serif font-bold text-base text-ink">
                {summary.monthFullLabel}
              </span>
              {selectedMonthKey !== 'all' && (
                <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-gold/10 text-gold border border-gold/30 font-bold">
                  {summary.monthKey}
                </span>
              )}
            </div>
            <p className="text-[11px] text-muted-text">
              Active analysis window: {summary.totalLeads} inquiries • {formatINR(summary.totalValue, true, currency)} total mandate value
            </p>
          </div>
        </div>

        {/* View Switcher Tabs */}
        <div className="flex items-center gap-1 bg-surface-subtle p-1 rounded-input border border-border text-xs print:hidden">
          <button
            onClick={() => setActiveReportTab('monthly')}
            className={cn(
              'px-3 py-1 rounded text-xs font-semibold transition-all',
              activeReportTab === 'monthly'
                ? 'bg-ink text-gold shadow-gold-sm font-bold'
                : 'text-muted-text hover:text-ink'
            )}
          >
            Detailed Month View
          </button>
          <button
            onClick={() => setActiveReportTab('trend')}
            className={cn(
              'px-3 py-1 rounded text-xs font-semibold transition-all',
              activeReportTab === 'trend'
                ? 'bg-ink text-gold shadow-gold-sm font-bold'
                : 'text-muted-text hover:text-ink'
            )}
          >
            Multi-Month Trends
          </button>
          <button
            onClick={() => setActiveReportTab('team')}
            className={cn(
              'px-3 py-1 rounded text-xs font-semibold transition-all',
              activeReportTab === 'team'
                ? 'bg-ink text-gold shadow-gold-sm font-bold'
                : 'text-muted-text hover:text-ink'
            )}
          >
            Team Productivity
          </button>
        </div>
      </div>

      {/* 3. High-Impact KPI Matrix for the Month */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3.5">
        {/* KPI 1: Total Leads */}
        <div className="card-luxe p-3.5 space-y-1 relative overflow-hidden">
          <span className="text-[10px] uppercase font-mono tracking-wider text-muted-text block">
            Total Leads Received
          </span>
          <div className="flex items-baseline justify-between">
            <span className="font-serif text-2xl font-black text-ink tabular-nums">
              {summary.totalLeads}
            </span>
            {selectedMonthKey !== 'all' && summary.momLeadsGrowth !== 0 && (
              <span className={cn(
                'text-[10px] font-mono flex items-center font-bold',
                summary.momLeadsGrowth > 0 ? 'text-emerald-400' : 'text-rose-400'
              )}>
                {summary.momLeadsGrowth > 0 ? <TrendingUp className="w-3 h-3 mr-0.5" /> : <TrendingDown className="w-3 h-3 mr-0.5" />}
                {summary.momLeadsGrowth > 0 ? `+${summary.momLeadsGrowth}%` : `${summary.momLeadsGrowth}%`}
              </span>
            )}
          </div>
          <span className="text-[9.5px] text-muted-text block">
            Inquiry volume for {summary.monthLabel}
          </span>
        </div>

        {/* KPI 2: Total Pipeline Valuation */}
        <div className="card-luxe p-3.5 space-y-1 relative overflow-hidden">
          <span className="text-[10px] uppercase font-mono tracking-wider text-muted-text block">
            Monthly Pipeline Value
          </span>
          <div className="flex items-baseline justify-between">
            <span className="font-serif text-2xl font-black text-gold-gradient tabular-nums">
              {formatINR(summary.totalValue, true, currency)}
            </span>
          </div>
          <span className="text-[9.5px] text-muted-text block">
            Avg ticket: {formatINR(summary.avgBudget, true, currency)}
          </span>
        </div>

        {/* KPI 3: Site Visits */}
        <div className="card-luxe p-3.5 space-y-1 relative overflow-hidden">
          <span className="text-[10px] uppercase font-mono tracking-wider text-muted-text block">
            Site Visits Conducted
          </span>
          <div className="flex items-baseline justify-between">
            <span className="font-serif text-2xl font-black text-sky-400 tabular-nums">
              {summary.siteVisitsCount}
            </span>
            <span className="text-[10px] font-mono text-sky-300 font-bold">
              {summary.siteVisitRate}% visit rate
            </span>
          </div>
          <span className="text-[9.5px] text-muted-text block">
            Laser survey &amp; measurements
          </span>
        </div>

        {/* KPI 4: Bookings Won */}
        <div className="card-luxe p-3.5 space-y-1 relative overflow-hidden">
          <span className="text-[10px] uppercase font-mono tracking-wider text-muted-text block">
            Deals Won / Tokens
          </span>
          <div className="flex items-baseline justify-between">
            <span className="font-serif text-2xl font-black text-emerald-400 tabular-nums">
              {summary.bookingsCount}
            </span>
            <span className="text-[10px] font-mono text-emerald-300 font-bold">
              {summary.conversionRate}% conv
            </span>
          </div>
          <span className="text-[9.5px] text-emerald-400/80 font-mono block">
            Won: {formatINR(summary.wonValue, true, currency)}
          </span>
        </div>

        {/* KPI 5: Speed-to-Lead SLA */}
        <div className="card-luxe p-3.5 space-y-1 relative overflow-hidden">
          <span className="text-[10px] uppercase font-mono tracking-wider text-muted-text block">
            Avg Speed-to-Lead
          </span>
          <div className="flex items-baseline justify-between">
            <span className="font-serif text-2xl font-black text-amber-400 tabular-nums">
              {summary.avgResponseMinutes > 0 ? `${summary.avgResponseMinutes}m` : 'Fast'}
            </span>
            <Clock className="w-3.5 h-3.5 text-amber-400" />
          </div>
          <span className="text-[9.5px] text-muted-text block">
            First contact SLA response
          </span>
        </div>

        {/* KPI 6: Hot VIP Share */}
        <div className="card-luxe p-3.5 space-y-1 relative overflow-hidden">
          <span className="text-[10px] uppercase font-mono tracking-wider text-muted-text block">
            High-Intent Hot Leads
          </span>
          <div className="flex items-baseline justify-between">
            <span className="font-serif text-2xl font-black text-rose-400 tabular-nums">
              {summary.hotCount}
            </span>
            <Flame className="w-3.5 h-3.5 text-rose-400" />
          </div>
          <span className="text-[9.5px] text-muted-text block">
            {summary.warmCount} warm • {summary.coldCount} cold
          </span>
        </div>
      </div>

      {/* 4. Tab 1: Detailed Monthly Analysis (Source ROI & Property Type) */}
      {activeReportTab === 'monthly' && (
        <div className="space-y-6">
          {/* Section A: Monthly Ad Source ROI & Channel Performance */}
          <div className="card-luxe p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-border/80 pb-3">
              <div>
                <h3 className="font-serif font-bold text-base text-ink flex items-center gap-2">
                  <Target className="w-4 h-4 text-gold" />
                  <span>Lead Source &amp; Ad Channel ROI for {summary.monthFullLabel}</span>
                </h3>
                <p className="text-xs text-muted-text">
                  Direct breakdown of Meta Ads, Google Ads, References, and BuyOut mandates received during this month.
                </p>
              </div>
              <span className="text-xs font-mono text-gold bg-gold/10 px-2 py-0.5 rounded border border-gold/30">
                {summary.sources.length} Active Channels
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-border/80 text-[10px] uppercase tracking-wider text-muted-text font-semibold bg-surface-subtle/50">
                    <th className="py-2.5 px-3">Lead Source</th>
                    <th className="py-2.5 px-3 text-right">Inquiries</th>
                    <th className="py-2.5 px-3 text-right">Channel Share</th>
                    <th className="py-2.5 px-3 text-right">Site Visits</th>
                    <th className="py-2.5 px-3 text-right">Bookings Won</th>
                    <th className="py-2.5 px-3 text-right">Conversion %</th>
                    <th className="py-2.5 px-3 text-right font-bold">Pipeline Value (₹)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/60">
                  {summary.sources.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-8 text-center text-muted-text">
                        No inquiries recorded for {summary.monthFullLabel}.
                      </td>
                    </tr>
                  ) : (
                    summary.sources.map((s, idx) => (
                      <tr key={s.source} className="hover:bg-surface-subtle/50 transition-colors">
                        <td className="py-3 px-3 font-semibold text-ink flex items-center gap-2">
                          <span
                            className="w-2.5 h-2.5 rounded-full shrink-0"
                            style={{ backgroundColor: SOURCE_COLORS[idx % SOURCE_COLORS.length] }}
                          />
                          <span>{s.source}</span>
                        </td>
                        <td className="py-3 px-3 text-right font-mono font-bold text-ink">
                          {s.leads}
                        </td>
                        <td className="py-3 px-3 text-right font-mono text-muted-text">
                          {s.sharePercent}%
                        </td>
                        <td className="py-3 px-3 text-right font-mono text-sky-400 font-medium">
                          {s.siteVisits}
                        </td>
                        <td className="py-3 px-3 text-right font-mono text-emerald-400 font-bold">
                          {s.bookings}
                        </td>
                        <td className="py-3 px-3 text-right font-mono">
                          <span className={cn(
                            'px-1.5 py-0.5 rounded text-[10.5px] font-bold border',
                            s.conversionRate >= 25
                              ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30'
                              : s.conversionRate > 0
                              ? 'bg-gold/15 text-gold border-gold/30'
                              : 'bg-surface border-border text-muted-text'
                          )}>
                            {s.conversionRate}%
                          </span>
                        </td>
                        <td className="py-3 px-3 text-right font-serif font-bold text-gold-gradient tabular-nums">
                          {formatINR(s.value, true, currency)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Section B: Property Type Mix & Temperature Distribution */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Property Type Breakdown */}
            <div className="card-luxe p-5 space-y-4">
              <div className="flex items-center justify-between border-b border-border/80 pb-2.5">
                <h3 className="font-serif font-bold text-base text-ink flex items-center gap-2">
                  <Building className="w-4 h-4 text-gold" />
                  <span>Property Type Mix ({summary.monthLabel})</span>
                </h3>
                <span className="text-[10px] font-mono text-muted-text">BHK Demand</span>
              </div>

              <div className="space-y-3">
                {summary.propertyTypes.length === 0 ? (
                  <p className="text-xs text-muted-text py-4 text-center">No property data available.</p>
                ) : (
                  summary.propertyTypes.map((pt) => (
                    <div key={pt.propertyType} className="space-y-1 text-xs">
                      <div className="flex justify-between items-center">
                        <span className="font-semibold text-ink">{pt.propertyType}</span>
                        <div className="flex items-center gap-2 font-mono text-[11px]">
                          <span className="text-muted-text">{pt.count} inquiries ({pt.percentage}%)</span>
                          <span className="text-gold font-serif font-bold">
                            {formatINR(pt.totalValue, true, currency)}
                          </span>
                        </div>
                      </div>
                      <div className="w-full bg-border/60 h-2 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-gradient-to-r from-amber-600 to-gold rounded-full"
                          style={{ width: `${pt.percentage}%` }}
                        />
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* Pipeline Stage Distribution for the Month */}
            <div className="card-luxe p-5 space-y-4">
              <div className="flex items-center justify-between border-b border-border/80 pb-2.5">
                <h3 className="font-serif font-bold text-base text-ink flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                  <span>Pipeline Stage Placement ({summary.monthLabel})</span>
                </h3>
                <span className="text-[10px] font-mono text-muted-text">Active Funnel Status</span>
              </div>

              <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1">
                {summary.stageCounts.filter((s) => s.count > 0).length === 0 ? (
                  <p className="text-xs text-muted-text py-4 text-center">No active leads in pipeline.</p>
                ) : (
                  summary.stageCounts
                    .filter((s) => s.count > 0)
                    .map((st) => (
                      <div key={st.stageId} className="flex items-center justify-between p-2 rounded-lg bg-surface-subtle/60 border border-border/70 text-xs">
                        <span className="font-medium text-ink truncate">{st.stageName}</span>
                        <div className="flex items-center gap-2 font-mono">
                          <span className="px-2 py-0.5 rounded-full bg-gold/10 text-gold border border-gold/30 font-bold">
                            {st.count} leads
                          </span>
                          <span className="text-[10px] text-muted-text">
                            {summary.totalLeads > 0 ? Math.round((st.count / summary.totalLeads) * 100) : 0}%
                          </span>
                        </div>
                      </div>
                    ))
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 5. Tab 2: Multi-Month Historical Trend Chart */}
      {activeReportTab === 'trend' && (
        <div className="space-y-6">
          <div className="card-luxe p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-border/80 pb-3">
              <div>
                <h3 className="font-serif font-bold text-base text-ink flex items-center gap-2">
                  <TrendingUp className="w-4 h-4 text-gold" />
                  <span>Month-by-Month Growth &amp; Historical Volume</span>
                </h3>
                <p className="text-xs text-muted-text">
                  Chronological progression of inquiry volume, site visits, and won contracts across all recorded months.
                </p>
              </div>
              <span className="text-xs font-mono text-muted-text">
                {allMonthsTrend.length} Total Historical Months
              </span>
            </div>

            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={allMonthsTrend} margin={{ top: 15, right: 15, left: -20, bottom: 10 }}>
                  <XAxis dataKey="monthLabel" tick={{ fontSize: 10, fill: 'rgb(var(--muted-text))' }} />
                  <YAxis tick={{ fontSize: 10, fill: 'rgb(var(--muted-text))' }} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: 'rgb(var(--surface))',
                      borderColor: 'rgb(var(--border))',
                      borderRadius: '8px',
                      fontSize: '11px',
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '10px' }} />
                  <Bar dataKey="leads" name="Total Inquiries" fill="#D4AF37" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="siteVisits" name="Site Visits" fill="#38BDF8" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="bookings" name="Bookings Won" fill="#34D399" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Historical Month Comparison Table */}
          <div className="card-luxe p-5 space-y-4">
            <h3 className="font-serif font-bold text-base text-ink">
              Historical Month-by-Month Performance Matrix
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-border/80 text-[10px] uppercase tracking-wider text-muted-text font-semibold bg-surface-subtle/50">
                    <th className="py-2 px-3">Month</th>
                    <th className="py-2 px-3 text-right">Inquiries</th>
                    <th className="py-2 px-3 text-right">Site Visits</th>
                    <th className="py-2 px-3 text-right">Bookings</th>
                    <th className="py-2 px-3 text-right">Conversion %</th>
                    <th className="py-2 px-3 text-right">Pipeline (₹ Lakhs)</th>
                    <th className="py-2 px-3 text-right">Won (₹ Lakhs)</th>
                    <th className="py-2 px-3 text-center">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/60">
                  {allMonthsTrend.slice().reverse().map((m) => (
                    <tr
                      key={m.monthKey}
                      className={cn(
                        'hover:bg-surface-subtle/50 transition-colors',
                        m.monthKey === selectedMonthKey && 'bg-gold/5 font-semibold'
                      )}
                    >
                      <td className="py-2.5 px-3 font-medium text-ink">
                        {m.monthLabel} {m.monthKey === selectedMonthKey && '⭐'}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono">{m.leads}</td>
                      <td className="py-2.5 px-3 text-right font-mono text-sky-400">{m.siteVisits}</td>
                      <td className="py-2.5 px-3 text-right font-mono text-emerald-400 font-bold">{m.bookings}</td>
                      <td className="py-2.5 px-3 text-right font-mono">
                        <span className="px-1.5 py-0.5 rounded border border-gold/30 text-gold font-bold">
                          {m.conversionRate}%
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono">₹{m.pipelineValueLakhs}L</td>
                      <td className="py-2.5 px-3 text-right font-mono text-emerald-400 font-bold">₹{m.wonValueLakhs}L</td>
                      <td className="py-2.5 px-3 text-center">
                        <button
                          onClick={() => {
                            setSelectedMonthKey(m.monthKey);
                            setActiveReportTab('monthly');
                          }}
                          className="text-[10.5px] font-mono text-gold hover:underline"
                        >
                          View Details &rarr;
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* 6. Tab 3: Salesperson Monthly Productivity Matrix */}
      {activeReportTab === 'team' && (
        <div className="card-luxe p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-border/80 pb-3">
            <div>
              <h3 className="font-serif font-bold text-base text-ink flex items-center gap-2">
                <Users className="w-4 h-4 text-gold" />
                <span>Sales Consultant Productivity for {summary.monthFullLabel}</span>
              </h3>
              <p className="text-xs text-muted-text">
                Individual performance breakdown: leads assigned, laser site visits, closed contracts, and response speed.
              </p>
            </div>
            <span className="text-xs font-mono text-muted-text">
              {summary.salespeople.length} Active Representatives
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-border/80 text-[10px] uppercase tracking-wider text-muted-text font-semibold bg-surface-subtle/50">
                  <th className="py-2.5 px-3">Sales Consultant</th>
                  <th className="py-2.5 px-3">Role</th>
                  <th className="py-2.5 px-3 text-right">Leads Assigned</th>
                  <th className="py-2.5 px-3 text-right">Site Visits</th>
                  <th className="py-2.5 px-3 text-right">Tokens Won</th>
                  <th className="py-2.5 px-3 text-right">Conversion %</th>
                  <th className="py-2.5 px-3 text-right">Won Revenue (₹)</th>
                  <th className="py-2.5 px-3 text-right">Avg Response SLA</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60">
                {summary.salespeople.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-8 text-center text-muted-text">
                      No representative assignments recorded for this month.
                    </td>
                  </tr>
                ) : (
                  summary.salespeople.map((rep) => (
                    <tr key={rep.userId} className="hover:bg-surface-subtle/50 transition-colors">
                      <td className="py-3 px-3 font-semibold text-ink">
                        {rep.name}
                      </td>
                      <td className="py-3 px-3 text-muted-text font-mono text-[11px] capitalize">
                        {rep.role.replace('_', ' ')}
                      </td>
                      <td className="py-3 px-3 text-right font-mono font-bold text-ink">
                        {rep.leadsAssigned}
                      </td>
                      <td className="py-3 px-3 text-right font-mono text-sky-400 font-medium">
                        {rep.siteVisits}
                      </td>
                      <td className="py-3 px-3 text-right font-mono text-emerald-400 font-bold">
                        {rep.bookings}
                      </td>
                      <td className="py-3 px-3 text-right font-mono">
                        <span className={cn(
                          'px-2 py-0.5 rounded text-[10.5px] font-bold border',
                          rep.conversionRate >= 25
                            ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30'
                            : rep.conversionRate > 0
                            ? 'bg-gold/15 text-gold border-gold/30'
                            : 'bg-surface border-border text-muted-text'
                        )}>
                          {rep.conversionRate}%
                        </span>
                      </td>
                      <td className="py-3 px-3 text-right font-serif font-bold text-emerald-400 tabular-nums">
                        {formatINR(rep.wonValue, true, currency)}
                      </td>
                      <td className="py-3 px-3 text-right font-mono text-amber-400">
                        {rep.avgResponseMins > 0 ? `${rep.avgResponseMins}m` : '⚡ Fast'}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
