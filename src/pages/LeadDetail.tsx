import React, { useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useLeadStore } from '@/store/useLeadStore';
import { useAuthStore } from '@/store/useAuthStore';
import { useFollowUpStore } from '@/store/useFollowUpStore';
import { useQuotationStore } from '@/store/useQuotationStore';
import { useProjectStore } from '@/store/useProjectStore';
import { usePermission } from '@/hooks/usePermission';
import { StageId, ActivityType } from '@/types';
import { STAGES, getStageConfig, getNextStage } from '@/lib/pipeline';
import { formatINR, daysSince, formatDateTime, extractIndianPhoneDigits, formatIndianPhoneInput, isValidIndianPhone } from '@/lib/utils';
import { getVisiblePhone } from '@/lib/phoneMasking';
import { useUiStore } from '@/store/useUiStore';
import { MonogramAvatar } from '@/components/leads/MonogramAvatar';
import { TemperatureBadge, StageBadge } from '@/components/leads/StageBadges';
import { PipelineRibbon } from '@/components/leads/PipelineRibbon';
import { StageTransitionModal } from '@/components/leads/StageTransitionModal';
import { WhatsAppModal } from '@/components/leads/WhatsAppModal';
import { FollowUpDetailModal } from '@/components/followups/FollowUpDetailModal';
import { InteriorScopeEditor } from '@/components/leads/InteriorScopeEditor';
import { BoqBuilderModal } from '@/components/quotations/BoqBuilderModal';
import { ClientRemarkModal } from '@/components/leads/ClientRemarkModal';
import { SiteVisitModal } from '@/components/leads/SiteVisitModal';
import { convertLeadToProject } from '@/lib/projectConversion';
import { calculateLeadScore } from '@/lib/leadScoring';
import { getLeadSlaInfo, getLeadRottingInfo } from '@/lib/leadSla';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Phone,
  MessageSquare,
  MessageSquarePlus,
  Mail,
  CalendarPlus,
  StickyNote,
  ChevronLeft,
  Calendar,
  Clock,
  Sparkles,
  CheckCircle2,
  AlertCircle,
  AlertTriangle,
  FileText,
  Upload,
  Plus,
  Building,
  CheckSquare,
  Edit2,
  Trash2,
  ArrowRight,
  Send,
  Eye,
  FileCheck,
  ThumbsUp,
  Tag,
  HelpCircle,
  Search,
  ExternalLink,
  MapPin,
} from 'lucide-react';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';
import { formatISO, addDays, differenceInCalendarDays, parseISO } from 'date-fns';

const BUDGET_PRESETS = [
  { label: '₹15L', value: 1500000 },
  { label: '₹25L', value: 2500000 },
  { label: '₹35L', value: 3500000 },
  { label: '₹50L', value: 5000000 },
  { label: '₹75L', value: 7500000 },
  { label: '₹1Cr', value: 10000000 },
  { label: '₹1.5Cr', value: 15000000 },
  { label: '₹2.5Cr+', value: 25000000 },
];

