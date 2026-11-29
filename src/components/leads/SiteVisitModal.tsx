import React, { useState } from 'react';
import { Lead } from '@/types';
import { useLeadStore } from '@/store/useLeadStore';
import { useAuthStore } from '@/store/useAuthStore';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  X,
  MapPin,
  Calendar,
  Clock,
  User,
  CheckCircle2,
  AlertCircle,
  FileText,
  Star,
  ArrowRight,
} from 'lucide-react';
import { toast } from 'sonner';
import { formatISO, addDays } from 'date-fns';

interface SiteVisitModalProps {
  lead: Lead;
  isOpen: boolean;
  onClose: () => void;
}

export function SiteVisitModal({ lead, isOpen, onClose }: SiteVisitModalProps) {
  const { updateLead, addActivity } = useLeadStore();
  const { currentUser, users } = useAuthStore();

  const [status, setStatus] = useState<'scheduled' | 'completed' | 'rescheduled' | 'cancelled'>(
    lead.siteVisitStatus || 'scheduled'
  );
  const [visitDate, setVisitDate] = useState(
    lead.siteVisitDate
      ? lead.siteVisitDate.split('T')[0]
      : formatISO(addDays(new Date(), 2), { representation: 'date' })
  );
  const [visitTime, setVisitTime] = useState(
    lead.siteVisitDate && lead.siteVisitDate.includes('T')
      ? lead.siteVisitDate.split('T')[1].slice(0, 5)
      : '11:00'
  );
  const [address, setAddress] = useState(lead.siteVisitAddress || lead.address || lead.locality || '');
  const [assignedExecutive, setAssignedExecutive] = useState(lead.assignedDesignerId || lead.assignedTo);
  const [completionRemarks, setCompletionRemarks] = useState(lead.siteVisitRemarks || '');
  const [customerFeedback, setCustomerFeedback] = useState(lead.siteVisitFeedback || '');
  const [nextAction, setNextAction] = useState(lead.siteVisitNextAction || 'Prepare 2D Space Layout & Estimate');

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    const fullVisitDateTime = `${visitDate}T${visitTime}`;

    // Automatically log this visit event into lead activity timeline
    const executiveUser = users.find((u) => u.id === assignedExecutive);
    const executiveName = executiveUser ? executiveUser.name : currentUser.name;

    // Update lead record
    updateLead(lead.id, {
      siteVisitDate: fullVisitDateTime,
      siteVisitAddress: address,
      siteVisitStatus: status,
      siteVisitRemarks: completionRemarks,
      siteVisitFeedback: customerFeedback,
      clientFeedback: customerFeedback,
      visitFeedback: completionRemarks,
      visitAttendeeId: assignedExecutive,
      visitAttendeeName: executiveName,
      siteVisitNextAction: nextAction,
      assignedDesignerId: assignedExecutive,
      stage: status === 'completed' && lead.stage === 'site_visit_scheduled' ? 'site_visit_done' : lead.stage,
    });

    const activityRemark = `[Site Visit ${status.toUpperCase()}] Date: ${visitDate} at ${visitTime}. Location: ${address}. Assigned: ${executiveName}. ${
      completionRemarks ? `Remarks: ${completionRemarks}. ` : ''
    }${customerFeedback ? `Client Feedback: "${customerFeedback}". ` : ''}Next Action: ${nextAction}`;

    addActivity(lead.id, {
      type: 'site_visit',
      userId: currentUser.id,
      userName: currentUser.name,
      outcome: `Site Visit ${status.charAt(0).toUpperCase() + status.slice(1)}`,
      remark: activityRemark,
      interestLevel: status === 'completed' ? 'high' : undefined,
    });

    toast.success(`Site visit ${status} successfully logged for ${lead.name}`);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      {/* Backdrop */}
      <div className="fixed inset-0 bg-black/50 backdrop-blur-xs animate-in fade-in" onClick={onClose} />

      {/* Modal Dialog */}
      <div className="relative w-full max-w-lg bg-surface border border-border rounded-card shadow-elevated overflow-hidden animate-in zoom-in-95 duration-150">
        <div className="flex items-center justify-between px-5 py-4 border-b border-border/80 bg-surface-subtle/50">
          <div>
            <h3 className="font-serif font-semibold text-base text-ink flex items-center gap-2">
              <MapPin className="w-4 h-4 text-bronze" />
              Site Visit Management
            </h3>
            <p className="text-xs text-muted-text mt-0.5">
              Client: <strong>{lead.name}</strong> • {lead.propertyType} in {lead.locality}
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-input text-muted-text hover:text-ink transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="p-5 space-y-4 max-h-[75vh] overflow-y-auto text-xs">
            {/* Visit Status Selection */}
            <div className="flex flex-col gap-1.5">
              <label className="text-[11px] font-medium uppercase tracking-wider text-muted-text">
                Site Visit Status
              </label>
              <div className="grid grid-cols-4 gap-2">
                {[
                  { id: 'scheduled', label: 'Scheduled', color: 'border-status-slate text-status-slate' },
                  { id: 'completed', label: 'Completed', color: 'border-status-sage text-status-sage' },
                  { id: 'rescheduled', label: 'Rescheduled', color: 'border-gold text-gold' },
                  { id: 'cancelled', label: 'Cancelled', color: 'border-status-clay text-status-clay' },
                ].map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setStatus(s.id as any)}
                    className={`py-2 px-1 text-center font-semibold rounded-input border transition-all ${
                      status === s.id
                        ? `${s.color} bg-surface-subtle shadow-xs font-bold ring-1 ring-bronze/40`
                        : 'border-border text-muted-text hover:border-border/80'
                    }`}
                  >
                    {s.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Date & Time */}
            <div className="grid grid-cols-2 gap-3">
              <Input
                label="Visit Date *"
                type="date"
                value={visitDate}
                onChange={(e) => setVisitDate(e.target.value)}
                required
              />
              <Input
                label="Visit Time *"
                type="time"
                value={visitTime}
                onChange={(e) => setVisitTime(e.target.value)}
                required
              />
            </div>

            {/* Site Address */}
            <Input
              label="Site Location / Property Address *"
              placeholder="e.g. Flat 904, Tower B, Godrej Greens, Wakad, Pune"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              required
            />

            {/* Assigned Executive / Designer */}
            <div className="flex flex-col gap-1.5">
              <label className="text-[11px] font-medium uppercase tracking-wider text-muted-text flex items-center gap-1.5">
                <User className="w-3.5 h-3.5 text-bronze" />
                Who is Going for Visit? (Executive / Designer / Site Team) *
              </label>
              <select
                value={assignedExecutive}
                onChange={(e) => setAssignedExecutive(e.target.value)}
                className="h-10 rounded-input border border-border bg-surface px-3 text-xs text-ink font-medium"
              >
                {users.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name} ({u.role.replace('_', ' ')})
                  </option>
                ))}
              </select>
            </div>

            {/* Completion Remarks */}
            <div className="flex flex-col gap-1.5">
              <label className="text-[11px] font-medium uppercase tracking-wider text-muted-text">
                Site Observations & Laser Measurement Remarks
              </label>
              <textarea
                rows={3}
                value={completionRemarks}
                onChange={(e) => setCompletionRemarks(e.target.value)}
                placeholder="e.g. Laser measurements taken. Beam offsets noted in living room. Civil plumbing points verified for parallel modular kitchen..."
                className="rounded-input border border-border bg-surface p-2.5 text-xs text-ink leading-relaxed"
              />
            </div>

            {/* Customer Feedback */}
            <div className="flex flex-col gap-1.5">
              <label className="text-[11px] font-medium uppercase tracking-wider text-muted-text flex items-center gap-1.5">
                <Star className="w-3.5 h-3.5 text-gold" />
                Client Feedback After Visit *
              </label>
              <input
                type="text"
                value={customerFeedback}
                onChange={(e) => setCustomerFeedback(e.target.value)}
                placeholder="e.g. Client loved layout concept; requested quote revision with Hafele fittings..."
                className="h-10 rounded-input border border-border bg-surface px-3 text-xs text-ink"
              />
            </div>

            {/* Next Action */}
            <div className="flex flex-col gap-1.5">
              <label className="text-[11px] font-medium uppercase tracking-wider text-muted-text">
                Next Action Required
              </label>
              <input
                type="text"
                value={nextAction}
                onChange={(e) => setNextAction(e.target.value)}
                placeholder="e.g. Prepare BOQ quotation & 3D layout by Friday"
                className="h-10 rounded-input border border-border bg-surface px-3 text-xs text-ink"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 px-5 py-3 border-t border-border bg-surface-subtle/30">
            <Button type="button" variant="outline" size="sm" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" size="sm">
              Save Site Visit
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}

