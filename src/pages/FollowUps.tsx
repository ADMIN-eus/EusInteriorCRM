import React, { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useFollowUpStore } from '@/store/useFollowUpStore';
import { useLeadStore } from '@/store/useLeadStore';
import { useAuthStore } from '@/store/useAuthStore';
import { useUiStore } from '@/store/useUiStore';
import { usePermission } from '@/hooks/usePermission';
import { FollowUp, FollowUpType, Lead, PuneZone } from '@/types';
import { Button } from '@/components/ui/button';
import { FollowUpDetailModal } from '@/components/followups/FollowUpDetailModal';
import { WhatsAppModal } from '@/components/leads/WhatsAppModal';
import { MonogramAvatar } from '@/components/leads/MonogramAvatar';
import { StageBadge, TemperatureBadge } from '@/components/leads/StageBadges';
import { formatCurrency } from '@/lib/utils';
import { getVisiblePhone } from '@/lib/phoneMasking';
import {
  CalendarCheck,
  CheckCircle2,
  Clock,
  Calendar,
  AlertTriangle,
  RotateCw,
  Phone,
  MessageSquare,
  Users,
  Compass,
  Plus,
  ChevronRight,
  MapPin,
  Sparkles,
  Building,
  ShieldAlert,
  Flame,
  Filter,
  Check,
  X,
  Send,
  SlidersHorizontal,
  ChevronDown,
  FileSpreadsheet,
} from 'lucide-react';
import {
  format,
  isToday,
  isPast,
  isFuture,
  parseISO,
  addDays,
  formatISO,
  startOfWeek,
  eachDayOfInterval,
} from 'date-fns';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';