export function LeadDetail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const { leads, updateLead, deleteLead, getActivitiesForLead, addActivity } = useLeadStore();
  const { currentUser, users } = useAuthStore();
  const { followUps, addFollowUp, completeFollowUp } = useFollowUpStore();
  const { quotations } = useQuotationStore();
  const { projects } = useProjectStore();
  const { isAdmin, isOwner, canDeleteLead, canReassignLead, phoneVisibility, canViewOtherNumbers } = usePermission();
  const currency = useUiStore((s) => s.currency);

  const lead = leads.find((l) => l.id === id);

  // Active Tab
  const [activeTab, setActiveTab] = useState<
    'overview' | 'timeline' | 'followups' | 'scope' | 'quotations' | 'files' | 'project'
  >('overview');

  // Modals state
  const [whatsAppModalOpen, setWhatsAppModalOpen] = useState(false);
  const [stageModalTarget, setStageModalTarget] = useState<StageId | null>(null);
  const [activeFollowUpForModal, setActiveFollowUpForModal] = useState<any | null>(null);
  const [isBoqModalOpen, setIsBoqModalOpen] = useState(false);
  const [isRemarkModalOpen, setIsRemarkModalOpen] = useState(false);
  const [isSiteVisitModalOpen, setIsSiteVisitModalOpen] = useState(false);
  const [isEditPriceModalOpen, setIsEditPriceModalOpen] = useState(false);
  const [manualPriceInput, setManualPriceInput] = useState('');

  // Timeline Search & Filter state
  const [timelineSearch, setTimelineSearch] = useState('');
  const [timelineTypeFilter, setTimelineTypeFilter] = useState<string>('all');

  // Quick Note inline form
  const [quickNoteText, setQuickNoteText] = useState('');
  const [showNoteInput, setShowNoteInput] = useState(false);

  // Inline phone edit state (strictly +91 & 10 digits)
  const [isEditingPhone, setIsEditingPhone] = useState(false);
  const [phoneDigitsDraft, setPhoneDigitsDraft] = useState('');

  // Inline property configuration & carpet area (sq ft) editor
  const [isEditingConfig, setIsEditingConfig] = useState(false);
  const [configDraft, setConfigDraft] = useState('');
  const [sqftDraft, setSqftDraft] = useState('');

  // Quick Schedule Follow-up modal
  const [showFollowUpModal, setShowFollowUpModal] = useState(false);
  const [fuNote, setFuNote] = useState('');
  const [fuDate, setFuDate] = useState(formatISO(addDays(new Date(), 1), { representation: 'date' }));
  const [fuTime, setFuTime] = useState('11:00');
  const [fuType, setFuType] = useState<'call' | 'whatsapp' | 'meeting' | 'site_visit'>('call');

  // Mock files
  const [files, setFiles] = useState([
    {
      id: 'f-1',
      name: 'Architectural_Floor_Plan_v3.pdf',
      size: '4.2 MB',
      type: 'pdf',
      uploadedAt: '2 days ago',
    },
    {
      id: 'f-2',
      name: 'Living_Room_Moodboard_Japandi.jpg',
      size: '8.7 MB',
      type: 'image',
      url: 'https://images.unsplash.com/photo-1600210492486-724fe5c67fb0?w=600&auto=format&fit=crop&q=80',
      uploadedAt: '3 days ago',
    },
    {
      id: 'f-3',
      name: 'Laser_Site_Measurement_Report.pdf',
      size: '2.1 MB',
      type: 'pdf',
      uploadedAt: '5 days ago',
    },
  ]);

  if (!lead) {
    return (
      <div className="p-12 text-center text-muted-text">
        <h2 className="font-serif text-2xl text-ink">Lead Not Found</h2>
        <p className="text-xs mt-1">The lead you are looking for does not exist or was deleted.</p>
        <Button variant="outline" size="sm" onClick={() => navigate('/leads')} className="mt-4">
          Back to Pipeline
        </Button>
      </div>
    );
  }

  const activities = getActivitiesForLead(lead.id);
  const leadFollowUps = followUps.filter((f) => f.leadId === lead.id);
  const leadQuotations = quotations.filter((q) => q.leadId === lead.id);
  const leadProject = projects.find((p) => p.leadId === lead.id);
  const assignee = users.find((u) => u.id === lead.assignedTo);
  const visiblePhone = getVisiblePhone(lead, currentUser, {
    isAdmin,
    isOwner,
    phoneVisibility,
    canViewOtherNumbers,
  });
  const leadScore = calculateLeadScore(lead);
  const slaInfo = getLeadSlaInfo(lead);
  const rottingInfo = getLeadRottingInfo(lead);

  const daysInactive = daysSince(lead.lastActivityAt);
  const isStale = daysInactive >= 3 && lead.stage !== 'lost' && lead.stage !== 'post_handover';
  const nextStageId = getNextStage(lead.stage);

  const openEditPriceModal = () => {
    setManualPriceInput(String(lead.budget || 0));
    setIsEditPriceModalOpen(true);
  };

  const handleSavePrice = (e: React.FormEvent) => {
    e.preventDefault();
    if (!lead) return;
    const cleanNum = parseInt(manualPriceInput.replace(/\D/g, ''), 10) || 0;
    if (cleanNum <= 0) {
      toast.error('Please enter a valid amount greater than ₹0');
      return;
    }
    const previousBudget = lead.budget;
    updateLead(
      lead.id,
      {
        budget: cleanNum,
        expectedValue: cleanNum,
      },
      currentUser?.name || 'User'
    );
    addActivity(lead.id, {
      type: 'note',
      userId: currentUser.id,
      userName: currentUser.name,
      remark: `Mandate valuation updated from ${formatINR(previousBudget, false, currency)} to ${formatINR(cleanNum, false, currency)} (Manual price update)`,
    });
    toast.success(`Valuation updated to ${formatINR(cleanNum, false, currency)}`);
    setIsEditPriceModalOpen(false);
  };

  // Quick Actions Handlers
  const handleQuickAddNote = (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickNoteText.trim()) return;

    addActivity(lead.id, {
      type: 'note',
      userId: currentUser.id,
      userName: currentUser.name,
      remark: quickNoteText.trim(),
    });

    setQuickNoteText('');
    setShowNoteInput(false);
    toast.success('Note recorded on client timeline');
  };

  const handleCreateFollowUp = (e: React.FormEvent) => {
    e.preventDefault();
    if (!fuNote.trim()) return;

    addFollowUp({
      leadId: lead.id,
      leadName: lead.name,
      leadPhone: lead.phone,
      type: fuType,
      dueDate: fuDate,
      time: fuTime,
      note: fuNote.trim(),
      status: 'pending',
      assignedTo: lead.assignedTo,
    });

    addActivity(lead.id, {
      type: 'meeting',
      userId: currentUser.id,
      userName: currentUser.name,
      outcome: `Scheduled ${fuType} for ${fuDate} at ${fuTime}`,
      remark: fuNote.trim(),
    });

    setShowFollowUpModal(false);
    setFuNote('');
    toast.success('Follow-up scheduled');
  };

  const handleDelete = () => {
    if (!canDeleteLead) {
      toast.error('Sales executives are not permitted to delete leads.');
      return;
    }
    if (confirm(`Are you sure you want to delete lead ${lead.name}? This action cannot be undone.`)) {
      deleteLead(lead.id);
      toast('Lead deleted');
      navigate('/leads');
    }
  };

  return (
    <div className="p-4 sm:p-6 md:p-8 space-y-6 max-w-7xl mx-auto select-none">
      {/* 1. Top Navigation Bar */}
      <div className="flex items-center justify-between">
        <button
          onClick={() => navigate('/leads')}
          className="inline-flex items-center gap-1.5 text-xs text-muted-text hover:text-ink transition-colors font-medium"
        >
          <ChevronLeft className="w-4 h-4" />
          <span>Pipeline & Leads</span>
        </button>

        <div className="flex items-center gap-2">
          {canDeleteLead && (
            <Button
              variant="ghost"
              size="sm"
              onClick={handleDelete}
              className="text-xs text-status-clay hover:bg-status-clay/10"
              title="Delete Lead"
            >
              <Trash2 className="w-3.5 h-3.5 mr-1" />
              Delete
            </Button>
          )}

          {!leadProject && lead.stage !== 'lost' && (
            <button
              onClick={() => {
                if (confirm(`Convert ${lead.name} into an active execution project with 60-day turnkey countdown?`)) {
                  const proj = convertLeadToProject(lead, { id: currentUser.id, name: currentUser.name });
                  navigate(`/projects?projectId=${proj.id}`);
                }
              }}
              className="px-3 py-1.5 rounded-input bg-emerald-500/15 border border-emerald-500/40 text-emerald-400 hover:bg-emerald-500/25 text-xs font-bold transition-all flex items-center gap-1.5 shadow-xs"
              title="Convert Lead into an Active Execution Project with 60-Day Countdown"
            >
              <Building className="w-3.5 h-3.5" />
              <span>Convert to Project</span>
            </button>
          )}

          {leadProject && (
            <button
              onClick={() => navigate(`/projects?projectId=${leadProject.id}`)}
              className="px-3 py-1.5 rounded-input bg-bronze/15 border border-bronze/40 text-bronze hover:bg-bronze/25 text-xs font-bold transition-all flex items-center gap-1.5 shadow-xs"
              title="Open Project Execution Tab & 60-Day Work Tracker"
            >
              <Sparkles className="w-3.5 h-3.5 text-gold" />
              <span>Execution Tab (60-Day Tracker)</span>
            </button>
          )}

          {nextStageId && (
            <Button
              variant="bronze-glow"
              size="sm"
              onClick={() => setStageModalTarget(nextStageId)}
              className="text-xs"
            >
              <span>Advance to {getStageConfig(nextStageId).name}</span>
              <ArrowRight className="w-3.5 h-3.5 ml-1.5" />
            </Button>
          )}
        </div>
      </div>

      {/* 2. Hero Client Header Card */}
      <div className="card-luxe p-5 sm:p-7 space-y-5 relative overflow-hidden">
        {/* Ambient Glow */}
        <div className="ambient-glow-gold -top-24 -right-12 opacity-30" />
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 relative z-10">
          <div className="flex items-start gap-4">
            <MonogramAvatar name={lead.name} stageId={lead.stage} size="lg" />
            <div>
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="font-serif text-2xl sm:text-3xl font-bold text-ink tracking-tight">
                  {lead.name}
                </h1>
                <span className="font-mono text-xs px-2.5 py-0.5 rounded-full bg-gold/10 text-gold border border-gold/30 font-bold">
                  {lead.leadCode}
                </span>
                <TemperatureBadge temperature={lead.temperature} />
                <span
                  className="font-mono text-[10px] px-2 py-0.5 rounded-full border font-bold"
                  style={{
                    backgroundColor: `${leadScore.badgeColor}15`,
                    color: leadScore.badgeColor,
                    borderColor: `${leadScore.badgeColor}40`,
                  }}
                  title={`Algorithmic Lead Score: ${leadScore.totalScore}/100`}
                >
                  ★ {leadScore.tier} ({leadScore.totalScore} pts)
                </span>
                {slaInfo.status !== 'contacted' && (
                  <span className={cn('font-mono text-[10px] px-2.5 py-0.5 rounded-full border', slaInfo.badgeClass)}>
                    {slaInfo.label}
                  </span>
                )}
                {rottingInfo.isRotting && (
                  <span className={cn('font-mono text-[10px] px-2.5 py-0.5 rounded-full border', rottingInfo.badgeClass)}>
                    {rottingInfo.label}
                  </span>
                )}
              </div>
              <p className="text-xs sm:text-sm text-muted-text mt-1">
                {lead.propertyType} • {lead.carpetArea} sq ft • {lead.locality}, {lead.city}
              </p>

              {/* Inline Property Config & Sq Ft Editor */}
              {isEditingConfig ? (
                <div className="flex flex-wrap items-center gap-2 mt-2">
                  <select
                    value={['1 BHK', '2 BHK', '3 BHK', '4 BHK', 'Banglow', 'Penthouse', 'Villa', 'Office', 'Retail'].includes(configDraft) ? configDraft : '__custom__'}
                    onChange={(e) => {
                      if (e.target.value === '__custom__') return;
                      setConfigDraft(e.target.value);
                    }}
                    className="h-8 px-2 rounded-input border border-border bg-surface text-xs text-ink"
                  >
                    {['1 BHK', '2 BHK', '3 BHK', '4 BHK', 'Banglow', 'Penthouse', 'Villa', 'Office', 'Retail'].map((opt) => (
                      <option key={opt} value={opt}>{opt}</option>
                    ))}
                    <option value="__custom__">Custom ({configDraft})</option>
                  </select>
                  <input
                    type="text"
                    value={configDraft}
                    onChange={(e) => setConfigDraft(e.target.value)}
                    placeholder="e.g. 2 BHK"
                    className="w-28 h-8 px-2 rounded-input border border-border bg-surface text-xs font-mono text-ink"
                  />
                  <div className="relative">
                    <input
                      type="text"
                      inputMode="numeric"
                      value={sqftDraft}
                      onChange={(e) => setSqftDraft(e.target.value.replace(/[^0-9]/g, ''))}
                      placeholder="750"
                      className="w-24 h-8 pl-2 pr-10 rounded-input border border-bronze bg-surface text-xs font-mono font-bold text-ink focus:outline-none"
                    />
                    <span className="absolute right-2 top-1/2 -translate-y-1/2 text-[10px] font-mono text-muted-text">
                      sq ft
                    </span>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    variant="primary"
                    className="h-8 px-2.5 text-[11px]"
                    onClick={() => {
                      const nextArea = parseInt(sqftDraft, 10);
                      if (!configDraft.trim() || isNaN(nextArea) || nextArea <= 0) {
                        toast.error('Please enter valid Configuration and Sq Ft area.');
                        return;
                      }
                      updateLead(lead.id, { propertyType: configDraft.trim(), carpetArea: nextArea }, currentUser.name);
                      setIsEditingConfig(false);
                      toast.success(`Updated to ${configDraft.trim()} • ${nextArea} sq ft`);
                    }}
                  >
                    Save
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="h-8 px-2.5 text-[11px]"
                    onClick={() => setIsEditingConfig(false)}
                  >
                    Cancel
                  </Button>
                </div>
              ) : null}

              {/* Phone Display & Inline Strictly-10-Digit Editor */}
              <div className="flex flex-wrap items-center gap-2 mt-2">
                {!isEditingPhone ? (
                  <>
                    <span
                      className={cn(
                        'inline-flex items-center gap-1.5 font-mono text-xs font-semibold px-2.5 py-1 rounded-input border',
                        visiblePhone.isMasked
                          ? 'bg-amber-500/10 text-amber-400 border-amber-500/30'
                          : 'bg-surface-subtle text-ink border-border/80'
                      )}
                      title={
                        visiblePhone.isMasked
                          ? 'Full phone hidden — assigned to another sales executive'
                          : 'Full contact number'
                      }
                    >
                      <Phone className="w-3 h-3 text-bronze" />
                      <span>{visiblePhone.displayPhone}</span>
                      {visiblePhone.isMasked && (
                        <span className="text-[9px] uppercase tracking-wider font-bold">(Masked)</span>
                      )}
                    </span>
                    {!visiblePhone.isMasked && (
                      <button
                        type="button"
                        onClick={() => {
                          setPhoneDigitsDraft(extractIndianPhoneDigits(lead.phone));
                          setIsEditingPhone(true);
                        }}
                        className="inline-flex items-center gap-1 text-[11px] font-medium text-muted-text hover:text-gold transition-colors px-2 py-1 rounded hover:bg-surface-subtle"
                        title="Edit lead phone number (+91 & 10 digits only)"
                      >
                        <Edit2 className="w-3 h-3" />
                        <span>Edit Number</span>
                      </button>
                    )}
                    {!isEditingConfig && (
                      <button
                        type="button"
                        onClick={() => {
                          setConfigDraft(lead.propertyType);
                          setSqftDraft(String(lead.carpetArea || 750));
                          setIsEditingConfig(true);
                        }}
                        className="inline-flex items-center gap-1 text-[11px] font-medium text-muted-text hover:text-gold transition-colors px-2 py-1 rounded hover:bg-surface-subtle"
                        title="Edit Property Configuration & Sq Ft"
                      >
                        <Building className="w-3 h-3" />
                        <span>Edit Config / Sq Ft</span>
                      </button>
                    )}
                  </>
                ) : (
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="flex items-center h-8 rounded-input border border-bronze bg-surface overflow-hidden">
                      <span className="px-2 h-full flex items-center bg-surface-subtle border-r border-border text-[11px] font-mono font-bold text-ink select-none">
                        +91
                      </span>
                      <input
                        type="tel"
                        inputMode="numeric"
                        maxLength={10}
                        value={phoneDigitsDraft}
                        onChange={(e) => setPhoneDigitsDraft(extractIndianPhoneDigits(e.target.value))}
                        placeholder="9876543210"
                        className="w-28 h-full px-2 bg-transparent text-xs font-mono text-ink focus:outline-none"
                        autoFocus
                      />
                    </div>
                    <span
                      className={cn(
                        'text-[10px] font-mono font-bold',
                        phoneDigitsDraft.length === 10 ? 'text-emerald-400' : 'text-status-ochre'
                      )}
                    >
                      {phoneDigitsDraft.length}/10
                    </span>
                    <Button
                      type="button"
                      size="sm"
                      variant="primary"
                      className="h-8 px-2.5 text-[11px]"
                      onClick={() => {
                        const formatted = formatIndianPhoneInput(phoneDigitsDraft);
                        if (!isValidIndianPhone(formatted)) {
                          toast.error('Phone number must be +91 followed by strictly 10 digits.');
                          return;
                        }
                        updateLead(lead.id, { phone: formatted }, currentUser.name);
                        setIsEditingPhone(false);
                        toast.success(`Updated phone number to ${formatted}`);
                      }}
                    >
                      Save
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      className="h-8 px-2.5 text-[11px]"
                      onClick={() => setIsEditingPhone(false)}
                    >
                      Cancel
                    </Button>
                  </div>
                )}
              </div>
            </div>
          </div>

          <div className="flex flex-col md:items-end justify-center">
            <div className="flex items-center gap-1.5">
              <span className="text-[10px] uppercase font-mono tracking-wider text-muted-text">
                Mandate Valuation
              </span>
              <button
                type="button"
                onClick={openEditPriceModal}
                className="inline-flex items-center gap-1 text-[11px] font-medium text-gold hover:text-gold-light transition-colors px-1.5 py-0.5 rounded hover:bg-gold/10"
                title="Edit price / budget manually"
              >
                <Edit2 className="w-3 h-3" />
                <span>Edit</span>
              </button>
            </div>
            <button
              type="button"
              onClick={openEditPriceModal}
              className="text-left md:text-right group focus:outline-none"
              title="Click to edit manual amount"
            >
              <span className="font-serif text-2xl sm:text-3xl font-bold text-gold-gradient tabular-nums group-hover:underline">
                {formatINR(lead.budget, true, currency)}
              </span>
            </button>
            <span className="text-xs text-status-sage font-mono mt-0.5">
              Win Probability: <strong>{lead.winProbability}%</strong>
            </span>
          </div>
        </div>

        {/* Pipeline Ribbon Hero Component */}
        <div className="pt-2 border-t border-border/80">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-ink flex items-center gap-2">
              <span>Pipeline Stage:</span>
              <StageBadge stageId={lead.stage} size="md" />
            </span>

            {/* Quick Stage Selector Dropdown */}
            <select
              value={lead.stage}
              onChange={(e) => setStageModalTarget(e.target.value as StageId)}
              className="h-8 rounded-input border border-border bg-surface px-2 text-xs font-medium text-ink focus:border-bronze"
            >
              {STAGES.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.order}. {s.name}
                </option>
              ))}
            </select>
          </div>
          <PipelineRibbon currentStageId={lead.stage} size="detailed" />
        </div>

        {/* Smart Suggestion Alert Strip */}
        {isStale && (
          <div className="p-3 rounded-input bg-status-clay/10 border border-status-clay/20 flex items-center justify-between text-xs text-status-clay">
            <div className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>
                <strong>Action Needed:</strong> No activity logged for {daysInactive} days. Touch base with {lead.name} today.
              </span>
            </div>
            <button
              onClick={() => setWhatsAppModalOpen(true)}
              className="text-xs font-bold underline shrink-0 hover:opacity-80"
            >
              Send WhatsApp &rarr;
            </button>
          </div>
        )}

        {/* Latest Client Remark Hero Banner */}
        <div className="pt-3 border-t border-border/80">
          <div className="p-3.5 sm:p-4 rounded-xl border border-gold/30 bg-surface-subtle/70 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <MessageSquarePlus className="w-4 h-4 text-gold" />
                <span className="font-mono text-[10px] uppercase tracking-wider text-gold font-bold">
                  Latest Client Remark & Touchpoint
                </span>
                {activities[0]?.interestLevel && (
                  <span
                    className={`text-[10px] font-mono px-2 py-0.5 rounded-full font-bold border ${
                      activities[0].interestLevel === 'ready_to_close'
                        ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30'
                        : activities[0].interestLevel === 'high'
                        ? 'bg-gold/15 text-gold border-gold/30'
                        : activities[0].interestLevel === 'medium'
                        ? 'bg-sky-500/15 text-sky-400 border-sky-500/30'
                        : 'bg-status-clay/15 text-status-clay border-status-clay/30'
                    }`}
                  >
                    ● {activities[0].interestLevel.replace('_', ' ').toUpperCase()}
                  </span>
                )}
                {activities[0] && (
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-surface border border-border text-ink">
                    {activities[0].type.replace('_', ' ')}
                  </span>
                )}
              </div>

              {activities[0] ? (
                <div className="text-[10px] text-muted-text font-mono flex items-center gap-2">
                  <span>
                    Logged by: <strong className="text-ink">{activities[0].userName}</strong>
                  </span>
                  <span>•</span>
                  <span>{formatDateTime(activities[0].timestamp)}</span>
                </div>
              ) : (
                <span className="text-[10px] text-status-clay font-mono font-bold">
                  ⚠️ No remarks logged yet
                </span>
              )}
            </div>

            {activities[0] ? (
              <div className="space-y-1.5 text-xs">
                <p className="text-ink font-sans leading-relaxed text-[12px] bg-surface p-2.5 rounded-lg border border-border/60">
                  {activities[0].remark}
                </p>

                {activities[0].customerResponse && (
                  <p className="text-[11px] text-muted-text italic pl-2 border-l-2 border-gold/50">
                    <strong className="text-gold font-semibold not-italic">Customer Response:</strong> "
                    {activities[0].customerResponse}"
                  </p>
                )}

                <div className="flex flex-wrap items-center gap-2 text-[10px] pt-1">
                  {activities[0].mainObjection && activities[0].mainObjection !== 'none' && (
                    <span className="px-2 py-0.5 rounded-full bg-status-clay/10 text-status-clay border border-status-clay/30 font-medium">
                      Objection: {activities[0].mainObjection.replace('_', ' ')}
                    </span>
                  )}
                  {activities[0].nextAction && (
                    <span className="px-2 py-0.5 rounded-full bg-gold/10 text-gold border border-gold/30 font-medium">
                      Next Action: {activities[0].nextAction}
                    </span>
                  )}
                  {activities[0].nextFollowUpDate && (
                    <span className="px-2 py-0.5 rounded-full bg-surface border border-border text-ink font-mono">
                      Next Follow-up: {activities[0].nextFollowUpDate}{' '}
                      {activities[0].nextFollowUpTime ? `@ ${activities[0].nextFollowUpTime}` : ''}
                    </span>
                  )}
                </div>
              </div>
            ) : (
              <p className="text-xs text-muted-text leading-relaxed">
                No custom interaction remarks recorded for this customer yet. Click{' '}
                <strong>"Log Client Remark"</strong> below to record the conversation, objections, and next follow-up.
              </p>
            )}
          </div>
        </div>

        {/* Sticky Quick Action Strip */}
        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-border/60">
          <button
            onClick={() => setIsRemarkModalOpen(true)}
            className="btn-gold-luxe inline-flex items-center gap-1.5 px-3.5 py-2 rounded-input text-xs font-bold transition-all shadow-gold-sm"
          >
            <MessageSquarePlus className="w-3.5 h-3.5 stroke-[2.5]" />
            <span>Log Client Remark</span>
          </button>

          {!visiblePhone.isMasked ? (
            <a
              href={`tel:${lead.phone}`}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-input border border-border bg-surface hover:bg-surface-subtle text-xs font-medium text-ink transition-colors shadow-xs"
            >
              <Phone className="w-3.5 h-3.5 text-bronze" />
              <span>Call</span>
            </a>
          ) : (
            <span
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-input border border-amber-500/30 bg-amber-500/10 text-xs font-medium text-amber-400 cursor-not-allowed"
              title="Phone number is masked because this lead belongs to another sales member"
            >
              <Phone className="w-3.5 h-3.5" />
              <span>Number Locked</span>
            </span>
          )}

          {!visiblePhone.isMasked && (
            <button
              onClick={() => setWhatsAppModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-input border border-[#25D366]/30 bg-[#25D366]/10 text-[#25D366] hover:bg-[#25D366]/20 text-xs font-semibold transition-colors shadow-xs"
            >
              <MessageSquare className="w-3.5 h-3.5" />
              <span>WhatsApp</span>
            </button>
          )}

          <a
            href={`mailto:${lead.email}`}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-input border border-border bg-surface hover:bg-surface-subtle text-xs font-medium text-ink transition-colors shadow-xs"
          >
            <Mail className="w-3.5 h-3.5 text-bronze" />
            <span>Email</span>
          </a>

          <button
            onClick={() => setShowFollowUpModal(true)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-input border border-border bg-surface hover:bg-surface-subtle text-xs font-medium text-ink transition-colors shadow-xs"
          >
            <CalendarPlus className="w-3.5 h-3.5 text-bronze" />
            <span>Schedule Follow-up</span>
          </button>

          <button
            onClick={() => setIsSiteVisitModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-input border border-status-slate/30 bg-status-slate/10 text-status-slate hover:bg-status-slate/20 text-xs font-semibold transition-colors shadow-xs"
          >
            <Building className="w-3.5 h-3.5" />
            <span>Site Visit</span>
          </button>

          <button
            onClick={() => setShowNoteInput(!showNoteInput)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-input border border-border bg-surface hover:bg-surface-subtle text-xs font-medium text-ink transition-colors shadow-xs"
          >
            <StickyNote className="w-3.5 h-3.5 text-bronze" />
            <span>Add Note</span>
          </button>
        </div>

        {/* Inline Note Form */}
        {showNoteInput && (
          <form onSubmit={handleQuickAddNote} className="pt-2 animate-in fade-in space-y-2">
            <textarea
              rows={3}
              value={quickNoteText}
              onChange={(e) => setQuickNoteText(e.target.value)}
              placeholder="Type client remarks, call notes, or requirements..."
              autoFocus
              className="w-full rounded-input border border-border bg-surface p-3 text-xs text-ink focus:outline-none focus:border-bronze"
            />
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" size="sm" onClick={() => setShowNoteInput(false)}>
                Cancel
              </Button>
              <Button type="submit" variant="primary" size="sm">
                Save to Timeline
              </Button>
            </div>
          </form>
        )}
      </div>

      {/* 3. Tabbed Content Container */}
      <div className="space-y-4">
        {/* Tab Headers */}
        <div className="flex items-center gap-2 border-b border-border/80 overflow-x-auto pb-1 text-xs font-medium">
          {[
            { id: 'overview', label: 'Overview' },
            { id: 'timeline', label: `Timeline (${activities.length})` },
            { id: 'followups', label: `Follow-ups (${leadFollowUps.length})` },
            { id: 'scope', label: 'Architectural Scope' },
            { id: 'quotations', label: `Quotations (${leadQuotations.length})` },
            { id: 'files', label: `Design Files (${files.length})` },
            ...(leadProject ? [{ id: 'project', label: 'Project Execution' }] : []),
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as any)}
              className={cn(
                'px-4 py-2 border-b-2 font-medium transition-colors whitespace-nowrap',
                activeTab === tab.id
                  ? 'border-bronze text-ink font-semibold'
                  : 'border-transparent text-muted-text hover:text-ink'
              )}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Tab 1: Overview */}
        {activeTab === 'overview' && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 space-y-6">
              {/* Project Requirements Card */}
              <div className="card-studio p-5 space-y-4">
                <h3 className="font-serif font-semibold text-base text-ink">Project Requirements & Scope</h3>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 text-xs">
                  <div>
                    <span className="text-muted-text text-[10px] uppercase font-semibold block">Scope</span>
                    <span className="font-medium text-ink mt-0.5 block">{lead.projectType}</span>
                  </div>
                  <div>
                    <span className="text-muted-text text-[10px] uppercase font-semibold block">Carpet Area</span>
                    <span className="font-medium text-ink mt-0.5 block">{lead.carpetArea} sq ft</span>
                  </div>
                  <div>
                    <span className="text-muted-text text-[10px] uppercase font-semibold block">Property</span>
                    <span className="font-medium text-ink mt-0.5 block">{lead.propertyType}</span>
                  </div>
                  <div>
                    <span className="text-muted-text text-[10px] uppercase font-semibold block">Locality / City</span>
                    <span className="font-medium text-ink mt-0.5 block">{lead.locality}, {lead.city}</span>
                  </div>
                  <div>
                    <span className="text-muted-text text-[10px] uppercase font-semibold block">Possession</span>
                    <span className="font-medium text-ink mt-0.5 block">
                      {lead.expectedPossessionDate ? lead.expectedPossessionDate.split('T')[0] : 'Ready Possession'}
                    </span>
                  </div>
                  <div>
                    <span className="text-muted-text text-[10px] uppercase font-semibold block">Created Date</span>
                    <span className="font-medium text-ink mt-0.5 block">
                      {lead.createdAt.split('T')[0]}
                    </span>
                  </div>
                </div>

                <div className="pt-3 border-t border-border/80">
                  <span className="text-muted-text text-[10px] uppercase font-semibold block mb-1">
                    Design & Style Preferences
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {lead.stylePreference.map((sp) => (
                      <span
                        key={sp}
                        className="px-2.5 py-1 rounded-chip bg-surface-subtle border border-border text-xs text-ink"
                      >
                        {sp}
                      </span>
                    ))}
                  </div>
                </div>

                {lead.requirementsNotes && (
                  <div className="pt-3 border-t border-border/80">
                    <span className="text-muted-text text-[10px] uppercase font-semibold block mb-1">
                      Client Wishlist Notes
                    </span>
                    <p className="text-xs text-ink leading-relaxed p-3 rounded-input bg-surface-subtle/50 border border-border/80">
                      {lead.requirementsNotes}
                    </p>
                  </div>
                )}
              </div>

              {/* Customer Qualification & Marketing Attribution Card */}
              <div className="card-studio p-5 space-y-4">
                <h3 className="font-serif font-semibold text-base text-ink flex items-center justify-between">
                  <span>Customer Qualification & Marketing Attribution</span>
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-surface border border-gold/30 text-gold uppercase font-bold">
                    Lead Type: {lead.source}
                  </span>
                </h3>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 text-xs">
                  <div>
                    <span className="text-muted-text text-[10px] uppercase font-semibold block">WhatsApp Number</span>
                    {!visiblePhone.isMasked ? (
                      <a
                        href={`https://wa.me/${(lead.whatsappNumber || lead.phone).replace(/[^0-9]/g, '')}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="font-mono text-emerald-400 hover:underline flex items-center gap-1 mt-0.5"
                      >
                        <span>{lead.whatsappNumber || lead.phone}</span>
                        <ExternalLink className="w-3 h-3 inline" />
                      </a>
                    ) : (
                      <span className="font-mono text-amber-400 flex items-center gap-1 mt-0.5">
                        {visiblePhone.displayPhone} (Locked)
                      </span>
                    )}
                  </div>
                  <div>
                    <span className="text-muted-text text-[10px] uppercase font-semibold block">Decision Maker</span>
                    <span className="font-medium text-ink mt-0.5 block">{lead.decisionMaker || 'Self & Family'}</span>
                  </div>
                  <div>
                    <span className="text-muted-text text-[10px] uppercase font-semibold block">Preferred Callback</span>
                    <span className="font-medium text-ink mt-0.5 block">{lead.preferredCallbackTime || 'Office hours / Evening'}</span>
                  </div>
                  <div>
                    <span className="text-muted-text text-[10px] uppercase font-semibold block">Meta Campaign</span>
                    <span className="font-medium text-ink mt-0.5 block truncate" title={lead.campaignName || 'Pune Luxury Interiors Meta Ads'}>
                      {lead.campaignName || 'Pune Luxury Interiors'}
                    </span>
                  </div>
                  <div>
                    <span className="text-muted-text text-[10px] uppercase font-semibold block">Ad Set Name</span>
                    <span className="font-medium text-ink mt-0.5 block truncate" title={lead.adSetName || '2BHK/3BHK Wakad & PCMC'}>
                      {lead.adSetName || '2BHK/3BHK Wakad & PCMC'}
                    </span>
                  </div>
                  <div>
                    <span className="text-muted-text text-[10px] uppercase font-semibold block">Creative / Ad Name</span>
                    <span className="font-medium text-ink mt-0.5 block truncate" title={lead.adName || 'Modular Kitchen & False Ceiling Reel'}>
                      {lead.adName || 'Reel Ad v2'}
                    </span>
                  </div>
                </div>

                <div className="pt-3 border-t border-border/80">
                  <span className="text-muted-text text-[10px] uppercase font-semibold block mb-2">
                    Required Interior Services
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {(lead.requiredServices && lead.requiredServices.length > 0
                      ? lead.requiredServices
                      : ['Modular Kitchen', 'Wardrobes', 'False Ceiling', 'Electrical & Lighting', 'Painting']
                    ).map((srv) => (
                      <span
                        key={srv}
                        className="px-2.5 py-1 rounded-chip bg-surface border border-gold/30 text-xs text-ink font-medium"
                      >
                        ✓ {srv}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            <div className="space-y-6">
              {/* Lead Ownership Card */}
              <div className="card-studio p-5 space-y-4">
                <h3 className="font-serif font-semibold text-base text-ink">Lead Ownership</h3>
                <div className="flex items-center gap-3 p-3 rounded-card border border-border bg-surface-subtle/40">
                  <img
                    src={assignee?.avatar}
                    alt={assignee?.name}
                    className="w-10 h-10 rounded-full object-cover border border-border"
                  />
                  <div>
                    <p className="text-xs font-semibold text-ink">{assignee?.name}</p>
                    <p className="text-[10px] text-muted-text">{assignee?.title}</p>
                    <p className="text-[10px] text-bronze font-mono mt-0.5">{assignee?.phone}</p>
                  </div>
                </div>
              </div>

              {/* Site Visit Card */}
              <div className="card-studio p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="font-serif font-semibold text-base text-ink flex items-center gap-2">
                    <Building className="w-4 h-4 text-bronze" />
                    Site Visit Tracking
                  </h3>
                  <button
                    onClick={() => setIsSiteVisitModalOpen(true)}
                    className="text-xs text-gold hover:underline font-semibold"
                  >
                    Manage &rarr;
                  </button>
                </div>

                {lead.siteVisitDate ? (
                  <div className="p-3.5 rounded-card border border-status-slate/30 bg-status-slate/10 text-xs space-y-2">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-1.5 font-semibold text-status-slate">
                        <Calendar className="w-4 h-4" />
                        <span>Visit: {lead.siteVisitStatus ? lead.siteVisitStatus.toUpperCase() : 'SCHEDULED'}</span>
                      </div>
                      <span className="font-mono text-ink font-semibold">
                        {formatDateTime(lead.siteVisitDate)}
                      </span>
                    </div>
                    <p className="text-[11px] text-muted-text flex items-start gap-1">
                      <MapPin className="w-3.5 h-3.5 shrink-0 mt-0.5 text-bronze" />
                      <span>{lead.siteVisitAddress || lead.address || lead.locality}</span>
                    </p>
                    {lead.siteVisitRemarks && (
                      <p className="text-[11px] text-ink bg-surface p-2 rounded border border-border">
                        <strong>Laser Remarks:</strong> {lead.siteVisitRemarks}
                      </p>
                    )}
                    {lead.siteVisitFeedback && (
                      <p className="text-[11px] text-muted-text italic">
                        <strong>Client Feedback:</strong> "{lead.siteVisitFeedback}"
                      </p>
                    )}
                    {lead.siteVisitNextAction && (
                      <span className="inline-block text-[10px] font-mono px-2 py-0.5 rounded bg-surface border border-gold/30 text-gold">
                        Next: {lead.siteVisitNextAction}
                      </span>
                    )}
                  </div>
                ) : (
                  <div className="p-3.5 rounded-card border border-dashed border-border text-center text-xs space-y-2">
                    <p className="text-muted-text">No site measurement visit scheduled yet.</p>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setIsSiteVisitModalOpen(true)}
                      className="text-xs w-full"
                    >
                      <CalendarPlus className="w-3.5 h-3.5 mr-1 text-bronze" />
                      Schedule Site Visit
                    </Button>
                  </div>
                )}
              </div>

              {/* Booking Token Card */}
              {lead.tokenAmount && (
                <div className="card-studio p-5 space-y-3">
                  <div className="flex items-center gap-1.5 font-semibold text-status-sage text-xs">
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Booking Token Confirmed</span>
                  </div>
                  <p className="text-ink font-serif text-2xl font-bold tabular-nums">
                    {formatINR(lead.tokenAmount, false, currency)}
                  </p>
                  <p className="text-[11px] text-muted-text font-mono">
                    Mode: {lead.tokenPaymentMode || 'NEFT'}
                  </p>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Tab 2: Activity Timeline */}
        {activeTab === 'timeline' && (
          <div className="card-studio p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/80 pb-3">
              <div>
                <h3 className="font-serif font-semibold text-base text-ink">Client Journey & Interaction Timeline</h3>
                <p className="text-xs text-muted-text mt-0.5">
                  Complete chronological audit of calls, WhatsApp chats, meetings, site visits and customer remarks.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <Button variant="outline" size="sm" onClick={() => setShowNoteInput(true)} className="text-xs">
                  <StickyNote className="w-3.5 h-3.5 mr-1" />
                  Quick Note
                </Button>
                <button
                  onClick={() => setIsRemarkModalOpen(true)}
                  className="btn-gold-luxe inline-flex items-center gap-1.5 px-3 py-1.5 rounded-input text-xs font-bold transition-all shadow-gold-sm"
                >
                  <MessageSquarePlus className="w-3.5 h-3.5 stroke-[2.5]" />
                  <span>Log Client Remark</span>
                </button>
              </div>
            </div>

            {/* Filter and Search Bar */}
            <div className="flex flex-col sm:flex-row gap-2 items-center justify-between pt-1">
              <div className="relative w-full sm:w-64">
                <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-muted-text" />
                <input
                  type="text"
                  placeholder="Search remarks or objections..."
                  value={timelineSearch}
                  onChange={(e) => setTimelineSearch(e.target.value)}
                  className="w-full pl-8 pr-3 py-1.5 rounded-input border border-border bg-surface text-xs text-ink focus:outline-none focus:border-gold"
                />
              </div>

              <div className="flex flex-wrap items-center gap-1 w-full sm:w-auto">
                {[
                  { id: 'all', label: 'All' },
                  { id: 'remarks', label: 'Remarks' },
                  { id: 'calls', label: 'Calls' },
                  { id: 'whatsapp', label: 'WhatsApp' },
                  { id: 'site_visits', label: 'Site Visits' },
                  { id: 'meetings', label: 'Meetings' },
                  { id: 'quotations', label: 'Quotations' },
                ].map((f) => (
                  <button
                    key={f.id}
                    onClick={() => setTimelineTypeFilter(f.id)}
                    className={`px-2.5 py-1 text-[11px] rounded-full border transition-all ${
                      timelineTypeFilter === f.id
                        ? 'border-gold bg-gold/15 text-gold font-bold shadow-xs'
                        : 'border-border text-muted-text hover:text-ink'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Activities List */}
            {activities.length === 0 ? (
              <div className="py-12 text-center text-xs text-muted-text space-y-2">
                <MessageSquare className="w-8 h-8 text-muted-text/40 mx-auto" />
                <p>No activity records logged yet for this lead.</p>
                <button
                  onClick={() => setIsRemarkModalOpen(true)}
                  className="text-gold font-semibold underline"
                >
                  Log First Client Remark &rarr;
                </button>
              </div>
            ) : (
              <div className="relative pl-6 space-y-5 before:absolute before:left-2.5 before:top-2 before:bottom-2 before:w-0.5 before:bg-border/80">
                {activities
                  .filter((act) => {
                    const matchesSearch =
                      !timelineSearch ||
                      act.remark?.toLowerCase().includes(timelineSearch.toLowerCase()) ||
                      act.outcome?.toLowerCase().includes(timelineSearch.toLowerCase()) ||
                      act.userName?.toLowerCase().includes(timelineSearch.toLowerCase()) ||
                      act.customerResponse?.toLowerCase().includes(timelineSearch.toLowerCase());

                    if (!matchesSearch) return false;
                    if (timelineTypeFilter === 'all') return true;
                    if (timelineTypeFilter === 'remarks') return !!act.interestLevel || !!act.customerResponse;
                    if (timelineTypeFilter === 'calls') return act.type === 'call' || act.type === 'incoming_call' || act.type === 'outgoing_call';
                    if (timelineTypeFilter === 'whatsapp') return act.type === 'whatsapp';
                    if (timelineTypeFilter === 'site_visits') return act.type === 'site_visit';
                    if (timelineTypeFilter === 'meetings') return act.type === 'meeting' || act.type === 'office_meeting' || act.type === 'video_consultation';
                    if (timelineTypeFilter === 'quotations') return act.type === 'quotation' || act.type === 'quotation_discussion';
                    return true;
                  })
                  .map((act) => {
                    const isCall = act.type === 'call' || act.type === 'incoming_call' || act.type === 'outgoing_call';
                    const isWhatsApp = act.type === 'whatsapp';
                    const isSiteVisit = act.type === 'site_visit';
                    const isQuote = act.type === 'quotation' || act.type === 'quotation_discussion';
                    const isMeeting = act.type === 'meeting' || act.type === 'office_meeting' || act.type === 'video_consultation';

                    return (
                      <div key={act.id} className="relative text-xs group">
                        <div
                          className={`absolute -left-6 top-1.5 w-5 h-5 rounded-full bg-surface border-2 flex items-center justify-center shadow-xs ${
                            isWhatsApp
                              ? 'border-[#25D366]'
                              : isSiteVisit
                              ? 'border-status-slate'
                              : isQuote
                              ? 'border-gold'
                              : 'border-bronze'
                          }`}
                        >
                          <div
                            className={`w-1.5 h-1.5 rounded-full ${
                              isWhatsApp
                                ? 'bg-[#25D366]'
                                : isSiteVisit
                                ? 'bg-status-slate'
                                : isQuote
                                ? 'bg-gold'
                                : 'bg-bronze'
                            }`}
                          />
                        </div>

                        <div className="p-4 rounded-card border border-border bg-surface hover:border-gold/40 transition-all space-y-2 shadow-subtle">
                          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/50 pb-2">
                            <div className="flex items-center gap-2">
                              {isWhatsApp ? (
                                <MessageSquare className="w-3.5 h-3.5 text-[#25D366]" />
                              ) : isCall ? (
                                <Phone className="w-3.5 h-3.5 text-bronze" />
                              ) : isSiteVisit ? (
                                <Building className="w-3.5 h-3.5 text-status-slate" />
                              ) : isQuote ? (
                                <FileText className="w-3.5 h-3.5 text-gold" />
                              ) : (
                                <Sparkles className="w-3.5 h-3.5 text-bronze" />
                              )}
                              <span className="font-semibold text-ink uppercase tracking-wide font-mono text-[11px]">
                                {act.outcome || act.type.replace(/_/g, ' ')}
                              </span>
                              {act.interestLevel && (
                                <span
                                  className={`text-[9px] font-mono px-2 py-0.5 rounded-full font-bold border ${
                                    act.interestLevel === 'ready_to_close'
                                      ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30'
                                      : act.interestLevel === 'high'
                                      ? 'bg-gold/15 text-gold border-gold/30'
                                      : act.interestLevel === 'medium'
                                      ? 'bg-sky-500/15 text-sky-400 border-sky-500/30'
                                      : 'bg-status-clay/15 text-status-clay border-status-clay/30'
                                  }`}
                                >
                                  {act.interestLevel.replace(/_/g, ' ').toUpperCase()}
                                </span>
                              )}
                            </div>

                            <div className="text-[10px] text-muted-text font-mono flex items-center gap-2">
                              <span>
                                Executive: <strong className="text-ink">{act.userName}</strong>
                              </span>
                              <span>•</span>
                              <span>{formatDateTime(act.timestamp)}</span>
                            </div>
                          </div>

                          <p className="text-xs text-ink/90 leading-relaxed font-sans">{act.remark}</p>

                          {act.customerResponse && (
                            <div className="p-2.5 rounded bg-surface-subtle border-l-2 border-gold/60 text-[11px] text-muted-text italic">
                              <strong className="text-gold font-serif not-italic">Customer Response:</strong> "
                              {act.customerResponse}"
                            </div>
                          )}

                          <div className="flex flex-wrap items-center gap-2 pt-1 text-[10px]">
                            {act.mainObjection && act.mainObjection !== 'none' && (
                              <span className="px-2 py-0.5 rounded-full bg-status-clay/10 text-status-clay border border-status-clay/30 font-medium">
                                Objection: {act.mainObjection.replace(/_/g, ' ')}
                              </span>
                            )}
                            {act.nextAction && (
                              <span className="px-2 py-0.5 rounded-full bg-gold/10 text-gold border border-gold/30 font-medium">
                                Next Action: {act.nextAction}
                              </span>
                            )}
                            {act.nextFollowUpDate && (
                              <span className="px-2 py-0.5 rounded-full bg-surface border border-border text-ink font-mono font-semibold">
                                Follow-up: {act.nextFollowUpDate}{' '}
                                {act.nextFollowUpTime ? `@ ${act.nextFollowUpTime}` : ''}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
              </div>
            )}
          </div>
        )}


        {/* Tab 3: Follow-ups */}
        {activeTab === 'followups' && (
          <div className="card-studio p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-serif font-semibold text-base text-ink">Scheduled Follow-ups</h3>
              <Button variant="outline" size="sm" onClick={() => setShowFollowUpModal(true)} className="text-xs">
                <Plus className="w-3.5 h-3.5 mr-1" />
                Schedule
              </Button>
            </div>

            <div className="space-y-2.5">
              {leadFollowUps.length === 0 ? (
                <p className="text-xs text-muted-text py-8 text-center">
                  No follow-ups currently scheduled for this lead.
                </p>
              ) : (
                leadFollowUps.map((fu) => (
                  <div
                    key={fu.id}
                    className={cn(
                      'p-4 rounded-card border transition-all text-xs flex flex-col md:flex-row md:items-center justify-between gap-3',
                      fu.status === 'done'
                        ? 'border-border/60 bg-surface-subtle/40'
                        : 'border-gold/40 bg-surface shadow-subtle'
                    )}
                  >
                    <div className="space-y-1.5 flex-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-serif font-bold text-ink">
                          {fu.dueDate} at {fu.time}
                        </span>
                        <span className="text-[10px] uppercase font-mono px-2 py-0.5 rounded bg-surface border border-border text-gold font-semibold">
                          {fu.type}
                        </span>
                        {fu.status === 'done' ? (
                          <span className="text-[10px] text-status-sage font-bold flex items-center gap-1 px-2 py-0.5 rounded bg-status-sage/10 border border-status-sage/20">
                            <CheckCircle2 className="w-3 h-3" /> Completed
                          </span>
                        ) : (
                          <span className="text-[10px] text-gold font-semibold px-2 py-0.5 rounded bg-gold/10 border border-gold/30">
                            Pending
                          </span>
                        )}
                        {fu.stageAtCompletion && (
                          <span className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-surface border border-gold/30 text-gold">
                            Stage: {fu.stageAtCompletion.replace(/_/g, ' ')}
                          </span>
                        )}
                      </div>

                      <p className="text-xs text-ink/90 font-sans leading-relaxed">{fu.note}</p>

                      {/* Outcome Details & Auditor Log */}
                      {fu.status === 'done' && (
                        <div className="p-2.5 rounded bg-surface border border-gold/20 text-[11px] text-ink space-y-1">
                          {fu.outcomeSummary && (
                            <div className="flex items-start gap-1.5">
                              <Sparkles className="w-3 h-3 text-gold shrink-0 mt-0.5" />
                              <span>
                                <strong className="text-gold font-serif">Outcome Recorded:</strong>{' '}
                                {fu.outcomeSummary}
                              </span>
                            </div>
                          )}
                          <div className="flex flex-wrap items-center gap-3 text-[10px] text-muted-text font-mono pt-1">
                            {fu.completedByName && (
                              <span>
                                Performed By: <strong className="text-ink">{fu.completedByName}</strong>
                              </span>
                            )}
                            {fu.completedAt && (
                              <span>
                                Timestamp: <strong className="text-ink">{formatDateTime(fu.completedAt)}</strong>
                              </span>
                            )}
                          </div>
                        </div>
                      )}
                    </div>

                    {fu.status === 'pending' && (
                      <div className="flex items-center gap-2 shrink-0 pt-2 md:pt-0 border-t md:border-t-0 border-border/60">
                        <button
                          type="button"
                          onClick={() => setActiveFollowUpForModal(fu)}
                          className="btn-gold-luxe px-3 py-1.5 rounded-input text-xs font-bold shadow-gold-sm flex items-center gap-1.5"
                        >
                          <Sparkles className="w-3.5 h-3.5" />
                          <span>Log Outcome &amp; Complete</span>
                        </button>
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* Tab 3.5: Architectural Room Scope Intake */}
        {activeTab === 'scope' && (
          <InteriorScopeEditor
            leadName={lead.name}
            onSave={(items, total) => {
              updateLead(lead.id, { budget: total }, currentUser.name);
            }}
          />
        )}

        {/* Tab 4: Quotations */}
        {activeTab === 'quotations' && (
          <div className="card-studio p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-serif font-semibold text-base text-ink">BOQ Estimates & Proposals</h3>
              <Button
                variant="bronze-glow"
                size="sm"
                onClick={() => setIsBoqModalOpen(true)}
                className="text-xs"
              >
                <Plus className="w-3.5 h-3.5 mr-1" />
                Launch BOQ Builder
              </Button>
            </div>

            <div className="space-y-3">
              {leadQuotations.length === 0 ? (
                <p className="text-xs text-muted-text py-8 text-center">
                  No quotations created yet. Click above to open the BOQ Builder.
                </p>
              ) : (
                leadQuotations.map((q) => (
                  <div
                    key={q.id}
                    className="p-4 rounded-card border border-border bg-surface flex flex-col md:flex-row md:items-center justify-between gap-3 text-xs"
                  >
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-serif font-bold text-sm text-ink">{q.title}</span>
                        <span className="text-[10px] px-2 py-0.5 rounded-chip bg-bronze/10 text-bronze font-mono uppercase font-semibold">
                          v{q.version}
                        </span>
                        {q.includeSignature !== false && (
                          <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 font-mono">
                            Signed ({q.authorizedSignatoryName || 'Satyam Raj'})
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-muted-text mt-0.5">
                        {q.lineItems.length} room-wise line items • Valid until {q.validUntil.split('T')[0]}
                      </p>
                    </div>

                    <div className="flex items-center gap-4">
                      <div className="text-right">
                        <span className="font-serif text-base font-bold text-gold-gradient tabular-nums">
                          {formatINR(q.total, false, currency)}
                        </span>
                        <span className="text-[10px] text-muted-text block">incl. 18% GST</span>
                      </div>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => navigate(`/quotations?quoteId=${q.id}`)}
                        className="text-xs"
                      >
                        <Eye className="w-3.5 h-3.5 mr-1" />
                        View BOQ
                      </Button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}


        {/* Tab 5: Files & Moodboards */}
        {activeTab === 'files' && (
          <div className="card-studio p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-serif font-semibold text-base text-ink">Design Documents & Moodboards</h3>
              <Button
                variant="outline"
                size="sm"
                onClick={() => toast.success('Mock file upload completed')}
                className="text-xs"
              >
                <Upload className="w-3.5 h-3.5 mr-1" />
                Upload Asset
              </Button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              {files.map((file) => (
                <div
                  key={file.id}
                  className="rounded-card border border-border bg-surface overflow-hidden group shadow-xs hover:border-bronze transition-colors text-xs"
                >
                  {file.url ? (
                    <div className="h-32 bg-surface-subtle overflow-hidden">
                      <img
                        src={file.url}
                        alt={file.name}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      />
                    </div>
                  ) : (
                    <div className="h-32 bg-surface-subtle/50 flex flex-col items-center justify-center text-muted-text">
                      <FileText className="w-8 h-8 text-bronze/60 mb-1" />
                      <span className="text-[10px] font-mono uppercase">PDF Document</span>
                    </div>
                  )}

                  <div className="p-3">
                    <p className="font-semibold text-ink truncate">{file.name}</p>
                    <div className="flex items-center justify-between text-[10px] text-muted-text mt-1">
                      <span>{file.size}</span>
                      <span>{file.uploadedAt}</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}


        {/* Tab 6: Project Execution (Post Booking) */}
        {activeTab === 'project' && leadProject && (() => {
          const daysPassed = leadProject.conversionDate
            ? Math.max(0, differenceInCalendarDays(new Date(), parseISO(leadProject.conversionDate)))
            : 0;
          const daysRemaining = Math.max(0, (leadProject.handoverCountdownDays ?? 60) - daysPassed);

          return (
            <div className="card-studio p-5 space-y-5">
              {/* 60-Day Turnkey Countdown Banner */}
              <div className="relative overflow-hidden rounded-xl border border-bronze/40 bg-gradient-to-r from-bronze/15 via-gold/10 to-transparent p-5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="flex h-2.5 w-2.5 rounded-full bg-emerald-400 animate-ping" />
                      <span className="text-[11px] font-bold uppercase tracking-wider text-bronze">
                        Active 60-Day Turnkey Execution
                      </span>
                    </div>
                    <h3 className="font-serif text-lg font-bold text-ink mt-1">
                      {leadProject.clientName} - {leadProject.propertyType} Execution ({leadProject.leadCode})
                    </h3>
                    <p className="text-xs text-muted-text mt-0.5">
                      Site Engineer: <strong>{leadProject.siteEngineer}</strong> • Target Handover:{' '}
                      <strong className="text-ink">{leadProject.targetHandoverDate?.split('T')[0]}</strong>
                    </p>
                  </div>

                  <div className="flex items-center gap-4">
                    <div className="text-center px-4 py-2 rounded-lg bg-surface border border-bronze/30 shadow-xs">
                      <div className="text-2xl font-bold font-mono text-bronze">
                        {daysRemaining}
                        <span className="text-xs font-normal text-muted-text ml-1">Days Left</span>
                      </div>
                      <div className="text-[10px] text-muted-text">
                        Day {Math.min(60, daysPassed + 1)} of 60 (-1 daily)
                      </div>
                    </div>
                    <Button
                      variant="primary"
                      size="sm"
                      onClick={() => navigate(`/projects?projectId=${leadProject.id}`)}
                      className="text-xs shrink-0"
                    >
                      <Sparkles className="w-3.5 h-3.5 mr-1.5 text-gold" />
                      Open Full Execution Tracker
                      <ArrowRight className="w-3.5 h-3.5 ml-1.5" />
                    </Button>
                  </div>
                </div>

                {/* Progress bar */}
                <div className="mt-4">
                  <div className="flex justify-between text-[11px] text-muted-text mb-1">
                    <span>Overall Handover Progress: {leadProject.progressPercent}%</span>
                    <span>{60 - daysRemaining} / 60 Days Elapsed</span>
                  </div>
                  <div className="w-full bg-surface-subtle h-2 rounded-full overflow-hidden border border-border/50">
                    <div
                      className="bg-gradient-to-r from-bronze to-gold h-full rounded-full transition-all duration-500"
                      style={{ width: `${Math.min(100, Math.max(5, ((60 - daysRemaining) / 60) * 100))}%` }}
                    />
                  </div>
                </div>
              </div>

              {/* Ongoing Daily Work Logs Preview */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="font-serif font-semibold text-sm text-ink flex items-center gap-2">
                    <Clock className="w-4 h-4 text-bronze" />
                    Ongoing Daily Work Logs & Site Diary
                  </h4>
                  <button
                    onClick={() => navigate(`/projects?projectId=${leadProject.id}`)}
                    className="text-xs text-bronze hover:underline font-medium"
                  >
                    + Add New Daily Work Log in Execution Tab
                  </button>
                </div>

                {(!leadProject.dailyWorkLogs || leadProject.dailyWorkLogs.length === 0) ? (
                  <p className="text-xs text-muted-text italic p-3 rounded-lg border border-dashed border-border text-center">
                    No daily work logs recorded yet. Visit the Execution Tab to record site progress.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {leadProject.dailyWorkLogs.slice(0, 3).map((log) => (
                      <div
                        key={log.id}
                        className="p-3 rounded-lg border border-border bg-surface text-xs space-y-1"
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-semibold text-ink">{log.date} at {log.time}</span>
                          <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-bronze/10 text-bronze font-bold">
                            {log.progressPercent}% progress
                          </span>
                        </div>
                        <p className="text-muted-text">{log.workDescription}</p>
                        <div className="text-[10px] text-muted-text">
                          Site Engineer: {log.engineerName}
                          {log.workerCount ? ` • Workers: ${log.workerCount}` : ''}
                          {log.materialsArrived ? ` • Materials: ${log.materialsArrived}` : ''}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Milestones list */}
              <div className="space-y-2">
                <h4 className="font-serif font-semibold text-sm text-ink">Architectural Execution Milestones</h4>
                <div className="space-y-2">
                  {leadProject.milestones.map((m) => (
                    <div
                      key={m.id}
                      className="p-3 rounded-card border border-border bg-surface flex items-center justify-between text-xs"
                    >
                      <div className="flex items-center gap-2.5">
                        <div
                          className={cn(
                            'w-3 h-3 rounded-full',
                            m.status === 'completed'
                              ? 'bg-status-sage'
                              : m.status === 'in_progress'
                              ? 'bg-bronze animate-pulse'
                              : 'bg-border'
                          )}
                        />
                        <div>
                          <p className="font-medium text-ink">{m.title}</p>
                          <p className="text-[10px] text-muted-text">Target: {m.targetDate.split('T')[0]}</p>
                        </div>
                      </div>
                      <span className="text-[10px] uppercase font-mono px-2 py-0.5 rounded bg-surface-subtle text-muted-text">
                        {m.status.replace('_', ' ')}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          );
        })()}

      </div>

      {/* WhatsApp Modal */}
      <WhatsAppModal
        lead={lead}
        isOpen={whatsAppModalOpen}
        onClose={() => setWhatsAppModalOpen(false)}
      />

      {/* Stage Transition Modal */}
      <StageTransitionModal
        lead={lead}
        targetStageId={stageModalTarget}
        isOpen={!!stageModalTarget}
        onClose={() => setStageModalTarget(null)}
      />

      {/* Follow-up Schedule Modal */}
      {showFollowUpModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="fixed inset-0 bg-black/40 backdrop-blur-xs" onClick={() => setShowFollowUpModal(false)} />
          <div className="relative w-full max-w-md bg-surface border border-border rounded-card p-5 shadow-elevated animate-in zoom-in-95 text-xs">
            <h3 className="font-serif font-semibold text-base text-ink mb-3">Schedule Follow-up</h3>
            <form onSubmit={handleCreateFollowUp} className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <Input label="Date" type="date" value={fuDate} onChange={(e) => setFuDate(e.target.value)} required />
                <Input label="Time" type="time" value={fuTime} onChange={(e) => setFuTime(e.target.value)} required />
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-[11px] font-medium uppercase tracking-wider text-muted-text">Touchpoint Type</label>
                <select
                  value={fuType}
                  onChange={(e) => setFuType(e.target.value as any)}
                  className="h-10 rounded-input border border-border bg-surface px-3 text-xs text-ink"
                >
                  <option value="call">Phone Call</option>
                  <option value="whatsapp">WhatsApp Follow-up</option>
                  <option value="meeting">Studio Meeting</option>
                  <option value="site_visit">Site Visit</option>
                </select>
              </div>

              <Input label="Agenda / Notes *" placeholder="e.g. Follow-up on quotation v2" value={fuNote} onChange={(e) => setFuNote(e.target.value)} required />

              <div className="flex justify-end gap-2 pt-2">
                <Button type="button" variant="outline" size="sm" onClick={() => setShowFollowUpModal(false)}>Cancel</Button>
                <Button type="submit" variant="primary" size="sm">Save Follow-up</Button>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* Touchpoint Log & Complete Modal */}
      <FollowUpDetailModal
        followUp={activeFollowUpForModal}
        isOpen={!!activeFollowUpForModal}
        onClose={() => setActiveFollowUpForModal(null)}
        onOpenWhatsApp={() => setWhatsAppModalOpen(true)}
      />

      {/* BOQ Builder Modal */}
      <BoqBuilderModal
        lead={lead}
        isOpen={isBoqModalOpen}
        onClose={() => setIsBoqModalOpen(false)}
      />

      {/* 10-Point Client Remarks Modal */}
      <ClientRemarkModal
        lead={lead}
        isOpen={isRemarkModalOpen}
        onClose={() => setIsRemarkModalOpen(false)}
      />

      {/* Site Visit Management Modal */}
      <SiteVisitModal
        lead={lead}
        isOpen={isSiteVisitModalOpen}
        onClose={() => setIsSiteVisitModalOpen(false)}
      />

      {/* Manual Price / Budget Editor Modal */}
      {isEditPriceModalOpen && (
        <div className="fixed inset-0 z-50 bg-ink/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-surface rounded-card border border-border max-w-md w-full p-6 shadow-xl space-y-4 animate-in fade-in zoom-in-95">
            <div className="flex items-center justify-between pb-2 border-b border-border">
              <div>
                <h3 className="font-serif font-bold text-lg text-ink">Update Mandate Price / Budget</h3>
                <p className="text-xs text-muted-text">Enter any manual valuation or choose a quick preset</p>
              </div>
              <button
                type="button"
                onClick={() => setIsEditPriceModalOpen(false)}
                className="text-muted-text hover:text-ink text-sm p-1 rounded"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSavePrice} className="space-y-4">
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-[11px] font-semibold uppercase tracking-wider text-muted-text">
                    Manual Amount (₹)
                  </label>
                  <span className="text-xs font-mono font-bold text-gold">
                    ₹{((parseInt(manualPriceInput.replace(/\D/g, ''), 10) || 0) / 100000).toFixed(2)} Lakhs
                  </span>
                </div>

                <div className="relative">
                  <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-bold text-gold">₹</span>
                  <input
                    type="text"
                    inputMode="numeric"
                    autoFocus
                    value={manualPriceInput}
                    onChange={(e) => {
                      const numericOnly = e.target.value.replace(/\D/g, '');
                      setManualPriceInput(numericOnly);
                    }}
                    placeholder="Enter manual amount (e.g. 2850000)"
                    className="w-full h-11 pl-8 pr-20 rounded-input border border-border bg-surface-subtle text-sm font-mono font-bold text-ink focus:border-gold focus:outline-none"
                  />
                  <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-xs font-mono text-muted-text">
                    INR
                  </span>
                </div>
              </div>

              {/* Quick Presets */}
              <div className="space-y-1.5">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-text">
                  Quick Presets
                </span>
                <div className="grid grid-cols-4 gap-1.5">
                  {BUDGET_PRESETS.map((p) => {
                    const currentNum = parseInt(manualPriceInput.replace(/\D/g, ''), 10) || 0;
                    const isSelected = currentNum === p.value;
                    return (
                      <button
                        type="button"
                        key={p.value}
                        onClick={() => setManualPriceInput(String(p.value))}
                        className={cn(
                          'py-1.5 px-2 rounded-chip text-xs font-medium border text-center transition-all',
                          isSelected
                            ? 'bg-ink text-gold border-gold font-bold shadow-xs'
                            : 'bg-surface border-border text-muted-text hover:text-ink hover:border-gold/50'
                        )}
                      >
                        {p.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-border">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setIsEditPriceModalOpen(false)}
                >
                  Cancel
                </Button>
                <Button type="submit" variant="primary" size="sm">
                  Save Price
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
