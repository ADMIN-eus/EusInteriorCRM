import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { FollowUp, Lead } from '@/types';
import { useFollowUpStore } from '@/store/useFollowUpStore';
import { useLeadStore } from '@/store/useLeadStore';
import { useAuthStore } from '@/store/useAuthStore';
import { useUiStore } from '@/store/useUiStore';
import { usePermission } from '@/hooks/usePermission';
import { getVisiblePhone } from '@/lib/phoneMasking';
import { MonogramAvatar } from '@/components/leads/MonogramAvatar';
import { StageBadge, TemperatureBadge } from '@/components/leads/StageBadges';
import { formatCurrency, formatDateTime } from '@/lib/utils';
import {
  X,
  Phone,
  MessageSquare,
  Calendar,
  Clock,
  CheckCircle2,
  AlertTriangle,
  RotateCw,
  Building,
  MapPin,
  Sparkles,
  ArrowRight,
  ExternalLink,
  ShieldCheck,
  Compass,
  FileText,
  User,
} from 'lucide-react';
import { toast } from 'sonner';
import { addDays, formatISO, isPast, parseISO } from 'date-fns';
import { cn } from '@/lib/utils';

interface FollowUpDetailModalProps {
  followUp: FollowUp | null;
  isOpen: boolean;
  onClose: () => void;
  onOpenWhatsApp?: (lead: Lead) => void;
}

