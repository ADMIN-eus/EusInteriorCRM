import React, { useState } from 'react';
import { Lead, Activity, ActivityType, InterestLevel, MainObjection } from '@/types';
import { useLeadStore } from '@/store/useLeadStore';
import { useFollowUpStore } from '@/store/useFollowUpStore';
import { useAuthStore } from '@/store/useAuthStore';
import { formatISO, format } from 'date-fns';
import {
  X,
  MessageSquarePlus,
  PhoneCall,
  PhoneIncoming,
  MessageCircle,
  Users,
  MapPin,
  Video,
  FileSpreadsheet,
  IndianRupee,
  Calendar,
  Clock,
  Sparkles,
  AlertCircle,
  Paperclip,
  CheckCircle2,
  Save,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { toast } from 'sonner';

interface ClientRemarkModalProps {
  lead: Lead;
  isOpen: boolean;
  onClose: () => void;
}

const ACTIVITY_OPTIONS: { id: ActivityType; label: string; icon: any }[] = [
  { id: 'outgoing_call', label: 'Outgoing Call', icon: PhoneCall },
  { id: 'incoming_call', label: 'Incoming Call', icon: PhoneIncoming },
  { id: 'whatsapp', label: 'WhatsApp Chat', icon: MessageCircle },
  { id: 'office_meeting', label: 'Office / Studio Meeting', icon: Users },
  { id: 'site_visit', label: 'Site Measurement / Visit', icon: MapPin },
  { id: 'video_consultation', label: 'Video Consultation', icon: Video },
  { id: 'quotation_discussion', label: 'Quotation / BOQ Discussion', icon: FileSpreadsheet },
  { id: 'payment_discussion', label: 'Payment / Token Discussion', icon: IndianRupee },
  { id: 'other', label: 'Other Interaction', icon: MessageSquarePlus },
];

const INTEREST_LEVELS: { id: InterestLevel; label: string; color: string; badge: string }[] = [
  { id: 'ready_to_close', label: 'Ready to Close (High Intent)', color: 'text-emerald-400', badge: 'bg-emerald-500/15 border-emerald-500/40' },
  { id: 'high', label: 'High (Very Interested)', color: 'text-gold', badge: 'bg-gold/15 border-gold/40' },
  { id: 'medium', label: 'Medium (Evaluating)', color: 'text-sky-400', badge: 'bg-sky-500/15 border-sky-500/40' },
  { id: 'low', label: 'Low (Lukewarm / Skeptical)', color: 'text-status-clay', badge: 'bg-status-clay/15 border-status-clay/40' },
];

const OBJECTION_OPTIONS: { id: MainObjection; label: string }[] = [
  { id: 'none', label: 'None (Positive / Clear Path)' },
  { id: 'price_budget', label: 'Pricing / Thinks budget is high' },
  { id: 'competitor_comparing', label: 'Comparing with competitor companies' },
  { id: 'possession_delayed', label: 'Possession delayed by builder' },
  { id: 'family_approval', label: 'Waiting for family / spouse discussion' },
  { id: 'scope_clarity', label: 'Need more 3D / material scope clarity' },
  { id: 'timeline', label: 'Concerned about festive handover timeline' },
];

export function ClientRemarkModal({ lead, isOpen, onClose }: ClientRemarkModalProps) {
  const { addActivity, updateLead } = useLeadStore();
  const { addFollowUp } = useFollowUpStore();
  const { currentUser } = useAuthStore();

  const [activityType, setActivityType] = useState<ActivityType>('outgoing_call');
  const [remarkText, setRemarkText] = useState('');
  const [customerResponse, setCustomerResponse] = useState('');
  const [interestLevel, setInterestLevel] = useState<InterestLevel>('high');
  const [mainObjection, setMainObjection] = useState<MainObjection>('none');
  const [nextAction, setNextAction] = useState('');
  const [scheduleNextFollowUp, setScheduleNextFollowUp] = useState(true);
  const [nextFollowUpDate, setNextFollowUpDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 2);
    return format(d, 'yyyy-MM-dd');
  });
  const [nextFollowUpTime, setNextFollowUpTime] = useState('15:00');
  const [attachmentName, setAttachmentName] = useState('');

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!remarkText.trim()) {
      toast.error('Please enter the custom remark / discussion summary.');
      return;
    }

    const now = formatISO(new Date());

    // 1. Add structured activity
    addActivity(lead.id, {
      type: activityType,
      userId: currentUser.id,
      userName: currentUser.name,
      outcome: `Logged ${activityType.replace('_', ' ')} (${interestLevel.replace('_', ' ')})`,
      remark: remarkText.trim(),
      customerResponse: customerResponse.trim() || undefined,
      interestLevel,
      mainObjection,
      nextAction: nextAction.trim() || undefined,
      nextFollowUpDate: scheduleNextFollowUp ? nextFollowUpDate : undefined,
      nextFollowUpTime: scheduleNextFollowUp ? nextFollowUpTime : undefined,
      attachmentName: attachmentName.trim() || undefined,
    });

    // 2. Update lead with latest remark summary & interest level
    updateLead(lead.id, {
      latestRemarkSummary: remarkText.trim(),
      latestRemarkDate: now,
      latestRemarkExecutive: currentUser.name,
      latestInterestLevel: interestLevel,
      lastActivityAt: now,
      updatedAt: now,
    });

    // 3. Automatically schedule next follow-up task if requested
    if (scheduleNextFollowUp && nextFollowUpDate) {
      addFollowUp({
        leadId: lead.id,
        leadName: lead.name,
        leadPhone: lead.phone,
        type: activityType === 'whatsapp' ? 'whatsapp' : activityType === 'site_visit' ? 'site_visit' : 'call',
        dueDate: nextFollowUpDate,
        time: nextFollowUpTime || '11:00',
        note: nextAction.trim() || `Follow-up after ${activityType.replace('_', ' ')}: ${remarkText.slice(0, 80)}...`,
        status: 'pending',
        assignedTo: lead.assignedTo || currentUser.id,
        priority: interestLevel === 'ready_to_close' || interestLevel === 'high' ? 'high' : 'normal',
        stageAtCreation: lead.stage,
      });
    }

    toast.success('Client remark & timeline activity recorded!', {
      description: scheduleNextFollowUp ? `Next follow-up scheduled for ${nextFollowUpDate}` : undefined,
    });

    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-sm animate-in fade-in select-none">
      <div
        className="relative w-full max-w-2xl max-h-[92vh] flex flex-col rounded-2xl bg-surface border border-gold/40 shadow-2xl overflow-hidden text-ink"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-border/80 bg-surface-subtle/50">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-gold/15 border border-gold/40 flex items-center justify-center text-gold shadow-gold-sm">
              <MessageSquarePlus className="w-4 h-4" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-serif font-bold text-base text-ink">
                  Log Client Remark & Touchpoint
                </span>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-gold/10 text-gold border border-gold/30 font-bold">
                  {lead.name} • {lead.leadCode}
                </span>
              </div>
              <p className="text-[11px] text-muted-text">
                Chronological interaction record with customer response, interest level, objections & next follow-up
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 rounded-input border border-border/80 hover:bg-surface-subtle text-muted-text hover:text-ink transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Form Body */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-4 text-xs">
          {/* Automatic Metadata Banner */}
          <div className="p-3 rounded-xl bg-surface-subtle border border-border/70 flex flex-wrap items-center justify-between gap-3 font-mono text-[11px]">
            <div className="flex items-center gap-2">
              <Clock className="w-3.5 h-3.5 text-gold" />
              <span className="text-muted-text">Automatic Timestamp:</span>
              <span className="text-ink font-bold">{format(new Date(), 'dd MMM yyyy, hh:mm a')}</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-muted-text">Executive:</span>
              <span className="text-gold font-bold">{currentUser.name} ({currentUser.role.replace('_', ' ')})</span>
            </div>
          </div>

          {/* 1. Activity Type Selector Grid */}
          <div>
            <label className="text-[10px] font-mono uppercase tracking-wider text-muted-text font-semibold block mb-1.5">
              1. Interaction / Touchpoint Type *
            </label>
            <div className="grid grid-cols-3 gap-2">
              {ACTIVITY_OPTIONS.map((opt) => {
                const Icon = opt.icon;
                const isSelected = activityType === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setActivityType(opt.id)}
                    className={`p-2.5 rounded-xl border text-left flex items-center gap-2 transition-all ${
                      isSelected
                        ? 'bg-ink text-gold border-gold font-bold shadow-gold-sm'
                        : 'bg-surface border-border/80 text-muted-text hover:text-ink hover:bg-surface-subtle'
                    }`}
                  >
                    <Icon className={`w-3.5 h-3.5 shrink-0 ${isSelected ? 'text-gold' : 'text-muted-text'}`} />
                    <span className="truncate text-[11px]">{opt.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 2. Custom Remarks (Large Text Area) */}
          <div>
            <label className="text-[10px] font-mono uppercase tracking-wider text-muted-text font-semibold block mb-1.5">
              2. Custom Discussion Remarks & Notes *
            </label>
            <textarea
              rows={3}
              required
              value={remarkText}
              onChange={(e) => setRemarkText(e.target.value)}
              placeholder="e.g. Customer purchased a 2BHK in Wakad. Possession expected next month. Interested in complete home interiors. Budget ₹8 Lakhs. Wife also involved in decision. Requested portfolio on WhatsApp..."
              className="w-full bg-surface border border-border rounded-input p-3 text-xs text-ink focus:border-gold outline-none leading-relaxed"
            />
          </div>

          {/* 3. Customer Response & Reaction */}
          <div>
            <label className="text-[10px] font-mono uppercase tracking-wider text-muted-text font-semibold block mb-1.5">
              3. Customer Response & Direct Feedback
            </label>
            <Input
              value={customerResponse}
              onChange={(e) => setCustomerResponse(e.target.value)}
              placeholder="e.g. Likes our design aesthetic; requested a revised modular kitchen estimate by Friday"
              className="text-xs"
            />
          </div>

          {/* 4. Interest Level & 5. Main Objection Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="text-[10px] font-mono uppercase tracking-wider text-muted-text font-semibold block mb-1.5">
                4. Current Customer Interest Level *
              </label>
              <div className="space-y-1.5">
                {INTEREST_LEVELS.map((lvl) => {
                  const isSelected = interestLevel === lvl.id;
                  return (
                    <button
                      key={lvl.id}
                      type="button"
                      onClick={() => setInterestLevel(lvl.id)}
                      className={`w-full p-2 rounded-lg border text-left flex items-center justify-between text-xs transition-all ${
                        isSelected
                          ? `${lvl.badge} font-bold text-ink`
                          : 'bg-surface border-border text-muted-text hover:text-ink'
                      }`}
                    >
                      <span className={isSelected ? lvl.color : ''}>{lvl.label}</span>
                      {isSelected && <CheckCircle2 className={`w-3.5 h-3.5 ${lvl.color}`} />}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="text-[10px] font-mono uppercase tracking-wider text-muted-text font-semibold block mb-1.5">
                5. Main Objection or Concern
              </label>
              <select
                value={mainObjection}
                onChange={(e) => setMainObjection(e.target.value as MainObjection)}
                className="w-full bg-surface border border-border rounded-input px-3 py-2 text-xs font-medium text-ink focus:border-gold outline-none"
              >
                {OBJECTION_OPTIONS.map((obj) => (
                  <option key={obj.id} value={obj.id}>
                    {obj.label}
                  </option>
                ))}
              </select>

              {/* Optional Attachment */}
              <div className="mt-3">
                <label className="text-[10px] font-mono uppercase tracking-wider text-muted-text font-semibold flex items-center gap-1.5 mb-1">
                  <Paperclip className="w-3 h-3 text-gold" />
                  Optional Attachment / Document Ref
                </label>
                <Input
                  value={attachmentName}
                  onChange={(e) => setAttachmentName(e.target.value)}
                  placeholder="e.g. Floor_Plan_Wakad_v2.pdf or WhatsApp_Chat_Export.txt"
                  className="text-xs"
                />
              </div>
            </div>
          </div>

          {/* 6. Next Action & Next Follow-Up Scheduler */}
          <div className="p-4 rounded-xl bg-surface-subtle/80 border border-border/80 space-y-3">
            <div className="flex items-center justify-between">
              <span className="font-mono text-[10px] uppercase tracking-wider text-gold font-bold flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5" />
                6. Next Action & Follow-Up Automation
              </span>
              <label className="flex items-center gap-2 cursor-pointer text-xs font-medium text-ink">
                <input
                  type="checkbox"
                  checked={scheduleNextFollowUp}
                  onChange={(e) => setScheduleNextFollowUp(e.target.checked)}
                  className="rounded border-border text-gold focus:ring-gold"
                />
                <span>Auto-schedule follow-up task</span>
              </label>
            </div>

            <div>
              <label className="text-[10px] font-mono uppercase text-muted-text block mb-1">
                Next Action Required
              </label>
              <Input
                value={nextAction}
                onChange={(e) => setNextAction(e.target.value)}
                placeholder="e.g. Share revised 3D layout & BOQ on WhatsApp; call on Saturday evening"
                className="text-xs"
              />
            </div>

            {scheduleNextFollowUp && (
              <div className="grid grid-cols-2 gap-3 pt-1">
                <div>
                  <label className="text-[10px] font-mono uppercase text-muted-text block mb-1">
                    Follow-Up Date *
                  </label>
                  <input
                    type="date"
                    required
                    value={nextFollowUpDate}
                    onChange={(e) => setNextFollowUpDate(e.target.value)}
                    className="w-full bg-surface border border-border rounded-input px-3 py-1.5 text-xs font-mono text-ink focus:border-gold outline-none"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-mono uppercase text-muted-text block mb-1">
                    Preferred Time
                  </label>
                  <input
                    type="time"
                    value={nextFollowUpTime}
                    onChange={(e) => setNextFollowUpTime(e.target.value)}
                    className="w-full bg-surface border border-border rounded-input px-3 py-1.5 text-xs font-mono text-ink focus:border-gold outline-none"
                  />
                </div>
              </div>
            )}
          </div>

          {/* Modal Actions */}
          <div className="flex items-center justify-end gap-2 pt-3 border-t border-border/80">
            <Button type="button" variant="outline" size="sm" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" size="sm" className="btn-gold-luxe font-bold">
              <Save className="w-3.5 h-3.5 mr-1.5" />
              Save Remark & Update History
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}

