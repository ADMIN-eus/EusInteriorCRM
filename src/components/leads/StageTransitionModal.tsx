import React, { useState } from 'react';
import { Lead, StageId, LostReason } from '@/types';
import { STAGES, getStageConfig } from '@/lib/pipeline';
import { useLeadStore } from '@/store/useLeadStore';
import { useAuthStore } from '@/store/useAuthStore';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { X, Calendar, DollarSign, AlertTriangle, ShieldCheck } from 'lucide-react';
import { toast } from 'sonner';
import { formatISO, addDays } from 'date-fns';
import { convertLeadToProject } from '@/lib/projectConversion';
import { useProjectStore } from '@/store/useProjectStore';

const LOST_REASONS: LostReason[] = [
  'Budget mismatch',
  'Competitor chosen',
  'Timeline delayed / on hold',
  'Not responding / invalid lead',
  'Location out of scope',
  'Other',
];

interface StageTransitionModalProps {
  lead: Lead | null;
  targetStageId: StageId | null;
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: () => void;
}

export function StageTransitionModal({
  lead,
  targetStageId,
  isOpen,
  onClose,
  onSuccess,
}: StageTransitionModalProps) {
  const { changeLeadStage } = useLeadStore();
  const { currentUser, users } = useAuthStore();

  // Site Visit fields
  const [siteVisitDate, setSiteVisitDate] = useState(
    formatISO(addDays(new Date(), 2), { representation: 'date' })
  );
  const [siteVisitTime, setSiteVisitTime] = useState('11:00');
  const [siteVisitAddress, setSiteVisitAddress] = useState(lead?.locality || '');
  const [assignedDesignerId, setAssignedDesignerId] = useState(lead?.assignedTo || currentUser.id);

  // Quotation Sent fields
  const [quoteAmount, setQuoteAmount] = useState(lead?.budget || 4500000);
  const [quoteVersion, setQuoteVersion] = useState(1);
  const [validDays, setValidDays] = useState(15);

  // Booking fields
  const [tokenAmount, setTokenAmount] = useState(500000);
  const [paymentMode, setPaymentMode] = useState('NEFT / Bank Transfer');
  const [expectedStartDate, setExpectedStartDate] = useState(
    formatISO(addDays(new Date(), 14), { representation: 'date' })
  );

  // Lost fields
  const [lostReason, setLostReason] = useState<LostReason>('Budget mismatch');
  const [competitorName, setCompetitorName] = useState('');
  const [lostNotes, setLostNotes] = useState('');

  if (!isOpen || !lead || !targetStageId) return null;

  const targetConfig = getStageConfig(targetStageId);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    let stageData: Record<string, any> = {};

    if (targetStageId === 'site_visit_scheduled') {
      stageData = {
        siteVisitDate: `${siteVisitDate}T${siteVisitTime}`,
        siteVisitAddress,
        assignedDesignerId,
      };
    } else if (targetStageId === 'quotation_sent') {
      stageData = {
        budget: Number(quoteAmount),
        expectedValue: Number(quoteAmount),
      };
    } else if (targetStageId === 'booking_token') {
      stageData = {
        tokenAmount: Number(tokenAmount),
        tokenPaymentMode: paymentMode,
        expectedStartDate,
        winProbability: 100,
      };
    } else if (targetStageId === 'lost' || targetStageId === 'not_interested') {
      stageData = {
        lostReason,
        competitorName,
        lostNotes,
        winProbability: 0,
      };
    } else if (targetStageId === 'future_followup' || targetStageId === 'on_hold') {
      stageData = {
        winProbability: 25,
      };
    }

    changeLeadStage(
      lead.id,
      targetStageId,
      { id: currentUser.id, name: currentUser.name },
      stageData
    );

    if (targetStageId === 'booking_token') {
      const existingProject = useProjectStore.getState().projects.find((p) => p.leadId === lead.id);
      if (!existingProject) {
        convertLeadToProject(lead, { id: currentUser.id, name: currentUser.name });
      }
    }

    toast.success(`Stage updated to ${targetConfig.name}`, {
      description: `Logged in ${lead.name}'s activity timeline.`,
    });

    onSuccess?.();
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/40 backdrop-blur-xs animate-in fade-in"
        onClick={onClose}
      />

      {/* Modal Dialog */}
      <div className="relative w-full max-w-md bg-surface border border-border rounded-card shadow-elevated overflow-hidden animate-in zoom-in-95 duration-150">
        <div className="flex items-center justify-between px-5 py-4 border-b border-border/80">
          <div>
            <h3 className="font-serif font-semibold text-base text-ink">
              Stage Advance: {targetConfig.name}
            </h3>
            <p className="text-xs text-muted-text mt-0.5">
              Client: <strong>{lead.name}</strong> ({lead.leadCode})
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-input text-muted-text hover:text-ink"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="p-5 space-y-4 max-h-[70vh] overflow-y-auto text-xs">
            {/* Condition 1: Site Visit Scheduled */}
            {targetStageId === 'site_visit_scheduled' && (
              <div className="space-y-3">
                <div className="flex items-center gap-2 p-2.5 rounded-input bg-status-slate/10 text-status-slate border border-status-slate/20">
                  <Calendar className="w-4 h-4 shrink-0" />
                  <span>Please specify site measurement schedule & visiting designer.</span>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <Input
                    label="Visit Date"
                    type="date"
                    value={siteVisitDate}
                    onChange={(e) => setSiteVisitDate(e.target.value)}
                    required
                  />
                  <Input
                    label="Visit Time"
                    type="time"
                    value={siteVisitTime}
                    onChange={(e) => setSiteVisitTime(e.target.value)}
                    required
                  />
                </div>

                <Input
                  label="Site Address / Flat No."
                  value={siteVisitAddress}
                  onChange={(e) => setSiteVisitAddress(e.target.value)}
                  placeholder="e.g. Flat 901, Ahuja Towers, Juhu"
                  required
                />

                <div className="flex flex-col gap-1.5">
                  <label className="text-[11px] font-medium uppercase tracking-wider text-muted-text">
                    Assigned Visiting Designer
                  </label>
                  <select
                    value={assignedDesignerId}
                    onChange={(e) => setAssignedDesignerId(e.target.value)}
                    className="h-10 rounded-input border border-border bg-surface px-3 text-xs text-ink"
                  >
                    {users.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.name} ({u.role})
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            )}

            {/* Condition 2: Quotation Sent */}
            {targetStageId === 'quotation_sent' && (
              <div className="space-y-3">
                <div className="flex items-center gap-2 p-2.5 rounded-input bg-status-ochre/10 text-status-ochre border border-status-ochre/20">
                  <DollarSign className="w-4 h-4 shrink-0" />
                  <span>Log the quotation estimate sent to client for review.</span>
                </div>

                <Input
                  label="Quotation Amount (INR) *"
                  type="number"
                  value={quoteAmount}
                  onChange={(e) => setQuoteAmount(Number(e.target.value))}
                  required
                />

                <div className="grid grid-cols-2 gap-3">
                  <Input
                    label="Version No."
                    type="number"
                    value={quoteVersion}
                    onChange={(e) => setQuoteVersion(Number(e.target.value))}
                  />
                  <Input
                    label="Validity (Days)"
                    type="number"
                    value={validDays}
                    onChange={(e) => setValidDays(Number(e.target.value))}
                  />
                </div>
              </div>
            )}

            {/* Condition 3: Booking / Token Received */}
            {targetStageId === 'booking_token' && (
              <div className="space-y-3">
                <div className="flex items-center gap-2 p-2.5 rounded-input bg-status-sage/15 text-status-sage border border-status-sage/30">
                  <ShieldCheck className="w-4 h-4 shrink-0" />
                  <span>Booking confirmed! Record token payment to initiate project handoff.</span>
                </div>

                <Input
                  label="Token Amount Received (INR) *"
                  type="number"
                  value={tokenAmount}
                  onChange={(e) => setTokenAmount(Number(e.target.value))}
                  required
                />

                <div className="flex flex-col gap-1.5">
                  <label className="text-[11px] font-medium uppercase tracking-wider text-muted-text">
                    Payment Mode
                  </label>
                  <select
                    value={paymentMode}
                    onChange={(e) => setPaymentMode(e.target.value)}
                    className="h-10 rounded-input border border-border bg-surface px-3 text-xs text-ink"
                  >
                    <option value="NEFT / Bank Transfer">NEFT / Bank Transfer</option>
                    <option value="UPI / QR Code">UPI / QR Code</option>
                    <option value="Cheque">Cheque</option>
                    <option value="Credit Card">Credit Card</option>
                  </select>
                </div>

                <Input
                  label="Expected Site Work Start Date"
                  type="date"
                  value={expectedStartDate}
                  onChange={(e) => setExpectedStartDate(e.target.value)}
                  required
                />
              </div>
            )}

            {/* Condition 4: Lost or Not Interested */}
            {(targetStageId === 'lost' || targetStageId === 'not_interested') && (
              <div className="space-y-3">
                <div className="flex items-center gap-2 p-2.5 rounded-input bg-status-clay/10 text-status-clay border border-status-clay/20">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>Mandatory exit feedback helps improve studio pricing and design positioning.</span>
                </div>

                <div className="flex flex-col gap-1.5">
                  <label className="text-[11px] font-medium uppercase tracking-wider text-muted-text">
                    Primary Lost Reason *
                  </label>
                  <select
                    value={lostReason}
                    onChange={(e) => setLostReason(e.target.value as LostReason)}
                    className="h-10 rounded-input border border-border bg-surface px-3 text-xs text-ink"
                    required
                  >
                    {LOST_REASONS.map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                  </select>
                </div>

                <Input
                  label="Competitor Chosen (if known)"
                  placeholder="e.g. Livspace, HomeLane, Local Architect"
                  value={competitorName}
                  onChange={(e) => setCompetitorName(e.target.value)}
                />

                <div className="flex flex-col gap-1.5">
                  <label className="text-[11px] font-medium uppercase tracking-wider text-muted-text">
                    Debrief Notes
                  </label>
                  <textarea
                    rows={3}
                    value={lostNotes}
                    onChange={(e) => setLostNotes(e.target.value)}
                    placeholder="Specific remarks from client conversation..."
                    className="rounded-input border border-border bg-surface p-2.5 text-xs text-ink"
                  />
                </div>
              </div>
            )}

            {/* Default for other stages */}
            {targetStageId !== 'site_visit_scheduled' &&
              targetStageId !== 'quotation_sent' &&
              targetStageId !== 'booking_token' &&
              targetStageId !== 'lost' && (
                <div className="py-2 text-muted-text">
                  <p>
                    Advance lead <strong>{lead.name}</strong> to stage{' '}
                    <strong className="text-ink">{targetConfig.name}</strong>?
                  </p>
                  <p className="mt-1 text-[11px]">
                    This update will be logged in the client timeline with your user stamp.
                  </p>
                </div>
              )}
          </div>

          <div className="flex items-center justify-end gap-2 px-5 py-3 border-t border-border/80 bg-surface-subtle/40">
            <Button type="button" variant="outline" size="sm" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" size="sm">
              Confirm & Save Stage
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
