import React, { useState } from 'react';
import { useProjectStore } from '@/store/useProjectStore';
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
} from 'lucide-react';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';

export function Projects() {
  const { projects, updateMilestoneStatus, recordPayment, toggleChecklistItem, addSiteUpdate } =
    useProjectStore();

  const [selectedProjectId, setSelectedProjectId] = useState<string>(projects[0]?.id || '');
  const activeProject = projects.find((p) => p.id === selectedProjectId) || projects[0];
  const currency = useUiStore((s) => s.currency);

  const [newUpdateTitle, setNewUpdateTitle] = useState('');
  const [newUpdateNote, setNewUpdateNote] = useState('');
  const [showAddUpdate, setShowAddUpdate] = useState(false);

  const handleCreateUpdate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newUpdateTitle.trim()) return;

    addSiteUpdate(activeProject.id, {
      title: newUpdateTitle.trim(),
      note: newUpdateNote.trim(),
      date: new Date().toISOString(),
      author: 'Studio Site Team',
      stage: 'Site Fit-out',
      tags: ['Progress', 'Civil'],
    });

    setNewUpdateTitle('');
    setNewUpdateNote('');
    setShowAddUpdate(false);
    toast.success('Site update logged successfully');
  };

  if (!activeProject) {
    return (
      <div className="p-6 md:p-10 max-w-4xl mx-auto select-none space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-border/80 pb-4">
          <div>
            <h1 className="font-serif text-2xl sm:text-3xl font-semibold text-ink tracking-tight">
              Turnkey Projects & Site Execution
            </h1>
            <p className="text-xs sm:text-sm text-muted-text mt-0.5">
              Post-booking execution tracking: milestones, payment schedules & snag checklists.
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

  const completedMilestones = activeProject.milestones.filter((m) => m.status === 'completed').length;
  const progressPercent = Math.round((completedMilestones / activeProject.milestones.length) * 100);

  return (
    <div className="p-4 sm:p-6 md:p-8 space-y-6 max-w-7xl mx-auto select-none">
      {/* 1. Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-border/80 pb-4">
        <div>
          <h1 className="font-serif text-2xl sm:text-3xl font-semibold text-ink tracking-tight">
            Turnkey Projects & Site Execution
          </h1>
          <p className="text-xs sm:text-sm text-muted-text mt-0.5">
            Post-booking execution tracking: milestones, payment schedules & snag checklists.
          </p>
        </div>

        <select
          value={selectedProjectId}
          onChange={(e) => setSelectedProjectId(e.target.value)}
          className="h-9 rounded-input border border-border bg-surface px-3 text-xs font-semibold text-ink focus:border-bronze"
        >
          {projects.map((p) => (
            <option key={p.id} value={p.id}>
              {p.clientName} ({p.leadCode}) • {p.propertyType}
            </option>
          ))}
        </select>
      </div>

      {/* 2. Hero Project Overview Card */}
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
                Execution Progress
              </span>
              <span className="font-serif text-xl sm:text-2xl font-bold text-gold tabular-nums">
                {progressPercent}%
              </span>
            </div>
          </div>
        </div>

        {/* Progress Bar */}
        <div className="w-full bg-surface-subtle h-2.5 rounded-full overflow-hidden border border-border/60">
          <div
            className="bg-gradient-to-r from-gold/70 via-gold to-amber-300 h-full rounded-full transition-all duration-700 shadow-gold-sm"
            style={{ width: `${progressPercent}%` }}
          />
        </div>
      </div>

      {/* 3. Three-Column Workspace: Milestones | Payments | Site Log & Checklist */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Column 1: Milestone Timeline */}
        <div className="card-studio p-5 space-y-4">
          <h3 className="font-serif font-semibold text-base text-ink">Milestones & Phases</h3>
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