export function FollowUps() {
  const { followUps, completeFollowUp, rescheduleFollowUp, addFollowUp } = useFollowUpStore();
  const { leads } = useLeadStore();
  const { currentUser } = useAuthStore();
  const { currency, setGoogleSheetModalOpen } = useUiStore();
  const { isAdmin, isOwner, canViewAllLeads, phoneVisibility, canViewOtherNumbers } = usePermission();
  const navigate = useNavigate();

  // State
  const [activeTab, setActiveTab] = useState<'today' | 'overdue' | 'upcoming' | 'done'>('today');
  const [selectedZone, setSelectedZone] = useState<string>('all');
  const [selectedDate, setSelectedDate] = useState<Date>(new Date());

  // Modals state
  const [activeDetailFu, setActiveDetailFu] = useState<FollowUp | null>(null);
  const [isDetailModalOpen, setIsDetailModalOpen] = useState(false);

  const [whatsAppLead, setWhatsAppLead] = useState<Lead | null>(null);
  const [isWhatsAppModalOpen, setIsWhatsAppModalOpen] = useState(false);

  const [snoozeModalFu, setSnoozeModalFu] = useState<FollowUp | null>(null);
  const [isNewTouchpointModalOpen, setIsNewTouchpointModalOpen] = useState(false);

  // New touchpoint form state
  const [newLeadId, setNewLeadId] = useState<string>('');
  const [newType, setNewType] = useState<FollowUpType>('call');
  const [newDueDate, setNewDueDate] = useState<string>(formatISO(new Date(), { representation: 'date' }));
  const [newTime, setNewTime] = useState<string>('11:00');
  const [newNote, setNewNote] = useState<string>('');
  const [newPriority, setNewPriority] = useState<'urgent' | 'high' | 'normal'>('high');

  // Week calendar strip calculation
  const startOfCurrentWeek = startOfWeek(new Date(), { weekStartsOn: 1 });
  const weekDays = eachDayOfInterval({
    start: startOfCurrentWeek,
    end: addDays(startOfCurrentWeek, 6),
  });

  // Pune Zones
  const PUNE_ZONES = [
    { id: 'all', label: 'All Pune Micro-Markets' },
    { id: 'West Pune (Baner/Hinjewadi)', label: 'West Pune (Baner / Hinjewadi / Balewadi)' },
    { id: 'East Pune (KP/Kharadi)', label: 'East Pune (KP / Kharadi / Kalyani Nagar)' },
    { id: 'Central Pune (Kothrud/Prabhat Rd)', label: 'Central Pune (Kothrud / Prabhat Rd)' },
    { id: 'PCMC / Pimple Saudagar', label: 'PCMC / Pimple Saudagar' },
    { id: 'Expressway (Lodha Belmondo)', label: 'Expressway (Lodha Belmondo)' },
  ];

  // Map each follow-up with its lead details - O(1) indexed
  const enrichedFollowUps = useMemo(() => {
    const leadMap = new Map(leads.map((l) => [l.id, l]));
    return followUps.map((fu) => {
      const lead = leadMap.get(fu.leadId);
      return {
        ...fu,
        lead,
        zone: fu.puneZone || lead?.puneZone || (lead?.locality ? `${lead.locality}, Pune` : 'Pune'),
        society: fu.societyName || lead?.builderSocietyName || lead?.locality || 'Pune Residence',
        budget: lead?.budget || 0,
      };
    });
  }, [followUps, leads]);

  // Filter based on visibility permissions, zone, and date
  const filteredFollowUps = useMemo(() => {
    return enrichedFollowUps.filter((f) => {
      if (!canViewAllLeads && f.assignedTo !== currentUser.id) {
        return false;
      }
      if (selectedZone !== 'all') {
        const matchesZone =
          f.zone?.toLowerCase().includes(selectedZone.toLowerCase()) ||
          f.society?.toLowerCase().includes(selectedZone.toLowerCase()) ||
          f.lead?.locality?.toLowerCase().includes(selectedZone.toLowerCase());
        if (!matchesZone) return false;
      }
      return true;
    });
  }, [enrichedFollowUps, canViewAllLeads, currentUser.id, selectedZone]);

  const overdueList = useMemo(() => {
    return filteredFollowUps.filter((f) => {
      if (f.status === 'done') return false;
      const date = parseISO(`${f.dueDate}T${f.time || '23:59'}`);
      return isPast(date) && !isToday(parseISO(`${f.dueDate}T00:00:00`));
    });
  }, [filteredFollowUps]);

  const todayList = useMemo(() => {
    return filteredFollowUps.filter((f) => {
      if (f.status === 'done') return false;
      return isToday(parseISO(`${f.dueDate}T00:00:00`));
    });
  }, [filteredFollowUps]);

  const upcomingList = useMemo(() => {
    return filteredFollowUps.filter((f) => {
      if (f.status === 'done') return false;
      const date = parseISO(`${f.dueDate}T00:00:00`);
      return isFuture(date) && !isToday(date);
    });
  }, [filteredFollowUps]);

  const doneList = useMemo(() => {
    return filteredFollowUps.filter((f) => f.status === 'done');
  }, [filteredFollowUps]);

  const currentList =
    activeTab === 'today'
      ? todayList
      : activeTab === 'overdue'
        ? overdueList
        : activeTab === 'upcoming'
          ? upcomingList
          : doneList;

  // Snooze preset handlers
  const handleQuickSnooze = (fuId: string, daysToAdd: number, timeStr = '11:00') => {
    const targetDate = formatISO(addDays(new Date(), daysToAdd), { representation: 'date' });
    rescheduleFollowUp(fuId, targetDate, timeStr);
    toast.success(`Rescheduled to ${daysToAdd === 0 ? 'later today' : daysToAdd === 1 ? 'Tomorrow' : `+${daysToAdd} days`}`);
    setSnoozeModalFu(null);
  };

  const handleOpenDetailModal = (fu: FollowUp) => {
    setActiveDetailFu(fu);
    setIsDetailModalOpen(true);
  };

  const handleOpenWhatsAppModal = (lead: Lead) => {
    setWhatsAppLead(lead);
    setIsWhatsAppModalOpen(true);
  };

  const handleCreateNewTouchpoint = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newLeadId) {
      toast.error('Please select a client');
      return;
    }
    const targetLead = leads.find((l) => l.id === newLeadId);
    if (!targetLead) return;

    addFollowUp({
      leadId: targetLead.id,
      leadName: targetLead.name,
      leadPhone: targetLead.phone,
      type: newType,
      dueDate: newDueDate,
      time: newTime,
      note: newNote.trim() || `Scheduled ${newType} touchpoint.`,
      status: 'pending',
      assignedTo: targetLead.assignedTo || currentUser.id,
      priority: newPriority,
      puneZone: targetLead.puneZone,
      societyName: targetLead.builderSocietyName || targetLead.locality,
    });

    toast.success(`New follow-up scheduled with ${targetLead.name}!`);
    setIsNewTouchpointModalOpen(false);
    setNewNote('');
    setNewLeadId('');
  };

  const getIcon = (type: string) => {
    switch (type) {
      case 'call':
        return <Phone className="w-4 h-4 text-gold" />;
      case 'whatsapp':
        return <MessageSquare className="w-4 h-4 text-[#25D366]" />;
      case 'meeting':
        return <Users className="w-4 h-4 text-amber-400" />;
      case 'site_visit':
        return <Compass className="w-4 h-4 text-gold" />;
      default:
        return <CalendarCheck className="w-4 h-4 text-gold" />;
    }
  };

  return (
    <div className="p-4 sm:p-6 md:p-8 space-y-6 max-w-7xl mx-auto select-none">
      {/* Ambient Top Glow */}
      <div className="relative">
        <div className="ambient-glow-gold -top-24 right-1/4 opacity-25 pointer-events-none" />
      </div>

      {/* 1. Header with $1000B Obsidian Caviar & 24K Gold Styling */}
      <div className="card-luxe p-5 sm:p-7 relative overflow-hidden">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5 relative z-10">
          <div>
            <div className="flex items-center gap-2 mb-1.5">
              <span className="w-2 h-2 rounded-full bg-gold animate-pulse shadow-gold-sm" />
              <span className="text-[10px] uppercase font-mono tracking-widest text-gold font-bold">
                EUS INTERIOR FOLLOW-UP COMMAND
              </span>
              {overdueList.length > 0 && (
                <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-status-clay/20 text-status-clay border border-status-clay/40 font-bold flex items-center gap-1">
                  <AlertTriangle className="w-3 h-3" />
                  {overdueList.length} Overdue Actions
                </span>
              )}
            </div>

            <h1 className="font-serif text-2xl sm:text-3xl lg:text-4xl font-bold text-ink tracking-tight">
              Client Touchpoint & Follow-Up Engine
            </h1>
            <p className="text-xs sm:text-sm text-muted-text mt-1 max-w-2xl leading-relaxed">
              Precision cadence management for Pune luxury residences. Track laser site measurements,
              builder possession shifts, society quiet hours, and festive Griha Pravesh milestones.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setGoogleSheetModalOpen(true)}
              className="text-xs border-emerald-500/40 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 font-semibold px-3 py-2"
              title="Google Sheet Live Sync & Webhook Console (Real Data)"
            >
              <FileSpreadsheet className="w-4 h-4 mr-1.5" />
              <span>Sheet Live Sync</span>
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse ml-1" />
            </Button>

            <Button
              variant="bronze-glow"
              size="sm"
              onClick={() => setIsNewTouchpointModalOpen(true)}
              className="btn-gold-luxe text-xs font-bold px-4 py-2"
            >
              <Plus className="w-4 h-4 mr-1.5 stroke-[2.5]" />
              Schedule Follow-Up
            </Button>

            <Button
              variant="outline"
              size="sm"
              onClick={() => navigate('/calendar')}
              className="text-xs border-gold/30 hover:border-gold hover:bg-gold/10 text-ink"
            >
              <Calendar className="w-4 h-4 mr-1.5 text-gold" />
              Monthly Calendar
            </Button>
          </div>
        </div>

        {/* Live Metrics Row */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-6 pt-5 border-t border-border/80 text-xs">
          <div className="p-3 rounded-xl bg-surface/80 border border-border/60">
            <span className="text-[10px] uppercase font-mono text-muted-text block">Today's Pipeline</span>
            <span className="font-serif text-xl font-bold text-ink">{todayList.length} Touchpoints</span>
          </div>
          <div className="p-3 rounded-xl bg-surface/80 border border-border/60">
            <span className="text-[10px] uppercase font-mono text-status-clay block">Action Required</span>
            <span className="font-serif text-xl font-bold text-status-clay">{overdueList.length} Overdue</span>
          </div>
          <div className="p-3 rounded-xl bg-surface/80 border border-border/60">
            <span className="text-[10px] uppercase font-mono text-muted-text block">Upcoming Cadence</span>
            <span className="font-serif text-xl font-bold text-gold">{upcomingList.length} Scheduled</span>
          </div>
          <div className="p-3 rounded-xl bg-surface/80 border border-border/60">
            <span className="text-[10px] uppercase font-mono text-status-sage block">Closed Out</span>
            <span className="font-serif text-xl font-bold text-status-sage">{doneList.length} Completed</span>
          </div>
        </div>
      </div>

      {/* 2. Real-Life Pune Interior Operational Knowledge Bar */}
      <div className="p-4 rounded-xl border border-gold/30 bg-gold/5 flex flex-col md:flex-row items-start md:items-center justify-between gap-4 text-xs font-mono">
        <div className="flex items-start gap-3">
          <div className="w-8 h-8 rounded-lg bg-gold/15 border border-gold/30 flex items-center justify-center shrink-0 text-gold">
            <Building className="w-4 h-4" />
          </div>
          <div className="space-y-0.5">
            <div className="flex items-center gap-2">
              <span className="font-bold text-ink uppercase tracking-wider text-[11px]">
                Pune Society Quiet Hours Rule
              </span>
              <span className="px-1.5 py-0.2 rounded text-[9px] bg-gold/20 text-gold font-bold">
                1:00 PM – 3:30 PM (No Drilling)
              </span>
            </div>
            <p className="text-[11px] text-muted-text font-sans leading-normal">
              PMC societies enforce strict silent hours in the afternoon. Schedule laser scanning and assembly
              between 10:00 AM – 1:00 PM or 3:30 PM – 6:00 PM. No Sunday noisy work permitted.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0 text-[10px] text-muted-text">
          <span className="flex items-center gap-1 text-gold font-semibold">
            <Sparkles className="w-3.5 h-3.5" /> Chakan MIDC Factory Line Active
          </span>
          <span>•</span>
          <span className="text-ink">Diwali Griha Pravesh Target</span>
        </div>
      </div>

      {/* 3. Pune Micro-Markets Filter Tabs */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-[10px] uppercase font-mono tracking-wider text-muted-text font-semibold flex items-center gap-1.5">
            <Filter className="w-3 h-3 text-gold" /> Filter by Pune Micro-Market
          </span>
          <span className="text-[10px] font-mono text-muted-text">
            Showing {filteredFollowUps.length} Touchpoints
          </span>
        </div>

        <div className="flex items-center gap-2 overflow-x-auto pb-2 scrollbar-none">
          {PUNE_ZONES.map((zone) => {
            const isSelected = selectedZone === zone.id;
            return (
              <button
                key={zone.id}
                onClick={() => setSelectedZone(zone.id)}
                className={cn(
                  'px-3.5 py-1.5 rounded-full text-xs font-medium whitespace-nowrap transition-all border',
                  isSelected
                    ? 'border-gold bg-gold/15 text-gold font-bold shadow-gold-sm'
                    : 'border-border/80 bg-surface hover:bg-surface-subtle text-muted-text hover:text-ink'
                )}
              >
                {zone.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* 4. Week Calendar Strip */}
      <div className="card-studio p-3 overflow-x-auto">
        <div className="flex items-center justify-between min-w-[500px] gap-2">
          {weekDays.map((day) => {
            const isDayToday = isToday(day);
            const isDaySelected = format(day, 'yyyy-MM-dd') === format(selectedDate, 'yyyy-MM-dd');
            const dayStr = format(day, 'yyyy-MM-dd');
            const dayCount = filteredFollowUps.filter(
              (f) => f.dueDate === dayStr && f.status === 'pending'
            ).length;

            return (
              <button
                key={dayStr}
                onClick={() => setSelectedDate(day)}
                className={cn(
                  'flex-1 py-2.5 px-2 rounded-xl text-center transition-all flex flex-col items-center justify-between border',
                  isDayToday
                    ? 'border-gold bg-gold/15 text-gold font-bold shadow-gold-sm'
                    : isDaySelected
                      ? 'border-ink bg-surface-subtle text-ink font-semibold'
                      : 'border-transparent hover:bg-surface-subtle/50 text-muted-text'
                )}
              >
                <span className="text-[10px] uppercase font-mono tracking-wider">
                  {format(day, 'EEE')}
                </span>
                <span className="font-serif text-base font-bold my-1">
                  {format(day, 'd')}
                </span>
                <span
                  className={cn(
                    'w-1.5 h-1.5 rounded-full transition-all',
                    dayCount > 0 ? 'bg-gold shadow-gold-sm' : 'bg-transparent'
                  )}
                />
              </button>
            );
          })}
        </div>
      </div>

      {/* 5. Filter Tabs Strip */}
      <div className="flex items-center gap-2 border-b border-border/80 pb-2 text-xs overflow-x-auto scrollbar-none">
        {[
          { id: 'today', label: `Today's Action Plan (${todayList.length})` },
          { id: 'overdue', label: `Overdue & Escalations (${overdueList.length})`, isAlert: overdueList.length > 0 },
          { id: 'upcoming', label: `Upcoming Schedule (${upcomingList.length})` },
          { id: 'done', label: `Completed Logs (${doneList.length})` },
        ].map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id as any)}
            className={cn(
              'px-4 py-2 rounded-full font-medium whitespace-nowrap transition-all border flex items-center gap-2',
              activeTab === tab.id
                ? 'bg-ink text-background border-ink font-semibold shadow-xs'
                : tab.isAlert
                  ? 'bg-status-clay/10 text-status-clay border-status-clay/30 hover:bg-status-clay/20'
                  : 'bg-surface border-border text-muted-text hover:text-ink'
            )}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* 6. Ultra-Luxe Follow-ups List */}
      <div className="space-y-3">
        {currentList.length === 0 ? (
          <div className="card-luxe p-12 text-center text-muted-text">
            <CheckCircle2 className="w-12 h-12 mx-auto mb-3 text-status-sage/60 stroke-[1.5]" />
            <h3 className="font-serif text-lg text-ink font-bold">All Touchpoints Complete</h3>
            <p className="text-xs text-muted-text mt-1 max-w-sm mx-auto">
              No outstanding client follow-ups in this micro-market and category. Maintain high responsiveness!
            </p>
          </div>
        ) : (
          currentList.map((fu) => {
            const isItemOverdue =
              fu.status === 'pending' &&
              isPast(parseISO(`${fu.dueDate}T${fu.time || '23:59'}`)) &&
              !isToday(parseISO(`${fu.dueDate}T00:00:00`));

            const isUrgent = fu.priority === 'urgent' || fu.budget > 10000000;

            return (
              <div
                key={fu.id}
                className={cn(
                  'card-studio p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 text-xs transition-all hover:border-gold/60',
                  isItemOverdue && 'border-status-clay/40 bg-status-clay/5',
                  isUrgent && !isItemOverdue && 'border-gold/30 bg-gold/5'
                )}
              >
                {/* Client Details & Pune Context */}
                <div className="flex items-start gap-3.5 min-w-0">
                  <div className="mt-0.5 p-2.5 rounded-xl bg-surface border border-gold/30 shrink-0 shadow-xs flex items-center justify-center">
                    {getIcon(fu.type)}
                  </div>

                  <div className="space-y-1.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        onClick={() => handleOpenDetailModal(fu)}
                        className="font-serif font-bold text-base text-ink hover:text-gold cursor-pointer transition-colors"
                      >
                        {fu.leadName}
                      </span>

                      {fu.lead && (
                        <StageBadge stageId={fu.lead.stage} size="sm" />
                      )}

                      {isItemOverdue && (
                        <span className="text-[9px] uppercase px-2 py-0.5 rounded-full bg-status-clay/20 text-status-clay font-mono font-bold">
                          Overdue
                        </span>
                      )}

                      {isUrgent && (
                        <span className="text-[9px] uppercase px-2 py-0.5 rounded-full bg-gold/20 text-gold font-mono font-bold flex items-center gap-1">
                          <Flame className="w-3 h-3 text-gold" /> Whale Account
                        </span>
                      )}
                    </div>

                    {/* Pune Society & Location Tag */}
                    <div className="flex flex-wrap items-center gap-2 text-muted-text text-[11px]">
                      <span className="flex items-center gap-1 text-ink font-semibold">
                        <MapPin className="w-3 h-3 text-gold shrink-0" />
                        {fu.society}
                      </span>
                      <span>•</span>
                      <span className="font-mono text-muted-text">{fu.zone}</span>
                      {fu.budget > 0 && (
                        <>
                          <span>•</span>
                          <span className="font-serif font-bold text-gold-gradient tabular-nums">
                            {formatCurrency(fu.budget, true, currency)}
                          </span>
                        </>
                      )}
                    </div>

                    {/* Follow-up Note */}
                    <p className="text-xs text-ink/90 leading-relaxed font-sans">{fu.note}</p>

                    {/* Completed Outcome Summary (if completed) */}
                    {fu.status === 'done' && fu.outcomeSummary && (
                      <div className="p-2 rounded bg-gold/5 border border-gold/20 text-[11px] text-ink flex items-start gap-1.5 mt-1">
                        <CheckCircle2 className="w-3.5 h-3.5 text-gold shrink-0 mt-0.5" />
                        <div>
                          <strong className="text-gold font-serif">Outcome Recorded:</strong>{' '}
                          <span>{fu.outcomeSummary}</span>
                        </div>
                      </div>
                    )}

                    {/* Footer Details */}
                    <div className="flex flex-wrap items-center gap-3 text-[10px] text-muted-text font-mono pt-1">
                      <span className="flex items-center gap-1 text-ink font-semibold">
                        <Clock className="w-3 h-3 text-gold" /> Due: {fu.dueDate} at {fu.time}
                      </span>
                      {fu.rescheduledCount ? (
                        <span className="text-status-clay font-bold">
                          • Rescheduled {fu.rescheduledCount}x
                        </span>
                      ) : null}
                      {fu.lead?.targetFestival && (
                        <span className="text-gold font-semibold">
                          • Griha Pravesh: {fu.lead.targetFestival}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Action Hub */}
                <div className="flex flex-wrap items-center gap-2 shrink-0 pt-3 lg:pt-0 border-t lg:border-t-0 border-border/70">
                  {fu.status === 'pending' ? (
                    <>
                      {/* Open Full Touchpoint Dossier */}
                      <Button
                        variant="bronze-glow"
                        size="sm"
                        onClick={() => handleOpenDetailModal(fu)}
                        className="btn-gold-luxe text-xs font-bold px-3 py-1.5 shadow-gold-sm flex items-center gap-1.5"
                      >
                        <Sparkles className="w-3.5 h-3.5 stroke-[2.5]" />
                        <span>Log Touchpoint</span>
                      </Button>

                      {/* Direct WhatsApp Modal */}
                      {fu.lead && (
                        <button
                          type="button"
                          onClick={() => handleOpenWhatsAppModal(fu.lead!)}
                          className="px-3 py-1.5 rounded-input bg-[#25D366]/10 border border-[#25D366]/30 hover:bg-[#25D366]/20 text-[#25D366] font-semibold flex items-center gap-1.5 transition-colors text-xs"
                          title="Open WhatsApp with Pune Luxury Templates"
                        >
                          <MessageSquare className="w-3.5 h-3.5" />
                          <span className="hidden sm:inline">WhatsApp</span>
                        </button>
                      )}

                      {/* Direct Phone Link (masked if assigned to another sales rep) */}
                      {(() => {
                        const vp = getVisiblePhone(
                          { phone: fu.leadPhone, assignedTo: fu.lead?.assignedTo || fu.assignedTo, source: fu.lead?.source },
                          currentUser,
                          { isAdmin, isOwner, phoneVisibility, canViewOtherNumbers }
                        );
                        return !vp.isMasked ? (
                          <a
                            href={`tel:${fu.leadPhone}`}
                            className="p-2 rounded-input border border-border/80 hover:border-gold bg-surface text-ink hover:text-gold transition-colors"
                            title={`Call ${fu.leadPhone}`}
                          >
                            <Phone className="w-3.5 h-3.5" />
                          </a>
                        ) : (
                          <span
                            className="px-2 py-1.5 rounded-input border border-border/60 bg-surface-subtle text-muted-text font-mono text-[10px]"
                            title="Full phone restricted to assigned member"
                          >
                            {vp.displayPhone}
                          </span>
                        );
                      })()}

                      {/* Snooze Presets */}
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setSnoozeModalFu(fu)}
                        className="text-xs border-border/80 hover:bg-surface-subtle"
                        title="Reschedule / Snooze"
                      >
                        <Clock className="w-3.5 h-3.5 mr-1 text-gold" />
                        Snooze
                      </Button>

                      {/* Direct Fast Done - Opens Touchpoint Logger to preserve outcome & stage audit */}
                      <button
                        type="button"
                        onClick={() => handleOpenDetailModal(fu)}
                        className="p-2 rounded-input border border-border/80 hover:border-status-sage hover:bg-status-sage/10 text-status-sage transition-colors"
                        title="Log Outcome & Complete"
                      >
                        <CheckCircle2 className="w-4 h-4" />
                      </button>
                    </>
                  ) : (
                    <div className="flex flex-col items-end gap-1">
                      <span className="text-xs text-status-sage font-semibold flex items-center gap-1.5 px-3 py-1.5 rounded-input bg-status-sage/10 border border-status-sage/20">
                        <CheckCircle2 className="w-4 h-4" /> Completed
                      </span>
                      {fu.completedByName && (
                        <span className="text-[10px] font-mono text-muted-text">
                          By: <strong className="text-ink">{fu.completedByName}</strong>
                        </span>
                      )}
                      {fu.stageAtCompletion && (
                        <span className="text-[9px] font-mono px-1.5 py-0.2 rounded bg-surface border border-border text-gold">
                          At: {fu.stageAtCompletion.replace(/_/g, ' ')}
                        </span>
                      )}
                    </div>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* 7. Snooze Presets Modal */}
      {snoozeModalFu && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-xs animate-in fade-in select-none">
          <div className="relative w-full max-w-sm bg-surface border border-gold/40 rounded-2xl p-5 shadow-luxe animate-in zoom-in-95 text-xs text-ink">
            <h3 className="font-serif font-bold text-base text-ink mb-1">
              Snooze Follow-up: {snoozeModalFu.leadName}
            </h3>
            <p className="text-xs text-muted-text mb-4">Select a cadence reschedule preset:</p>

            <div className="space-y-2">
              <button
                onClick={() => handleQuickSnooze(snoozeModalFu.id, 0, '16:00')}
                className="w-full p-2.5 rounded-input border border-border bg-surface hover:bg-surface-subtle text-left flex items-center justify-between text-xs transition-colors"
              >
                <span>Later Today (4:00 PM - Post Quiet Hours)</span>
                <Clock className="w-3.5 h-3.5 text-gold" />
              </button>

              <button
                onClick={() => handleQuickSnooze(snoozeModalFu.id, 1, '11:00')}
                className="w-full p-2.5 rounded-input border border-border bg-surface hover:bg-surface-subtle text-left flex items-center justify-between text-xs transition-colors"
              >
                <span>Tomorrow Morning (11:00 AM)</span>
                <Clock className="w-3.5 h-3.5 text-gold" />
              </button>

              <button
                onClick={() => handleQuickSnooze(snoozeModalFu.id, 3, '11:00')}
                className="w-full p-2.5 rounded-input border border-border bg-surface hover:bg-surface-subtle text-left flex items-center justify-between text-xs transition-colors"
              >
                <span>In 3 Days (Weekend Studio Review)</span>
                <Clock className="w-3.5 h-3.5 text-gold" />
              </button>

              <button
                onClick={() => handleQuickSnooze(snoozeModalFu.id, 7, '11:00')}
                className="w-full p-2.5 rounded-input border border-border bg-surface hover:bg-surface-subtle text-left flex items-center justify-between text-xs transition-colors"
              >
                <span>Next Week (+7 days - Builder Possession Follow-up)</span>
                <Clock className="w-3.5 h-3.5 text-gold" />
              </button>
            </div>

            <Button
              variant="outline"
              size="sm"
              onClick={() => setSnoozeModalFu(null)}
              className="w-full mt-4 text-xs"
            >
              Cancel
            </Button>
          </div>
        </div>
      )}

      {/* 8. Schedule New Follow-Up Dialog Modal */}
      {isNewTouchpointModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-in fade-in select-none">
          <div className="relative w-full max-w-lg bg-surface border border-gold/40 rounded-2xl p-6 shadow-luxe overflow-hidden text-ink animate-in zoom-in-95">
            <div className="flex items-center justify-between pb-4 border-b border-border/80">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-gold/15 border border-gold/30 flex items-center justify-center text-gold font-bold">
                  ✦
                </div>
                <div>
                  <h3 className="font-serif font-bold text-base text-ink">
                    Schedule Follow-Up Touchpoint
                  </h3>
                  <p className="text-[11px] text-muted-text">Assign client follow-up to engagement cadence</p>
                </div>
              </div>
              <button
                onClick={() => setIsNewTouchpointModalOpen(false)}
                className="p-1 rounded text-muted-text hover:text-ink"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateNewTouchpoint} className="space-y-4 pt-4 text-xs">
              <div>
                <label className="text-[10px] uppercase font-mono font-bold text-muted-text block mb-1">
                  Select Pune Client
                </label>
                <select
                  value={newLeadId}
                  onChange={(e) => setNewLeadId(e.target.value)}
                  required
                  className="w-full h-9 rounded-input border border-border bg-surface px-3 text-xs text-ink focus:border-gold"
                >
                  <option value="">-- Choose Client --</option>
                  {leads.map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.name} — {l.locality} ({l.propertyType})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[10px] uppercase font-mono font-bold text-muted-text block mb-1">
                    Touchpoint Type
                  </label>
                  <select
                    value={newType}
                    onChange={(e) => setNewType(e.target.value as FollowUpType)}
                    className="w-full h-9 rounded-input border border-border bg-surface px-3 text-xs text-ink focus:border-gold"
                  >
                    <option value="call">📞 Phone Call</option>
                    <option value="whatsapp">💬 WhatsApp Message</option>
                    <option value="site_visit">📐 Pune Laser Site Measurement</option>
                    <option value="meeting">🏢 Baner Studio Presentation</option>
                  </select>
                </div>

                <div>
                  <label className="text-[10px] uppercase font-mono font-bold text-muted-text block mb-1">
                    Priority Tier
                  </label>
                  <select
                    value={newPriority}
                    onChange={(e) => setNewPriority(e.target.value as any)}
                    className="w-full h-9 rounded-input border border-border bg-surface px-3 text-xs text-ink focus:border-gold"
                  >
                    <option value="urgent">🔴 Urgent / Whale Lead</option>
                    <option value="high">🟡 High Priority</option>
                    <option value="normal">⚪ Normal Cadence</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[10px] uppercase font-mono font-bold text-muted-text block mb-1">
                    Due Date
                  </label>
                  <input
                    type="date"
                    value={newDueDate}
                    onChange={(e) => setNewDueDate(e.target.value)}
                    required
                    className="w-full h-9 rounded-input border border-border bg-surface px-3 text-xs text-ink focus:border-gold"
                  />
                </div>

                <div>
                  <label className="text-[10px] uppercase font-mono font-bold text-muted-text block mb-1">
                    Due Time
                  </label>
                  <input
                    type="time"
                    value={newTime}
                    onChange={(e) => setNewTime(e.target.value)}
                    required
                    className="w-full h-9 rounded-input border border-border bg-surface px-3 text-xs text-ink focus:border-gold"
                  />
                </div>
              </div>

              <div>
                <label className="text-[10px] uppercase font-mono font-bold text-muted-text block mb-1">
                  Touchpoint Agenda & Site Objective
                </label>
                <textarea
                  rows={3}
                  value={newNote}
                  onChange={(e) => setNewNote(e.target.value)}
                  placeholder="e.g., Review 3D kitchen walkthrough, discuss Chakan modular delivery timeline, verify builder handover status..."
                  required
                  className="w-full rounded-input border border-border bg-surface p-3 text-xs text-ink focus:border-gold leading-relaxed"
                />
              </div>

              <div className="flex items-center justify-between pt-3 border-t border-border/80">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setIsNewTouchpointModalOpen(false)}
                >
                  Cancel
                </Button>

                <Button
                  type="submit"
                  variant="bronze-glow"
                  size="sm"
                  className="btn-gold-luxe font-bold px-5"
                >
                  Schedule Touchpoint
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 9. Follow-Up Deep Tracking Modal */}
      <FollowUpDetailModal
        followUp={activeDetailFu}
        isOpen={isDetailModalOpen}
        onClose={() => {
          setIsDetailModalOpen(false);
          setActiveDetailFu(null);
        }}
        onOpenWhatsApp={(lead) => handleOpenWhatsAppModal(lead)}
      />

      {/* 10. WhatsApp Modal with Pune Templates */}
      <WhatsAppModal
        lead={whatsAppLead}
        isOpen={isWhatsAppModalOpen}
        onClose={() => {
          setIsWhatsAppModalOpen(false);
          setWhatsAppLead(null);
        }}
      />
    </div>
  );
}
