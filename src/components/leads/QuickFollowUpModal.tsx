import React, { useState, useEffect } from 'react';
import { FollowUp, FollowUpType, Lead, StageId } from '@/types';
import { useLeadStore } from '@/store/useLeadStore';
import { useFollowUpStore } from '@/store/useFollowUpStore';
import { useAuthStore } from '@/store/useAuthStore';
import { useUiStore } from '@/store/useUiStore';
import { usePermission } from '@/hooks/usePermission';
import { getVisiblePhone } from '@/lib/phoneMasking';
import { getLeadConnectAndFollowUpSummary, formatPossessionStatusLabel } from '@/lib/puneLeadMaster';
import { formatCurrency } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { StageBadge } from './StageBadges';
import {
  X,
  PhoneCall,
  CalendarCheck,
  CheckCircle2,
  Clock,
  Lock,
  Sparkles,
  MapPin,
  Building2,
  MessageSquare,
} from 'lucide-react';
import { addDays, formatISO } from 'date-fns';
import { toast } from 'sonner';

interface QuickFollowUpModalProps {
  lead: Lead | null;
  isOpen: boolean;
  onClose: () => void;
  onOpenWhatsApp?: (lead: Lead) => void;
}

type OutcomeKey =
  | 'connected_positive'
  | 'site_visit_fixed'
  | 'boq_discussed'
  | 'callback_busy'
  | 'no_answer'
  | 'not_interested';

const OUTCOME_OPTIONS: ReadonlyArray<{
  id: OutcomeKey;
  label: string;
  marksConnected: boolean;
  defaultNextType: FollowUpType;
  targetStage?: StageId;
  summaryText: string;
}> = [
  {
    id: 'connected_positive',
    label: 'Connected — Positive Interest',
    marksConnected: true,
    defaultNextType: 'call',
    targetStage: 'contacted',
    summaryText: 'Connected — Positive discussion on layout & scope',
  },
  {
    id: 'site_visit_fixed',
    label: 'Site Visit / Laser Scan Fixed',
    marksConnected: true,
    defaultNextType: 'site_visit',
    targetStage: 'site_visit_scheduled',
    summaryText: 'Connected — Pune site visit scheduled',
  },
  {
    id: 'boq_discussed',
    label: 'BOQ / Budget Discussed',
    marksConnected: true,
    defaultNextType: 'quote_followup',
    summaryText: 'Connected — BOQ specifications & estimate discussed',
  },
  {
    id: 'callback_busy',
    label: 'Busy / Call Back Later',
    marksConnected: true,
    defaultNextType: 'call',
    summaryText: 'Connected briefly — Client requested call back',
  },
  {
    id: 'no_answer',
    label: 'Ringing / Not Reachable',
    marksConnected: false,
    defaultNextType: 'call',
    summaryText: 'Attempted call — No answer / switched off',
  },
  {
    id: 'not_interested',
    label: 'Not Interested / Dropped',
    marksConnected: false,
    defaultNextType: 'call',
    targetStage: 'not_interested',
    summaryText: 'Client opted out / not interested',
  },
];