export function FollowUpDetailModal({
  followUp,
  isOpen,
  onClose,
  onOpenWhatsApp,
}: FollowUpDetailModalProps) {
  const navigate = useNavigate();
  const { completeFollowUp, rescheduleFollowUp, addFollowUp } = useFollowUpStore();
  const { leads, getActivitiesForLead, addActivity, updateLead, changeLeadStage } = useLeadStore();
  const { currentUser, users } = useAuthStore();
  const { isAdmin, isOwner, phoneVisibility, canViewOtherNumbers } = usePermission();
  const { currency } = useUiStore();

  const [outcomeNote, setOutcomeNote] = useState('');
  const [selectedOutcome, setSelectedOutcome] = useState<string>('connected_positive');
  const [scheduleNext, setScheduleNext] = useState(true);
  const [nextDate, setNextDate] = useState(formatISO(addDays(new Date(), 2), { representation: 'date' }));
  const [nextTime, setNextTime] = useState('11:30');
  const [nextType, setNextType] = useState<'call' | 'whatsapp' | 'meeting' | 'site_visit'>('call');
  const [nextAgenda, setNextAgenda] = useState('');
  const [visitAttendee, setVisitAttendee] = useState(currentUser.name || 'Satyam Raj');
  const [clientFeedback, setClientFeedback] = useState(followUp?.clientFeedback || '');
  const [measurementsTaken, setMeasurementsTaken] = useState(followUp?.measurementsTaken || false);

  if (!isOpen || !followUp) return null;

  const lead = leads.find((l) => l.id === followUp.leadId);
  const activities = lead ? getActivitiesForLead(lead.id) : [];
  const visibleLeadPhone = lead
    ? getVisiblePhone(lead, currentUser, { isAdmin, isOwner, phoneVisibility, canViewOtherNumbers })
    : { displayPhone: '', isMasked: true, fullPhone: null };

  const isOverdue =
    followUp.status === 'pending' &&
    isPast(parseISO(`${followUp.dueDate}T${followUp.time || '23:59'}`));

  const OUTCOME_PRESETS = [
    { id: 'connected_positive', label: '✅ Connected & Discussed (Positive)', nextType: 'meeting' as const },
    { id: 'site_visit_fixed', label: '📐 Site Visit & Measurement Booked', nextType: 'site_visit' as const },
    { id: 'studio_visit_booked', label: '🏢 Baner/KP Studio Visit Booked', nextType: 'meeting' as const },
    { id: 'whatsapp_catalog_sent', label: '💬 WhatsApp 3D Concept Shared', nextType: 'whatsapp' as const },
    { id: 'plans_shared', label: '📑 Floor Plan / 2D Layout Received', nextType: 'meeting' as const },
    { id: 'boq_discussed', label: '💰 BOQ Proposal & Specifications Discussed', nextType: 'call' as const },
    { id: 'booking_confirmed', label: '🎉 Booking Advance / Token Confirmed', nextType: 'meeting' as const },
    { id: 'callback_requested', label: '📞 Callback Requested (Busy / Driving)', nextType: 'call' as const },
    { id: 'call_not_answered', label: '⚠️ Not Reachable / Switched Off', nextType: 'call' as const },
    { id: 'possession_delayed', label: '⏳ Possession Delayed (> 9 Months)', nextType: 'call' as const },
    { id: 'budget_mismatch', label: '❌ Budget Mismatch (< ₹10 Lakhs)', nextType: 'call' as const },
    { id: 'lost_competitor', label: '❌ Lost to Another Studio / Contractor', nextType: 'call' as const },
    { id: 'invalid_lead', label: '🚫 Invalid Number / Not Inquiring', nextType: 'call' as const },
  ];

  const handleCompleteWithLog = (e: React.FormEvent) => {
    e.preventDefault();

    const outcomeObj = OUTCOME_PRESETS.find((o) => o.id === selectedOutcome);
    let summary = outcomeNote.trim() || outcomeObj?.label || 'Follow-up touchpoint conducted.';
    if (clientFeedback.trim()) {
      summary += ` | Client Feedback: "${clientFeedback.trim()}"`;
    }

    // 1. Mark current follow-up as complete WITH full tracking data
    completeFollowUp(followUp.id, {
      completedBy: currentUser.id,
      completedByName: currentUser.name,
      outcomeSummary: summary,
      stageAtCompletion: lead?.stage,
    });

    // 2. Add activity to lead timeline & update lead state
    if (lead) {
      const activityType = followUp.type === 'quote_followup' ? 'quotation' : followUp.type;
      addActivity(lead.id, {
        type: activityType,
        userId: currentUser.id,
        userName: currentUser.name,
        outcome: outcomeObj?.label || 'Completed',
        remark: summary,
      });

      const now = new Date();
      const updates: Partial<Lead> = {
        latestRemarkSummary: summary,
        latestRemarkDate: formatISO(now),
        latestRemarkExecutive: currentUser.name,
        lastInteractionOutcome: outcomeObj?.label || 'Follow-up Conducted',
        clientFeedback: clientFeedback.trim() || lead.clientFeedback,
        siteVisitFeedback: clientFeedback.trim() || lead.siteVisitFeedback,
        visitAttendeeName: visitAttendee || lead.visitAttendeeName,
      };

      if (!lead.firstContactedAt) {
        const createdTime = new Date(lead.createdAt || Date.now()).getTime();
        const elapsedMins = Math.max(1, Math.floor((now.getTime() - createdTime) / (1000 * 60)));
        updates.firstContactedAt = now.toISOString();
        updates.firstResponseMinutes = elapsedMins;
      }

      // Auto stage progressions based on disposition
      if (selectedOutcome === 'site_visit_fixed' && (lead.stage === 'new_lead' || lead.stage === 'contacted')) {
        changeLeadStage(lead.id, 'site_visit_scheduled', { id: currentUser.id, name: currentUser.name }, { siteVisitDate: nextDate });
      } else if (selectedOutcome === 'booking_confirmed') {
        changeLeadStage(lead.id, 'booking_token', { id: currentUser.id, name: currentUser.name });
      } else if (selectedOutcome === 'budget_mismatch' || selectedOutcome === 'lost_competitor' || selectedOutcome === 'invalid_lead') {
        const reason = selectedOutcome === 'budget_mismatch' ? 'budget_unrealistic' : selectedOutcome === 'lost_competitor' ? 'went_with_competitor' : 'other';
        changeLeadStage(lead.id, 'lost', { id: currentUser.id, name: currentUser.name }, { lostReason: reason, lostNotes: summary });
      } else {
        updateLead(lead.id, updates);
      }
    }

    // 3. Schedule next follow-up if requested — with stage tracking
    if (scheduleNext && lead) {
      addFollowUp({
        leadId: lead.id,
        leadName: lead.name,
        leadPhone: lead.phone,
        type: nextType,
        dueDate: nextDate,
        time: nextTime,
        note: nextAgenda.trim() || `Follow-up following: ${outcomeObj?.label}`,
        status: 'pending',
        assignedTo: lead.assignedTo || currentUser.id,
        stageAtCreation: lead.stage,
        createdBy: currentUser.id,
        createdByName: currentUser.name,
        visitAttendeeName: nextType === 'site_visit' ? visitAttendee : undefined,
        clientFeedback: clientFeedback.trim() || undefined,
        measurementsTaken: measurementsTaken || undefined,
      });
      toast.success(`Touchpoint recorded & next follow-up set for ${nextDate}!`);
    } else {
      toast.success('Follow-up marked as completed.');
    }

    onClose();
  };

  const handleQuickPresetDate = (days: number, timeStr = '11:00') => {
    setNextDate(formatISO(addDays(new Date(), days), { representation: 'date' }));
    setNextTime(timeStr);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-md animate-in fade-in select-none">
      <div
        className="relative w-full max-w-3xl max-h-[92vh] flex flex-col rounded-2xl bg-surface border border-gold/40 shadow-luxe overflow-hidden text-ink"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Ambient Gold Aura */}
        <div className="ambient-glow-gold -top-24 -right-12 opacity-30" />

        {/* Modal Top Header */}
        <div className="flex items-center justify-between px-5 sm:px-7 py-4 border-b border-border/80 bg-surface/90 relative z-10">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-ink border border-gold/40 flex items-center justify-center text-gold font-serif font-bold text-base shadow-gold-sm">
              ✦
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[10px] uppercase font-mono tracking-widest text-gold font-bold">
                  EUS INTERIOR TOUCHPOINT DOSSIER
                </span>
                {isOverdue && (
                  <span className="text-[9px] uppercase px-1.5 py-0.2 rounded-full bg-status-clay/20 text-status-clay border border-status-clay/40 font-mono font-bold">
                    Overdue
                  </span>
                )}
              </div>
              <h2 className="font-serif font-bold text-lg sm:text-xl text-ink">
                Follow-Up Details & Interaction Log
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

        {/* Modal Body - Scrollable */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-7 space-y-6 text-xs relative z-10">
          {/* 1. Client Snapshot Card (Pune Society & Mandate) */}
          {lead && (
            <div className="card-luxe p-4 bg-gradient-to-br from-surface to-surface-subtle/50 relative overflow-hidden">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-start gap-3 min-w-0">
                  <MonogramAvatar name={lead.name} stageId={lead.stage} size="md" />
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-serif font-bold text-base text-ink truncate">
                        {lead.name}
                      </span>
                      <span className="font-mono text-[10px] text-muted-text">
                        {lead.leadCode}
                      </span>
                      <StageBadge stageId={lead.stage} size="sm" />
                      <TemperatureBadge temperature={lead.temperature} />
                    </div>

                    <div className="flex flex-wrap items-center gap-2 text-muted-text mt-1 text-[11px]">
                      <span className="flex items-center gap-1 text-ink font-medium">
                        <MapPin className="w-3.5 h-3.5 text-gold shrink-0" />
                        {lead.locality}, Pune
                      </span>
                      <span>•</span>
                      <span>{lead.propertyType} ({lead.carpetArea} sq ft)</span>
                      <span>•</span>
                      <span className="font-serif font-bold text-gold-gradient tabular-nums">
                        {formatCurrency(lead.budget, true, currency)}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Direct Action Hub */}
                <div className="flex items-center gap-2 shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-border/60">
                  {!visibleLeadPhone.isMasked ? (
                    <a
                      href={`tel:${lead.phone}`}
                      className="p-2 rounded-input bg-surface border border-border hover:border-gold text-ink font-medium flex items-center gap-1.5 transition-colors shadow-xs"
                      title={`Call ${lead.phone}`}
                    >
                      <Phone className="w-3.5 h-3.5 text-gold" />
                      <span className="font-mono text-[11px] hidden sm:inline">{lead.phone}</span>
                    </a>
                  ) : (
                    <span
                      className="p-2 rounded-input bg-surface-subtle border border-border text-muted-text font-medium flex items-center gap-1.5 text-[11px] font-mono"
                      title="Full number restricted to assigned team member"
                    >
                      <Phone className="w-3.5 h-3.5" />
                      <span>{visibleLeadPhone.displayPhone}</span>
                    </span>
                  )}

                  {onOpenWhatsApp && (
                    <button
                      type="button"
                      onClick={() => onOpenWhatsApp(lead)}
                      className="p-2 rounded-input bg-[#25D366]/10 border border-[#25D366]/30 hover:bg-[#25D366]/20 text-[#25D366] font-semibold flex items-center gap-1.5 transition-colors shadow-xs"
                    >
                      <MessageSquare className="w-3.5 h-3.5" />
                      <span className="hidden sm:inline">WhatsApp</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      navigate(`/leads/${lead.id}`);
                    }}
                    className="p-2 rounded-input bg-surface-subtle hover:bg-surface border border-border text-muted-text hover:text-ink transition-colors"
                    title="Open Full Client Dossier"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* Pune Real-Life Interior Context Tags */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 mt-3.5 pt-3 border-t border-border/70 text-[10px] font-mono">
                <div className="p-2 rounded bg-surface border border-border/60">
                  <span className="text-muted-text block uppercase">Society Work Window</span>
                  <span className="font-semibold text-ink">10AM–1PM & 3:30–6PM</span>
                </div>
                <div className="p-2 rounded bg-surface border border-border/60">
                  <span className="text-muted-text block uppercase">Griha Pravesh Goal</span>
                  <span className="font-semibold text-gold">Diwali Lakshmi Pujan</span>
                </div>
                <div className="p-2 rounded bg-surface border border-border/60">
                  <span className="text-muted-text block uppercase">Modular Factory</span>
                  <span className="font-semibold text-ink">Chakan MIDC Line</span>
                </div>
                <div className="p-2 rounded bg-surface border border-border/60">
                  <span className="text-muted-text block uppercase">Key Access Status</span>
                  <span className="font-semibold text-status-sage">Pre-Possession Laser OK</span>
                </div>
              </div>
            </div>
          )}

          {/* 2. Current Follow-Up Agenda Box */}
          <div className="p-4 rounded-xl border border-border/80 bg-surface-subtle/50 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-mono text-[10px] uppercase font-bold text-gold tracking-wider flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5" />
                Scheduled Task Agenda
              </span>
              <span className="font-mono text-muted-text">
                Due: <strong className="text-ink">{followUp.dueDate}</strong> at{' '}
                <strong className="text-ink">{followUp.time}</strong>
                {followUp.rescheduledCount ? (
                  <span className="text-status-clay ml-1 font-bold">
                    (Rescheduled {followUp.rescheduledCount}x)
                  </span>
                ) : null}
              </span>
            </div>
            <p className="text-xs text-ink leading-relaxed font-sans">{followUp.note}</p>
          </div>

          {/* 3. Log Outcome & Disposition Form */}
          <form onSubmit={handleCompleteWithLog} className="space-y-4">
            <div className="space-y-2">
              <label className="text-[11px] uppercase font-mono font-bold tracking-wider text-muted-text block">
                Select Touchpoint Outcome
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {OUTCOME_PRESETS.map((preset) => {
                  const isSelected = selectedOutcome === preset.id;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => {
                        setSelectedOutcome(preset.id);
                        setNextType(preset.nextType);
                      }}
                      className={cn(
                        'p-2.5 rounded-input border text-left text-xs transition-all flex items-center justify-between',
                        isSelected
                          ? 'border-gold bg-gold/10 text-ink font-semibold shadow-gold-sm'
                          : 'border-border bg-surface hover:bg-surface-subtle text-muted-text'
                      )}
                    >
                      <span>{preset.label}</span>
                      {isSelected && <CheckCircle2 className="w-3.5 h-3.5 text-gold shrink-0" />}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Note & Remarks */}
            <div className="space-y-1.5">
              <label className="text-[11px] uppercase font-mono font-bold tracking-wider text-muted-text block">
                Detailed Discussion Remarks & Pune Site Notes
              </label>
              <textarea
                rows={3}
                value={outcomeNote}
                onChange={(e) => setOutcomeNote(e.target.value)}
                placeholder="e.g., Client visited site at Kharadi; floor laser dimensions taken. Requested German Hafele hardware for island kitchen. Next review scheduled at Baner studio..."
                className="w-full rounded-input border border-border bg-surface p-3 text-xs text-ink leading-relaxed placeholder:text-muted-text/60 focus:outline-none focus:border-gold"
              />
            </div>

            {/* Post-Visit Client Feedback & Observations */}
            <div className="p-3.5 rounded-xl border border-gold/30 bg-gold/5 space-y-2">
              <div className="flex items-center gap-1.5 text-gold font-serif font-bold text-xs">
                <MapPin className="w-3.5 h-3.5" />
                <span>Site Visit Client Feedback &amp; On-Site Reaction</span>
              </div>
              <div>
                <label className="text-[10px] font-mono uppercase text-muted-text block mb-1">
                  What was the client's direct feedback after the visit?
                </label>
                <textarea
                  rows={2}
                  value={clientFeedback}
                  onChange={(e) => setClientFeedback(e.target.value)}
                  placeholder="e.g. Client loved the open layout concept; insisted on German Blum fittings for kitchen. Budget flexible up to ₹32L..."
                  className="w-full rounded-input border border-border bg-surface p-2 text-xs text-ink placeholder:text-muted-text/60 focus:outline-none focus:border-gold"
                />
              </div>
              <div className="flex items-center gap-2 pt-1">
                <label className="flex items-center gap-2 cursor-pointer font-mono text-[11px] text-ink">
                  <input
                    type="checkbox"
                    checked={measurementsTaken}
                    onChange={(e) => setMeasurementsTaken(e.target.checked)}
                    className="rounded border-border text-gold focus:ring-gold"
                  />
                  <span>Laser Measurements &amp; Beam Offsets Taken on Site</span>
                </label>
              </div>
            </div>

            {/* Next Follow-up Step Generator */}
            <div className="p-4 rounded-xl border border-gold/30 bg-gold/5 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-gold" />
                  <span className="font-serif font-bold text-sm text-ink">
                    Schedule Next Cadence Touchpoint
                  </span>
                </div>
                <label className="flex items-center gap-2 cursor-pointer text-xs font-mono">
                  <input
                    type="checkbox"
                    checked={scheduleNext}
                    onChange={(e) => setScheduleNext(e.target.checked)}
                    className="rounded border-border text-gold focus:ring-gold"
                  />
                  <span>Auto-Schedule Next Step</span>
                </label>
              </div>

              {scheduleNext && (
                <div className="space-y-3 pt-2">
                  {/* Quick Smart Presets */}
                  <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-mono">
                    <span className="text-muted-text mr-1">Quick Presets:</span>
                    <button
                      type="button"
                      onClick={() => handleQuickPresetDate(1, '11:00')}
                      className="px-2.5 py-1 rounded-full bg-surface border border-border hover:border-gold text-ink"
                    >
                      Tomorrow 11 AM
                    </button>
                    <button
                      type="button"
                      onClick={() => handleQuickPresetDate(3, '15:00')}
                      className="px-2.5 py-1 rounded-full bg-surface border border-border hover:border-gold text-ink"
                    >
                      In 3 Days
                    </button>
                    <button
                      type="button"
                      onClick={() => handleQuickPresetDate(5, '11:30')}
                      className="px-2.5 py-1 rounded-full bg-surface border border-gold/40 text-gold font-semibold"
                    >
                      This Saturday (Site Measurement)
                    </button>
                    <button
                      type="button"
                      onClick={() => handleQuickPresetDate(14, '11:00')}
                      className="px-2.5 py-1 rounded-full bg-surface border border-border hover:border-gold text-ink"
                    >
                      Post-Possession (+14d)
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="text-[10px] uppercase font-mono text-muted-text block mb-1">
                        Touchpoint Type
                      </label>
                      <select
                        value={nextType}
                        onChange={(e) => setNextType(e.target.value as any)}
                        className="w-full h-8 rounded-input border border-border bg-surface px-2.5 text-xs text-ink focus:border-gold"
                      >
                        <option value="call">📞 Phone Call</option>
                        <option value="whatsapp">💬 WhatsApp Update</option>
                        <option value="site_visit">📐 Pune Site Measurement</option>
                        <option value="meeting">🏢 Baner/KP Studio Presentation</option>
                      </select>
                    </div>

                    <div>
                      <label className="text-[10px] uppercase font-mono text-muted-text block mb-1">
                        Next Date
                      </label>
                      <input
                        type="date"
                        value={nextDate}
                        onChange={(e) => setNextDate(e.target.value)}
                        className="w-full h-8 rounded-input border border-border bg-surface px-2.5 text-xs text-ink focus:border-gold"
                      />
                    </div>

                    <div>
                      <label className="text-[10px] uppercase font-mono text-muted-text block mb-1">
                        Next Time
                      </label>
                      <input
                        type="time"
                        value={nextTime}
                        onChange={(e) => setNextTime(e.target.value)}
                        className="w-full h-8 rounded-input border border-border bg-surface px-2.5 text-xs text-ink focus:border-gold"
                      />
                    </div>
                  </div>

                  {/* Who is going for visit (Required for Site Visits) */}
                  {nextType === 'site_visit' && (
                    <div className="p-3 rounded-lg border border-gold/40 bg-surface/90 space-y-1.5 animate-in fade-in">
                      <label className="text-[10px] uppercase font-mono font-bold text-gold block flex items-center gap-1.5">
                        <User className="w-3.5 h-3.5" />
                        Who is going for the Site Visit / Laser Measurement? *
                      </label>
                      <select
                        value={visitAttendee}
                        onChange={(e) => setVisitAttendee(e.target.value)}
                        className="w-full h-8 rounded-input border border-border bg-surface px-2.5 text-xs text-ink focus:border-gold"
                      >
                        {users.map((u) => (
                          <option key={u.id} value={u.name}>
                            {u.name} ({u.role.replace('_', ' ')})
                          </option>
                        ))}
                        <option value="Satyam Raj">Satyam Raj (Senior Interior Consultant)</option>
                        <option value="Rahul Upadhyay">Rahul Upadhyay (Principal Architect)</option>
                        <option value="Yogita">Yogita (Interior Architect)</option>
                        <option value="APS Team">APS Site Engineer Team</option>
                      </select>
                    </div>
                  )}

                  <div>
                    <input
                      type="text"
                      placeholder="Next Action Agenda (e.g., Present 3D VR renders for kitchen & master bedroom)"
                      value={nextAgenda}
                      onChange={(e) => setNextAgenda(e.target.value)}
                      className="w-full h-8 rounded-input border border-border bg-surface px-3 text-xs text-ink placeholder:text-muted-text/60 focus:border-gold"
                    />
                  </div>
                </div>
              )}
            </div>

            {/* Modal Actions */}
            <div className="flex items-center justify-between pt-3 border-t border-border/80">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-input border border-border hover:bg-surface-subtle text-muted-text hover:text-ink text-xs font-medium transition-colors"
              >
                Close
              </button>

              <button
                type="submit"
                className="btn-gold-luxe px-5 py-2.5 rounded-input text-xs font-bold shadow-gold-sm flex items-center gap-2"
              >
                <CheckCircle2 className="w-4 h-4 stroke-[2.5]" />
                <span>Save Log & Advance Touchpoint</span>
              </button>
            </div>
          </form>

          {/* 4. Previous Activity & Conversation Timeline */}
          {activities.length > 0 && (
            <div className="pt-4 border-t border-border/80 space-y-3">
              <span className="font-mono text-[10px] uppercase font-bold text-muted-text tracking-wider block">
                Chronological Touchpoint History ({activities.length} Recorded)
              </span>

              <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                {activities.slice(0, 5).map((act) => (
                  <div
                    key={act.id}
                    className="p-2.5 rounded-input bg-surface-subtle border border-border/60 text-xs flex items-start gap-2.5"
                  >
                    <div className="w-6 h-6 rounded-full bg-surface border border-border flex items-center justify-center shrink-0 mt-0.5 text-gold font-bold text-[10px]">
                      {act.type === 'call' ? '📞' : act.type === 'whatsapp' ? '💬' : '📝'}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between">
                        <span className="font-medium text-ink">{act.outcome || act.type}</span>
                        <span className="text-[10px] font-mono text-muted-text">
                          {formatDateTime(act.timestamp)}
                        </span>
                      </div>
                      <p className="text-[11px] text-muted-text mt-0.5 leading-relaxed">
                        {act.remark}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
