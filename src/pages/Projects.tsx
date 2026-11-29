import React, { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useProjectStore } from '@/store/useProjectStore';
import { useAuthStore } from '@/store/useAuthStore';
import { formatINR } from '@/lib/utils';
import { useUiStore } from '@/store/useUiStore';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Briefcase,
  CheckCircle2,
  Clock,
  DollarSign,
  Camera,
  CheckSquare,
  Square,
  AlertCircle,
  Plus,
  Compass,
  Building,
  Timer,
  Calendar,
  Hammer,
  Truck,
  HardHat,
  Sparkles,
  ChevronRight,
} from 'lucide-react';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';
import { differenceInCalendarDays, parseISO, format } from 'date-fns';

export function Projects() {
  const [searchParams] = useSearchParams();
  const queryProjectId = searchParams.get('projectId');

  const { projects, updateMilestoneStatus, recordPayment, toggleChecklistItem, addSiteUpdate, addDailyWorkLog } =
    useProjectStore();
  const { currentUser } = useAuthStore();
  const currency = useUiStore((s) => s.currency);

  const [selectedProjectId, setSelectedProjectId] = useState<string>(
    queryProjectId || projects[0]?.id || ''
  );

  useEffect(() => {
    if (queryProjectId && projects.some((p) => p.id === queryProjectId)) {
      setSelectedProjectId(queryProjectId);
    }
  }, [queryProjectId, projects]);

  const activeProject = projects.find((p) => p.id === selectedProjectId) || projects[0];

  // Daily Work Log Form State
  const [showAddDailyLog, setShowAddDailyLog] = useState(false);
  const [workDate, setWorkDate] = useState(format(new Date(), 'yyyy-MM-dd'));
  const [engineerName, setEngineerName] = useState(currentUser.name || 'Site Engineer');
  const [workDescription, setWorkDescription] = useState('');
  const [workProgressPercent, setWorkProgressPercent] = useState<number>(activeProject?.progressPercent || 15);
  const [materialsArrived, setMaterialsArrived] = useState('');
  const [siteObservations, setSiteObservations] = useState('');
  const [workerCount, setWorkerCount] = useState('6');

  // Simple Update Form State
  const [newUpdateTitle, setNewUpdateTitle] = useState('');
  const [newUpdateNote, setNewUpdateNote] = useState('');
  const [showAddUpdate, setShowAddUpdate] = useState(false);

  const handleCreateUpdate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newUpdateTitle.trim() || !activeProject) return;

    addSiteUpdate(activeProject.id, {
      title: newUpdateTitle.trim(),
      note: newUpdateNote.trim(),
      date: new Date().toISOString(),
      author: currentUser.name || 'Studio Site Team',
      stage: 'Site Fit-out',
      tags: ['Progress', 'Civil'],
    });

    setNewUpdateTitle('');
    setNewUpdateNote('');
    setShowAddUpdate(false);
    toast.success('Site update logged successfully');
  };

  const handleCreateDailyWorkLog = (e: React.FormEvent) => {
    e.preventDefault();
    if (!workDescription.trim() || !activeProject) return;

    addDailyWorkLog(activeProject.id, {
      date: workDate,
      time: format(new Date(), 'HH:mm'),
      engineerName: engineerName.trim() || currentUser.name,
      workDescription: workDescription.trim(),
      progressPercent: Number(workProgressPercent) || activeProject.progressPercent,
      materialsArrived: materialsArrived.trim(),
      siteObservations: siteObservations.trim(),
      workerCount: Number(workerCount) || undefined,
      tags: ['Daily Log', `Day ${daysPassed + 1}`],
    });

    setWorkDescription('');
    setMaterialsArrived('');
    setSiteObservations('');
    setShowAddDailyLog(false);
    toast.success('Daily execution log recorded and saved to database!');
  };

  if (!activeProject) {
    return (
      <div className="p-6 md:p-10 max-w-4xl mx-auto select-none space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-border/80 pb-4">
          <div>
            <h1 className="font-serif text-2xl sm:text-3xl font-semibold text-ink tracking-tight">
              Turnkey Projects &amp; Site Execution
            </h1>
            <p className="text-xs sm:text-sm text-muted-text mt-0.5">
              Post-booking execution tracking: 60-day turnkey countdown, daily work logs, milestones &amp; snag checklists.
            </p>
          </div>
        </div>
        <div className="card-luxe p-8 md:p-12 text-center space-y-4">
          <div className="w-16 h-16 rounded-full bg-gold/10 border border-gold/30 flex items-center justify-center mx-auto text-gold">
            <Building className="w-8 h-8" />
          </div>
          <h2 className="font-serif text-xl font-bold text-ink">No Execution Projects Yet</h2>
          <p className="text-sm text-muted-text max-w-md mx-auto">
            Turnkey execution projects are initiated once leads advance to Booking Token or Contract Sign-off. You can convert any qualified client from the Bespoke Pipeline.
          </p>
          <div className="pt-2">
            <a
              href="/leads"
              className="btn-gold-luxe inline-flex items-center gap-2 px-4 py-2 rounded-input text-xs font-bold shadow-gold-sm"
            >
              <Compass className="w-4 h-4" />
              <span>Explore Pipeline Mandates to Convert</span>
            </a>
          </div>
        </div>
      </div>
    );
  }

  // Calculate 60-Day Turnkey Countdown & Daily Decrement
  const conversionDateStr = activeProject.conversionDate || activeProject.startDate || new Date().toISOString();
  let daysPassed = 0;
  try {
    daysPassed = Math.max(0, differenceInCalendarDays(new Date(), parseISO(conversionDateStr)));
  } catch {
    daysPassed = 0;
  }

  const daysRemaining = activeProject.status === 'completed'
    ? 0
    : Math.max(0, 60 - daysPassed);
  const countdownProgressPercent = Math.min(100, Math.round((Math.min(60, daysPassed) / 60) * 100));

  const completedMilestones = activeProject.milestones.filter((m) => m.status === 'completed').length;
  const progressPercent = activeProject.progressPercent || Math.round((completedMilestones / activeProject.milestones.length) * 100);

  return (
    <div className="p-4 sm:p-6 md:p-8 space-y-6 max-w-7xl mx-auto select-none">
      {/* 1. Header with Project Selector */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-border/80 pb-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="font-serif text-2xl sm:text-3xl font-semibold text-ink tracking-tight">
              Turnkey Projects &amp; Site Execution
            </h1>
            <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-gold/15 text-gold border border-gold/30 font-bold uppercase">
              60-Day Guarantee
            </span>
          </div>
          <p className="text-xs sm:text-sm text-muted-text mt-0.5">
            Real-time daily ongoing work tracking, 60-day handover countdown, factory dispatch &amp; milestone execution.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <label className="text-xs text-muted-text font-mono hidden sm:inline">Active Project:</label>
          <select
            value={selectedProjectId}
            onChange={(e) => setSelectedProjectId(e.target.value)}
            className="h-10 rounded-input border border-gold/40 bg-surface px-3 text-xs font-semibold text-ink focus:border-gold shadow-sm font-sans"
          >
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.clientName} ({p.leadCode}) • {p.propertyType}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* 2. 60-Day Handover Guaranteed Timer Banner (CRITICAL REQUIREMENT) */}
      <div className="rounded-2xl border border-gold/40 bg-gradient-to-r from-[#0E0E14] via-[#14120C] to-[#0E0E14] p-5 sm:p-6 shadow-card space-y-4 relative overflow-hidden">
        <div className="absolute top-0 right-0 w-80 h-full bg-[radial-gradient(ellipse_at_top_right,rgba(212,175,55,0.15)_0%,transparent_70%)] pointer-events-none" />

        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 relative z-10">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-2xl bg-ink border border-gold/50 flex flex-col items-center justify-center text-gold shadow-gold-sm shrink-0">
              <Timer className="w-6 h-6 stroke-[2.2]" />
              <span className="text-[9px] font-mono font-bold mt-0.5">DAY {Math.min(60, daysPassed + 1)}</span>
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-mono tracking-widest uppercase text-gold font-bold">
                  TURNKEY EXECUTION SLA CLOCK
                </span>
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              </div>
              <h2 className="text-xl sm:text-2xl font-serif font-bold text-ink">
                60-Day Turnkey Handover Countdown
              </h2>
              <p className="text-xs text-muted-text mt-0.5 font-sans">
                Initiated: <strong>{activeProject.conversionDate || activeProject.startDate}</strong> • Handover Target:{' '}
                <strong className="text-gold">{activeProject.targetHandoverDate}</strong>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-4 sm:gap-6 bg-surface/80 p-3.5 rounded-xl border border-gold/30 backdrop-blur-md">
            <div>
              <span className="text-[10px] font-mono uppercase tracking-wider text-muted-text block">
                Time Remaining
              </span>
              <div className="flex items-baseline gap-1.5">
                <span className="text-2xl sm:text-3xl font-serif font-bold text-gold tabular-nums">
                  {daysRemaining}
                </span>
                <span className="text-xs font-mono font-bold text-muted-text uppercase">Days Left</span>
              </div>
            </div>

            <div className="h-8 w-[1px] bg-border" />

            <div>
              <span className="text-[10px] font-mono uppercase tracking-wider text-muted-text block">
                Timer Status
              </span>
              <span className="text-xs font-mono font-bold text-emerald-400">
                {activeProject.status === 'completed' ? 'Handed Over' : 'Active Daily -1'}
              </span>
              <span className="text-[10px] text-muted-text block">
                Day {Math.min(60, daysPassed + 1)} of 60
              </span>
            </div>
          </div>
        </div>

        {/* 60-Day Progress Bar */}
        <div className="space-y-1.5 relative z-10">
          <div className="flex justify-between text-[11px] font-mono text-muted-text">
            <span>Day 1 (Token Converted)</span>
            <span className="text-gold font-bold">{countdownProgressPercent}% of 60 Days Elapsed</span>
            <span>Day 60 (Griha Pravesh Handover)</span>
          </div>
          <div className="w-full bg-[#1A1A22] h-2.5 rounded-full overflow-hidden border border-gold/20">
            <div
              className="bg-gradient-to-r from-gold/60 via-gold to-amber-300 h-full rounded-full transition-all duration-700 shadow-gold-sm"
              style={{ width: `${countdownProgressPercent}%` }}
            />
          </div>
        </div>
      </div>

      {/* 3. Hero Project Overview Card */}
      <div className="card-luxe p-5 sm:p-7 relative overflow-hidden space-y-5">
        <div className="ambient-glow-gold -top-24 -right-12 opacity-20 pointer-events-none" />

        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5 relative z-10">
          <div>
            <div className="flex flex-wrap items-center gap-2 mb-1">
              <h2 className="font-serif text-2xl sm:text-3xl font-bold text-ink">{activeProject.clientName}</h2>
              <span className="font-mono text-xs px-2.5 py-0.5 rounded-full bg-surface border border-gold/40 text-gold font-bold">
                {activeProject.leadCode}
              </span>
              <span className="text-[10px] uppercase font-mono px-2.5 py-0.5 rounded-full bg-gold/15 text-gold border border-gold/30 font-bold">
                {activeProject.status}
              </span>
            </div>
            <p className="text-xs sm:text-sm text-muted-text">
              {activeProject.propertyType} • {activeProject.carpetArea} sq ft • <strong className="text-ink">{activeProject.location}</strong>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-4 sm:gap-7 pt-3 lg:pt-0 border-t lg:border-t-0 border-border/80">
            <div>
              <span className="text-[10px] uppercase font-mono tracking-wider text-muted-text block">
                Contract Value
              </span>
              <span className="font-serif text-xl sm:text-2xl font-bold text-gold-gradient tabular-nums">
                {formatINR(activeProject.contractValue, true, currency)}
              </span>
            </div>
            <div>
              <span className="text-[10px] uppercase font-mono tracking-wider text-muted-text block">
                Realized Inflow
              </span>
              <span className="font-serif text-xl sm:text-2xl font-bold text-status-sage tabular-nums">
                {formatINR(activeProject.totalPaid, true, currency)}
              </span>
            </div>
            <div>
              <span className="text-[10px] uppercase font-semibold text-muted-text block">
                Site Progress
              </span>
              <span className="font-serif text-xl sm:text-2xl font-bold text-gold tabular-nums">
                {progressPercent}%
              </span>
            </div>
          </div>
        </div>

        {/* Progress Bar */}
        <div className="w-full bg-surface-subtle h-2 rounded-full overflow-hidden border border-border/60">
          <div
            className="bg-gradient-to-r from-emerald-500 via-teal-400 to-emerald-300 h-full rounded-full transition-all duration-700 shadow-sm"
            style={{ width: `${progressPercent}%` }}
          />
        </div>
      </div>

      {/* 4. Ongoing Daily Work Log Center (Full Fledged Tracking) */}
      <div className="rounded-2xl border border-border bg-surface p-5 sm:p-6 shadow-card space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-border pb-4">
          <div>
            <div className="flex items-center gap-2">
              <HardHat className="w-5 h-5 text-gold" />
              <h3 className="font-serif font-bold text-lg text-ink">
                Daily Ongoing Work Log &amp; Site Diary
              </h3>
            </div>
            <p className="text-xs text-muted-text mt-0.5">
              Record daily on-site civil, modular, electrical and finishing activities to track day-by-day progress toward the 60-day handover.
            </p>
          </div>

          <Button
            variant="primary"
            size="sm"
            onClick={() => setShowAddDailyLog(!showAddDailyLog)}
            className="text-xs font-bold"
          >
            <Plus className="w-3.5 h-3.5 mr-1.5" />
            <span>{showAddDailyLog ? 'Close Form' : 'Log Daily Work'}</span>
          </Button>
        </div>

        {/* Daily Log Form */}
        {showAddDailyLog && (
          <form
            onSubmit={handleCreateDailyWorkLog}
            className="p-4 sm:p-5 rounded-xl border border-gold/30 bg-surface-subtle/70 space-y-4 animate-in fade-in"
          >
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="text-[11px] font-mono font-semibold uppercase text-muted-text block mb-1">
                  Date
                </label>
                <input
                  type="date"
                  value={workDate}
                  onChange={(e) => setWorkDate(e.target.value)}
                  className="w-full h-9 px-3 rounded-input border border-border bg-surface text-xs text-ink"
                  required
                />
              </div>

              <div>
                <label className="text-[11px] font-mono font-semibold uppercase text-muted-text block mb-1">
                  Site Engineer / Supervisor
                </label>
                <input
                  type="text"
                  placeholder="e.g. Satyam Raj / Site Lead"
                  value={engineerName}
                  onChange={(e) => setEngineerName(e.target.value)}
                  className="w-full h-9 px-3 rounded-input border border-border bg-surface text-xs text-ink"
                  required
                />
              </div>

              <div>
                <label className="text-[11px] font-mono font-semibold uppercase text-muted-text block mb-1">
                  Current Cumulative Progress (%)
                </label>
                <input
                  type="number"
                  min="0"
                  max="100"
                  value={workProgressPercent}
                  onChange={(e) => setWorkProgressPercent(Number(e.target.value))}
                  className="w-full h-9 px-3 rounded-input border border-border bg-surface text-xs text-ink font-mono"
                  required
                />
              </div>
            </div>

            <div>
              <label className="text-[11px] font-mono font-semibold uppercase text-muted-text block mb-1">
                Ongoing Work Description (What was accomplished today?) *
              </label>
              <textarea
                rows={3}
                placeholder="e.g. Living room Gyproc false ceiling framework completed. Electrical conduits pulled for magnetic track lighting. Chakan factory carcass delivered for master wardrobe..."
                value={workDescription}
                onChange={(e) => setWorkDescription(e.target.value)}
                className="w-full rounded-input border border-border bg-surface p-3 text-xs text-ink leading-relaxed"
                required
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-[11px] font-mono font-semibold uppercase text-muted-text block mb-1">
                  Materials Arrived on Site
                </label>
                <input
                  type="text"
                  placeholder="e.g. 18mm BWP calibrated ply, Hettich Sensys hinges (40 pairs)"
                  value={materialsArrived}
                  onChange={(e) => setMaterialsArrived(e.target.value)}
                  className="w-full h-9 px-3 rounded-input border border-border bg-surface text-xs text-ink"
                />
              </div>

              <div>
                <label className="text-[11px] font-mono font-semibold uppercase text-muted-text block mb-1">
                  Worker Strength / Trades on Site
                </label>
                <input
                  type="text"
                  placeholder="e.g. 4 Carpenters, 2 Electricians, 1 Painter"
                  value={workerCount}
                  onChange={(e) => setWorkerCount(e.target.value)}
                  className="w-full h-9 px-3 rounded-input border border-border bg-surface text-xs text-ink"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" size="sm" onClick={() => setShowAddDailyLog(false)}>
                Cancel
              </Button>
              <Button type="submit" variant="primary" size="sm">
                Save &amp; Commit Daily Work Log
              </Button>
            </div>
          </form>
        )}

        {/* Daily Logs Timeline Stream */}
        <div className="space-y-3">
          {(activeProject.dailyWorkLogs || []).length === 0 ? (
            <div className="p-8 text-center text-muted-text text-xs space-y-2 border border-dashed border-border rounded-xl">
              <Hammer className="w-8 h-8 text-gold/60 mx-auto" />
              <p className="font-semibold text-ink">No Daily Work Logs Recorded Yet</p>
              <p>Click "Log Daily Work" above to start day-by-day execution tracking for this client.</p>
            </div>
          ) : (
            (activeProject.dailyWorkLogs || []).map((log) => (
              <div
                key={log.id}
                className="p-4 rounded-xl border border-border bg-surface hover:border-gold/30 transition-colors space-y-2"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/60 pb-2">
                  <div className="flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-gold" />
                    <span className="font-mono text-xs font-bold text-ink">{log.date}</span>
                    {log.time && <span className="font-mono text-[10px] text-muted-text">{log.time}</span>}
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/30">
                      Progress: {log.progressPercent}%
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5 text-xs text-muted-text font-mono">
                    <HardHat className="w-3.5 h-3.5 text-gold" />
                    <span className="text-ink font-semibold">{log.engineerName}</span>
                  </div>
                </div>

                <p className="text-xs text-ink leading-relaxed font-sans">{log.workDescription}</p>

                {(log.materialsArrived || log.workerCount) && (
                  <div className="flex flex-wrap items-center gap-3 pt-1 text-[11px] font-mono text-muted-text">
                    {log.materialsArrived && (
                      <div className="flex items-center gap-1 text-bronze">
                        <Truck className="w-3.5 h-3.5" />
                        <span>Materials: {log.materialsArrived}</span>
                      </div>
                    )}
                    {log.workerCount && (
                      <div className="flex items-center gap-1 text-muted-text">
                        <span>Trades on site: {log.workerCount}</span>
                      </div>
                    )}
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      </div>

      {/* 5. Three-Column Workspace: Milestones | Payments | Site Log & Checklist */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Column 1: Milestone Timeline */}
        <div className="card-studio p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-serif font-semibold text-base text-ink">Turnkey Milestones</h3>
            <span className="text-[10px] font-mono text-muted-text">60-Day Schedule</span>
          </div>
          <div className="space-y-3">
            {activeProject.milestones.map((m, idx) => (
              <div
                key={m.id}
                className="p-3.5 rounded-card border border-border bg-surface text-xs space-y-2 hover:border-bronze/40 transition-colors"
              >
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-ink">
                    0{idx + 1}. {m.title}
                  </span>
                  <button
                    onClick={() => {
                      const nextStatus = m.status === 'completed' ? 'in_progress' : 'completed';
                      updateMilestoneStatus(activeProject.id, m.id, nextStatus as any);
                      toast.success(`Milestone status updated to ${nextStatus}`);
                    }}
                    className={cn(
                      'text-[10px] uppercase font-mono px-2 py-0.5 rounded font-bold transition-colors',
                      m.status === 'completed'
                        ? 'bg-status-sage/15 text-status-sage'
                        : 'bg-surface-subtle text-muted-text hover:text-ink'
                    )}
                  >
                    {m.status.replace('_', ' ')}
                  </button>
                </div>

                <div className="flex items-center justify-between text-[11px] text-muted-text font-mono">
                  <span>Phase: {m.phase}</span>
                  <span>Target: {m.targetDate.split('T')[0]}</span>
                </div>

                <div className="space-y-1 pt-1 border-t border-border/60 text-[10px] text-muted-text">
                  {m.deliverables.map((del) => (
                    <div key={del} className="flex items-center gap-1.5">
                      <span className="w-1 h-1 rounded-full bg-bronze" />
                      <span>{del}</span>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Column 2: Payment Schedule */}
        <div className="card-studio p-5 space-y-4">
          <h3 className="font-serif font-semibold text-base text-ink">Payment Milestones</h3>
          <div className="space-y-3">
            {activeProject.payments.map((py) => (
              <div
                key={py.id}
                className="p-3.5 rounded-card border border-border bg-surface text-xs space-y-1.5"
              >
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-ink">{py.stageName}</span>
                  <span
                    className={cn(
                      'text-[10px] uppercase font-mono px-1.5 py-0.5 rounded font-bold',
                      py.status === 'received'
                        ? 'bg-status-sage/15 text-status-sage'
                        : py.status === 'due'
                        ? 'bg-status-ochre/15 text-status-ochre'
                        : 'bg-surface-subtle text-muted-text'
                    )}
                  >
                    {py.status}
                  </span>
                </div>

                <div className="flex items-center justify-between font-serif font-bold text-sm text-ink tabular-nums">
                  <span className="font-mono tabular-nums text-gold">{formatINR(py.amount, false, currency)}</span>
                  {py.status === 'due' && (
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => {
                        recordPayment(activeProject.id, py.id, {
                          paymentMode: 'Bank Transfer',
                          referenceNo: `REF${Date.now()}`,
                        });
                        toast.success('Payment recorded successfully');
                      }}
                      className="text-[10px] h-7"
                    >
                      Record Receipt
                    </Button>
                  )}
                </div>

                <div className="text-[10px] text-muted-text font-mono flex items-center justify-between pt-1 border-t border-border/60">
                  <span>Due: {py.dueDate.split('T')[0]}</span>
                  {py.paidDate && <span>Paid: {py.paidDate.split('T')[0]}</span>}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Column 3: Site Updates & Handover Checklist */}
        <div className="card-studio p-5 space-y-5">
          {/* Site Log */}
          <div>
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-serif font-semibold text-base text-ink">Site Updates Feed</h3>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setShowAddUpdate(!showAddUpdate)}
                className="text-xs"
              >
                <Plus className="w-3.5 h-3.5 mr-1" />
                Post Update
              </Button>
            </div>

            {showAddUpdate && (
              <form onSubmit={handleCreateUpdate} className="p-3 rounded-card border border-border bg-surface-subtle space-y-2 mb-3 text-xs">
                <Input
                  label="Update Title"
                  placeholder="e.g. Italian marble polishing complete"
                  value={newUpdateTitle}
                  onChange={(e: React.ChangeEvent<HTMLInputElement>) => setNewUpdateTitle(e.target.value)}
                  required
                />
                <textarea
                  rows={2}
                  placeholder="Detailed notes from site engineer..."
                  value={newUpdateNote}
                  onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => setNewUpdateNote(e.target.value)}
                  className="w-full rounded-input border border-border bg-surface p-2 text-xs text-ink"
                />
                <div className="flex justify-end gap-2">
                  <Button type="button" variant="outline" size="sm" onClick={() => setShowAddUpdate(false)}>
                    Cancel
                  </Button>
                  <Button type="submit" variant="primary" size="sm">
                    Post
                  </Button>
                </div>
              </form>
            )}

            <div className="space-y-2.5 max-h-48 overflow-y-auto pr-1 text-xs">
              {activeProject.siteUpdates.map((su) => (
                <div key={su.id} className="p-3 rounded-card border border-border bg-surface">
                  <p className="font-semibold text-ink">{su.title}</p>
                  <p className="text-[11px] text-muted-text mt-0.5">{su.note}</p>
                  <div className="flex items-center justify-between text-[10px] text-bronze font-mono mt-1 pt-1 border-t border-border/60">
                    <span>{su.author}</span>
                    <span>{su.date.split('T')[0]}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Handover Checklist */}
          <div className="pt-3 border-t border-border/80">
            <h3 className="font-serif font-semibold text-base text-ink mb-3">
              Handover Snag Checklist
            </h3>
            <div className="space-y-2 text-xs">
              {activeProject.checklist.map((chk) => (
                <div
                  key={chk.id}
                  onClick={() => toggleChecklistItem(activeProject.id, chk.id)}
                  className="flex items-center gap-2.5 p-2.5 rounded-input border border-border bg-surface hover:bg-surface-subtle cursor-pointer transition-colors"
                >
                  {chk.checked ? (
                    <CheckSquare className="w-4 h-4 text-status-sage shrink-0" />
                  ) : (
                    <Square className="w-4 h-4 text-muted-text shrink-0" />
                  )}
                  <span className={cn('text-xs', chk.checked ? 'line-through text-muted-text' : 'text-ink')}>
                    {chk.item}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}