export function QuickFollowUpModal({
  lead,
  isOpen,
  onClose,
  onOpenWhatsApp,
}: QuickFollowUpModalProps) {
  const { updateLead, addActivity } = useLeadStore();
  const { followUps, addFollowUp, completeFollowUp } = useFollowUpStore();
  const { currentUser } = useAuthStore();
  const { currency } = useUiStore();
  const { isAdmin, isOwner, phoneVisibility, canViewOtherNumbers } = usePermission();

  const todayIso = formatISO(new Date(), { representation: 'date' });
  const [selectedOutcome, setSelectedOutcome] = useState<OutcomeKey>('connected_positive');
  const [note, setNote] = useState('');
  const [scheduleNext, setScheduleNext] = useState(true);
  const [nextDate, setNextDate] = useState(formatISO(addDays(new Date(), 1), { representation: 'date' }));
  const [nextTime, setNextTime] = useState('11:30');
  const [nextType, setNextType] = useState<FollowUpType>('call');
  const [completeOpenFollowUp, setCompleteOpenFollowUp] = useState(true);

  useEffect(() => {
    if (isOpen && lead) {
      const leadFollowUps = followUps.filter((f) => f.leadId === lead.id);
      const summary = getLeadConnectAndFollowUpSummary(lead, leadFollowUps, todayIso);
      setSelectedOutcome(summary.hasStartedConnect ? 'connected_positive' : 'connected_positive');
      setNote('');
      setScheduleNext(true);
      setNextDate(formatISO(addDays(new Date(), 1), { representation: 'date' }));
      setNextTime('11:30');
      setNextType(summary.nextFollowUp?.type || 'call');
      setCompleteOpenFollowUp(Boolean(summary.nextFollowUp));
    }
  }, [isOpen, lead, followUps, todayIso]);

  if (!isOpen || !lead) return null;

  const leadFollowUps = followUps.filter((f) => f.leadId === lead.id);
  const summary = getLeadConnectAndFollowUpSummary(lead, leadFollowUps, todayIso);
  const visiblePhone = getVisiblePhone(lead, currentUser, {
    isAdmin,
    isOwner,
    phoneVisibility,
    canViewOtherNumbers,
  });

  const handleSelectOutcome = (opt: (typeof OUTCOME_OPTIONS)[number]) => {
    setSelectedOutcome(opt.id);
    setNextType(opt.defaultNextType);
    if (opt.id === 'not_interested') {
      setScheduleNext(false);
    } else {
      setScheduleNext(true);
    }
  };

  const handleQuickDateChip = (offsetDays: number, defaultTime = '11:30') => {
    setScheduleNext(true);
    setNextDate(formatISO(addDays(new Date(), offsetDays), { representation: 'date' }));
    setNextTime(defaultTime);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const chosen = OUTCOME_OPTIONS.find((o) => o.id === selectedOutcome) || OUTCOME_OPTIONS[0];
    const nowIso = new Date().toISOString();

    const finalRemark = note.trim() || chosen.summaryText;

    // 1. Mark current pending follow-up complete if requested
    if (completeOpenFollowUp && summary.nextFollowUp) {
      completeFollowUp(summary.nextFollowUp.id, {
        completedBy: currentUser.id,
        completedByName: currentUser.name,
        outcomeSummary: finalRemark,
        stageAtCompletion: lead.stage,
      });
    }

    // 2. Schedule next follow-up if requested and not closed
    let nextScheduledDate = lead.nextFollowUpDate;
    if (scheduleNext && selectedOutcome !== 'not_interested' && nextDate) {
      addFollowUp({
        leadId: lead.id,
        leadName: lead.name,
        leadPhone: lead.phone,
        type: nextType,
        dueDate: nextDate,
        time: nextTime || '11:30',
        note: finalRemark,
        status: 'pending',
        assignedTo: lead.assignedTo || currentUser.id,
        puneZone: lead.puneZone,
        societyName: lead.builderSocietyName || lead.locality,
        stageAtCreation: lead.stage,
        createdBy: currentUser.id,
        createdByName: currentUser.name,
      });
      nextScheduledDate = nextDate;
    }

    // 3. Determine lead updates (firstContactedAt, stage advance, remark summary)
    const leadUpdates: Partial<Lead> = {
      lastInteractionOutcome: finalRemark,
      latestRemarkSummary: finalRemark,
      latestRemarkDate: nowIso,
      latestRemarkExecutive: currentUser.name,
      ...(nextScheduledDate ? { nextFollowUpDate: nextScheduledDate } : {}),
    };

    if (chosen.marksConnected && !lead.firstContactedAt) {
      leadUpdates.firstContactedAt = nowIso;
      if (lead.createdAt) {
        const elapsedMins = Math.max(
          1,
          Math.round((Date.now() - new Date(lead.createdAt).getTime()) / (1000 * 60))
        );
        leadUpdates.firstResponseMinutes = elapsedMins;
      }
    }

    // Move stage cleanly when appropriate
    if (selectedOutcome === 'not_interested') {
      leadUpdates.stage = 'not_interested';
    } else if (selectedOutcome === 'site_visit_fixed') {
      leadUpdates.stage = 'site_visit_scheduled';
      if (scheduleNext && nextType === 'site_visit' && nextDate) {
        leadUpdates.siteVisitDate = nextDate;
        leadUpdates.siteVisitStatus = 'scheduled';
      }
    } else if (
      chosen.marksConnected &&
      (lead.stage === 'new_lead' || lead.stage === 'not_contacted')
    ) {
      leadUpdates.stage = 'contacted';
    } else if (
      selectedOutcome === 'no_answer' &&
      lead.stage === 'new_lead'
    ) {
      leadUpdates.stage = 'contact_attempted';
    }

    updateLead(lead.id, leadUpdates);

    // 4. Add activity log entry on lead timeline
    addActivity(lead.id, {
      type: nextType === 'site_visit' ? 'site_visit' : nextType === 'whatsapp' ? 'whatsapp' : 'call',
      userId: currentUser.id,
      userName: currentUser.name,
      outcome: chosen.label,
      remark: finalRemark,
      nextFollowUpDate: scheduleNext ? nextDate : undefined,
      nextFollowUpTime: scheduleNext ? nextTime : undefined,
    });

    toast.success(
      chosen.marksConnected
        ? `Connected & Highlighted: ${lead.name}`
        : `Follow-up Logged: ${lead.name}`,
      {
        description: scheduleNext
          ? `Next follow-up set for ${nextDate} at ${nextTime}.`
          : 'Outcome saved to timeline & MongoDB.',
      }
    );

    onClose();
  };

  const possessionLabel = formatPossessionStatusLabel(lead.possessionStatus);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-3 sm:p-4"
      onClick={onClose}
    >
      <div
        className="card-luxe w-full max-w-xl p-5 space-y-4 border border-gold/40 shadow-elevated max-h-[92vh] overflow-y-auto animate-in fade-in zoom-in-95"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 pb-3 border-b border-border/80">
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="font-serif text-lg sm:text-xl font-bold text-ink truncate">
                {lead.name}
              </h2>
              <StageBadge stageId={lead.stage} size="sm" />
              {summary.hasStartedConnect ? (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-emerald-500/15 text-emerald-400 border border-emerald-500/35">
                  <Sparkles className="w-2.5 h-2.5" />
                  Started Connect
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-amber-500/15 text-amber-400 border border-amber-500/35">
                  <Clock className="w-2.5 h-2.5" />
                  First Connect Pending
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2 text-xs text-muted-text mt-1">
              <span className="font-medium text-ink">
                {lead.propertyType} ({lead.carpetArea} sq ft)
              </span>
              <span>•</span>
              <span className="text-gold font-semibold">{formatCurrency(lead.budget, true, currency)}</span>
              <span>•</span>
              <span className="inline-flex items-center gap-1">
                <MapPin className="w-3 h-3 text-gold" />
                {lead.locality}
              </span>
              {lead.builderSocietyName && (
                <>
                  <span>•</span>
                  <span className="inline-flex items-center gap-1 text-ink">
                    <Building2 className="w-3 h-3 text-bronze" />
                    {lead.builderSocietyName}
                  </span>
                </>
              )}
              {possessionLabel && (
                <span className="px-1.5 py-0.2 rounded bg-surface-subtle border border-border text-[10px] font-mono">
                  {possessionLabel}
                </span>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-muted-text hover:text-ink hover:bg-surface-subtle"
            aria-label="Close modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Contact Bar + Existing Follow-up Status */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-xl bg-surface-subtle border border-border text-xs">
          <div className="flex items-center gap-2">
            {visiblePhone.isMasked ? (
              <span className="inline-flex items-center gap-1 font-mono text-amber-400">
                <Lock className="w-3.5 h-3.5" />
                {visiblePhone.displayPhone}
              </span>
            ) : (
              <>
                <a
                  href={`tel:${visiblePhone.displayPhone}`}
                  className="inline-flex items-center gap-1.5 font-mono font-semibold text-emerald-400 hover:underline"
                >
                  <PhoneCall className="w-3.5 h-3.5" />
                  {visiblePhone.displayPhone}
                </a>
                {onOpenWhatsApp && (
                  <button
                    type="button"
                    onClick={() => onOpenWhatsApp(lead)}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#25D366]/15 text-[#25D366] border border-[#25D366]/30 text-[11px] font-medium hover:bg-[#25D366]/25"
                  >
                    <MessageSquare className="w-3 h-3" />
                    WhatsApp
                  </button>
                )}
              </>
            )}
          </div>

          <div className="text-[11px] font-mono text-muted-text">
            {summary.completedCount} done ·{' '}
            <span
              className={
                summary.followupStatus === 'overdue'
                  ? 'text-rose-400 font-bold'
                  : summary.followupStatus === 'due_today'
                    ? 'text-amber-400 font-bold'
                    : 'text-ink'
              }
            >
              {summary.followupLabel}
            </span>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* 1-Click Connect Outcome */}
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-ink block">
              1. Call / Interaction Outcome (Highlights lead as Started Connect)
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
              {OUTCOME_OPTIONS.map((opt) => {
                const active = selectedOutcome === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => handleSelectOutcome(opt)}
                    className={`px-3 py-2 rounded-xl border text-left text-xs transition-all flex items-center justify-between gap-2 ${
                      active
                        ? opt.id === 'not_interested'
                          ? 'bg-status-clay/15 border-status-clay text-status-clay font-semibold'
                          : opt.marksConnected
                            ? 'bg-emerald-500/15 border-emerald-500 text-emerald-400 font-semibold'
                            : 'bg-amber-500/15 border-amber-500 text-amber-400 font-semibold'
                        : 'bg-surface border-border text-muted-text hover:text-ink hover:bg-surface-subtle'
                    }`}
                  >
                    <span className="truncate">{opt.label}</span>
                    {opt.marksConnected && (
                      <span className="text-[9px] font-mono px-1.5 py-0.2 rounded bg-black/15 shrink-0">
                        Connect
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Client Discussion Remark */}
          <div className="space-y-1">
            <label className="text-xs font-semibold text-ink block">
              2. Quick Discussion Note
            </label>
            <textarea
              rows={2}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="e.g. Discussed Baner 3 BHK modular kitchen & wardrobe brief; wants 3D quote by Friday."
              className="w-full rounded-input border border-border bg-surface-subtle p-2.5 text-xs text-ink placeholder:text-muted-text/60 focus:border-gold focus:outline-none"
            />
          </div>

          {/* Complete Active Follow-up Toggle (if one exists) */}
          {summary.nextFollowUp && (
            <label className="flex items-center gap-2 p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-xs text-ink cursor-pointer">
              <input
                type="checkbox"
                checked={completeOpenFollowUp}
                onChange={(e) => setCompleteOpenFollowUp(e.target.checked)}
                className="rounded border-border text-emerald-500 focus:ring-emerald-500"
              />
              <span className="flex-1">
                Mark open follow-up (<strong>{summary.nextFollowUp.dueDate}</strong>) as{' '}
                <strong className="text-emerald-400">Completed</strong>
              </span>
            </label>
          )}

          {/* 3. Schedule Next Follow-up */}
          {selectedOutcome !== 'not_interested' && (
            <div className="p-3 rounded-xl bg-surface-subtle border border-border space-y-2.5">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <label className="flex items-center gap-2 text-xs font-semibold text-ink cursor-pointer">
                  <input
                    type="checkbox"
                    checked={scheduleNext}
                    onChange={(e) => setScheduleNext(e.target.checked)}
                    className="rounded border-border text-gold focus:ring-gold"
                  />
                  <span className="flex items-center gap-1.5">
                    <CalendarCheck className="w-3.5 h-3.5 text-gold" />
                    Schedule Next Follow-Up Reminder
                  </span>
                </label>

                <div className="flex items-center gap-1 flex-wrap">
                  <button
                    type="button"
                    onClick={() => handleQuickDateChip(0, '17:30')}
                    className="px-2 py-0.5 rounded-full text-[10px] font-mono border border-border bg-surface hover:border-gold text-ink"
                  >
                    Today 5:30 PM
                  </button>
                  <button
                    type="button"
                    onClick={() => handleQuickDateChip(1, '11:30')}
                    className="px-2 py-0.5 rounded-full text-[10px] font-mono border border-border bg-surface hover:border-gold text-ink"
                  >
                    Tomorrow
                  </button>
                  <button
                    type="button"
                    onClick={() => handleQuickDateChip(2, '11:30')}
                    className="px-2 py-0.5 rounded-full text-[10px] font-mono border border-border bg-surface hover:border-gold text-ink"
                  >
                    +2 Days
                  </button>
                  <button
                    type="button"
                    onClick={() => handleQuickDateChip(5, '16:00')}
                    className="px-2 py-0.5 rounded-full text-[10px] font-mono border border-border bg-surface hover:border-gold text-ink"
                  >
                    +5 Days
                  </button>
                </div>
              </div>

              {scheduleNext && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <div>
                    <span className="text-[10px] font-mono text-muted-text block mb-0.5">Type</span>
                    <select
                      value={nextType}
                      onChange={(e) => setNextType(e.target.value as FollowUpType)}
                      className="w-full h-8 rounded-input border border-border bg-surface px-2 text-xs text-ink focus:border-gold focus:outline-none"
                    >
                      <option value="call">Phone Call</option>
                      <option value="whatsapp">WhatsApp Follow-up</option>
                      <option value="site_visit">Pune Site Visit</option>
                      <option value="meeting">Studio Meeting (Baner/KP)</option>
                      <option value="quote_followup">BOQ / Quote Closing</option>
                    </select>
                  </div>
                  <div>
                    <span className="text-[10px] font-mono text-muted-text block mb-0.5">Due Date</span>
                    <input
                      type="date"
                      value={nextDate}
                      onChange={(e) => setNextDate(e.target.value)}
                      className="w-full h-8 rounded-input border border-border bg-surface px-2 text-xs text-ink focus:border-gold focus:outline-none"
                    />
                  </div>
                  <div>
                    <span className="text-[10px] font-mono text-muted-text block mb-0.5">Time</span>
                    <input
                      type="time"
                      value={nextTime}
                      onChange={(e) => setNextTime(e.target.value)}
                      className="w-full h-8 rounded-input border border-border bg-surface px-2 text-xs text-ink focus:border-gold focus:outline-none"
                    />
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Footer Buttons */}
          <div className="flex items-center justify-end gap-2 pt-2 border-t border-border/80">
            <Button type="button" variant="outline" size="sm" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" variant="bronze-glow" size="sm" className="btn-gold-luxe font-bold">
              <CheckCircle2 className="w-3.5 h-3.5 mr-1.5" />
              Save Outcome &amp; Sync
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
