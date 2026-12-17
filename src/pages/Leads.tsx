import React, { useState, useMemo, useCallback, useDeferredValue, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useLeadStore } from '@/store/useLeadStore';
import { useFollowUpStore } from '@/store/useFollowUpStore';
import { useQuotationStore } from '@/store/useQuotationStore';
import { useAuthStore } from '@/store/useAuthStore';
import { useUiStore, CurrencyCode } from '@/store/useUiStore';
import { usePermission } from '@/hooks/usePermission';
import { Lead, StageId, LeadTemperature, LeadSource, User, PhoneVisibilityScope } from '@/types';
import {
  STAGES,
  CORE_PIPELINE_COLUMNS,
  LeadWorkspaceTab,
  matchesLeadWorkspaceTab,
} from '@/lib/pipeline';
import { formatCurrency, daysSince, cn } from '@/lib/utils';
import { getVisiblePhone } from '@/lib/phoneMasking';
import { exportLeadsToExcel, exportLeadsToCsv } from '@/services/excelService';
import { MonogramAvatar } from '@/components/leads/MonogramAvatar';
import { TemperatureBadge, StageBadge } from '@/components/leads/StageBadges';
import { StageTransitionModal } from '@/components/leads/StageTransitionModal';
import { Button } from '@/components/ui/button';
import {
  List,
  Kanban as KanbanIcon,
  Search,
  Plus,
  Download,
  Clock,
  Sparkles,
  Phone,
  Lock,
  CheckSquare,
  Square,
  MessageSquare,
  FileSpreadsheet,
  Upload,
  Trash2,
  X,
  MoreHorizontal,
  ChevronLeft,
  ChevronRight,
  Users,
  ArrowUpDown,
  PhoneCall,
  CalendarCheck,
  CheckCircle2,
  MapPin,
} from 'lucide-react';
import { toast } from 'sonner';
import { CsvImportModal } from '@/components/leads/CsvImportModal';
import { WhatsAppModal } from '@/components/leads/WhatsAppModal';
import { QuickFollowUpModal } from '@/components/leads/QuickFollowUpModal';
import { calculateLeadScore } from '@/lib/leadScoring';
import { evaluateSmartLeadSearch } from '@/lib/smartLeadSearch';
import { getLeadSlaInfo, getLeadRottingInfo } from '@/lib/leadSla';
import {
  LeadConnectAndFollowUpSummary,
  ConnectFilterState,
  getLeadConnectAndFollowUpSummary,
  PUNE_ZONE_OPTIONS,
  formatPossessionStatusLabel,
  buildPuneRealScenarioPack,
} from '@/lib/puneLeadMaster';
import { formatISO, isToday, subDays, startOfMonth, isAfter } from 'date-fns';

const PAGE_SIZE = 25;

function getSourceBadgeClass(source?: string): string {
  const s = (source || '').toLowerCase();
  if (s.includes('meta') || s.includes('facebook') || s.includes('instagram')) {
    return 'bg-sky-500/15 text-sky-500 border-sky-500/30';
  }
  if (s.includes('buyout') || s.includes('third')) {
    return 'bg-purple-500/15 text-purple-400 border-purple-500/30';
  }
  if (s.includes('google')) {
    return 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30';
  }
  if (s.includes('reference') || s.includes('referral') || s.includes('architect')) {
    return 'bg-indigo-500/15 text-indigo-400 border-indigo-500/30';
  }
  if (s.includes('channel') || s.includes('broker')) {
    return 'bg-amber-500/15 text-amber-400 border-amber-500/30';
  }
  return 'bg-surface-subtle text-ink border-border';
}

interface LeadTableRowProps {
  lead: Lead;
  isSelected: boolean;
  assignee?: User;
  currentUser: User;
  phoneVisibility: PhoneVisibilityScope;
  canViewOtherNumbers: boolean;
  canDeleteLead: boolean;
  currency: CurrencyCode;
  isMenuOpen: boolean;
  connectSummary: LeadConnectAndFollowUpSummary;
  onToggleSelect: (id: string) => void;
  onNavigate: (id: string) => void;
  onToggleMenu: (id: string | null) => void;
  onOpenWhatsApp: (lead: Lead) => void;
  onQuickFollowUp: (lead: Lead) => void;
  onMoveStage: (lead: Lead) => void;
  onDeleteSingle: (lead: Lead) => void;
}

const LeadTableRow = React.memo(function LeadTableRow({
  lead,
  isSelected,
  assignee,
  currentUser,
  phoneVisibility,
  canViewOtherNumbers,
  canDeleteLead,
  currency,
  isMenuOpen,
  connectSummary,
  onToggleSelect,
  onNavigate,
  onToggleMenu,
  onOpenWhatsApp,
  onQuickFollowUp,
  onMoveStage,
  onDeleteSingle,
}: LeadTableRowProps) {
  const score = calculateLeadScore(lead);
  const rottingInfo = getLeadRottingInfo(lead);
  const slaInfo = getLeadSlaInfo(lead);
  const possessionLabel = formatPossessionStatusLabel(lead.possessionStatus);
  const visiblePhone = getVisiblePhone(lead, currentUser, {
    isAdmin: currentUser.role === 'admin' || currentUser.role === 'owner',
    isOwner: currentUser.role === 'owner',
    phoneVisibility,
    canViewOtherNumbers,
  });

  return (
    <tr
      onClick={() => onNavigate(lead.id)}
      className={cn(
        'hover:bg-surface-subtle/60 transition-colors cursor-pointer group',
        connectSummary.connectState === 'connected' &&
          'border-l-4 border-l-emerald-500 bg-emerald-500/[0.045] hover:bg-emerald-500/[0.085]',
        connectSummary.connectState === 'awaiting' &&
          'border-l-4 border-l-amber-400/75 bg-amber-500/[0.02]',
        isSelected && 'bg-gold/10'
      )}
    >
      <td
        className="py-3.5 px-4 text-center"
        onClick={(e) => {
          e.stopPropagation();
          onToggleSelect(lead.id);
        }}
      >
        <button className="p-1 text-muted-text hover:text-ink" aria-label={`Select ${lead.name}`}>
          {isSelected ? (
            <CheckSquare className="w-4 h-4 text-gold" />
          ) : (
            <Square className="w-4 h-4" />
          )}
        </button>
      </td>

      {/* Client Name + Avatar + Connect Status Highlight */}
      <td className="py-3.5 px-3 min-w-[235px]">
        <div className="flex items-start gap-3">
          <MonogramAvatar name={lead.name} stageId={lead.stage} size="sm" />
          <div className="min-w-0 space-y-0.5">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="font-semibold text-[13px] text-ink group-hover:text-gold transition-colors truncate max-w-[155px]">
                {lead.name}
              </span>
              <span className="text-[10px] font-mono text-muted-text shrink-0">
                {lead.leadCode}
              </span>
              {connectSummary.connectState === 'connected' ? (
                <span className="inline-flex items-center gap-1 px-1.5 py-0.2 rounded-full bg-emerald-500/15 text-emerald-400 border border-emerald-500/35 text-[9.5px] font-mono font-bold shrink-0">
                  <CheckCircle2 className="w-2.5 h-2.5" />
                  Connected
                </span>
              ) : connectSummary.connectState === 'awaiting' ? (
                <span
                  className={cn(
                    'inline-flex items-center gap-1 px-1.5 py-0.2 rounded-full border text-[9.5px] font-mono shrink-0',
                    slaInfo.isBreached
                      ? 'bg-rose-500/15 text-rose-400 border-rose-500/40 font-bold'
                      : 'bg-amber-500/15 text-amber-400 border-amber-500/35'
                  )}
                >
                  {slaInfo.isBreached ? '🚨 Connect Due' : '⚡ Awaiting Call'}
                </span>
              ) : null}
            </div>
            <p className="text-[11px] text-muted-text truncate max-w-[240px]">
              {connectSummary.lastOutcomeLabel && connectSummary.hasStartedConnect
                ? connectSummary.lastOutcomeLabel
                : lead.builderSocietyName
                  ? `${lead.builderSocietyName} · ${lead.locality}`
                  : lead.email || `${lead.locality}, ${lead.city}`}
            </p>
          </div>
        </div>
      </td>

      {/* Property, Pune Society & Valuation */}
      <td className="py-3.5 px-3 min-w-[185px]">
        <div className="flex items-center gap-1.5 flex-wrap">
          <span className="text-xs font-medium text-ink">{lead.propertyType}</span>
          <span className="text-[10px] font-mono text-muted-text">• {lead.carpetArea} sq ft</span>
          {possessionLabel && (
            <span className="text-[9.5px] px-1.5 py-0.2 rounded bg-surface-subtle border border-border text-muted-text font-mono">
              {possessionLabel}
            </span>
          )}
        </div>
        <p className="text-[11px] text-muted-text truncate max-w-[205px]">
          <MapPin className="w-3 h-3 inline text-gold mr-0.5" />
          {lead.builderSocietyName ? `${lead.builderSocietyName} • ` : `${lead.locality} • `}
          <strong className="text-gold">{formatCurrency(lead.budget, true, currency)}</strong>
        </p>
      </td>

      {/* Source Pill */}
      <td className="py-3.5 px-3 whitespace-nowrap">
        <span
          className={cn(
            'inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-medium border',
            getSourceBadgeClass(lead.source)
          )}
        >
          {lead.source}
        </span>
      </td>

      {/* Phone (Full or Masked by Sales Privacy Rule) */}
      <td className="py-3.5 px-3 whitespace-nowrap">
        {visiblePhone.isMasked ? (
          <span
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-500/10 text-amber-400 border border-amber-500/25 font-mono text-[11px]"
            title={`Full phone locked — assigned to ${assignee?.name || 'another sales member'}`}
          >
            <Lock className="w-3 h-3 shrink-0" />
            <span>{visiblePhone.displayPhone}</span>
          </span>
        ) : (
          <div className="flex items-center gap-1.5">
            <span className="font-mono text-[11.5px] text-ink">{visiblePhone.displayPhone}</span>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onOpenWhatsApp(lead);
              }}
              title="Open WhatsApp Quick-Action"
              className="p-1 rounded text-emerald-500 hover:bg-emerald-500/10 transition-colors opacity-80 hover:opacity-100"
            >
              <MessageSquare className="w-3.5 h-3.5 text-[#25D366]" />
            </button>
          </div>
        )}
      </td>

      {/* Status / Stage Pill */}
      <td className="py-3.5 px-3 whitespace-nowrap">
        <div className="flex items-center gap-1.5">
          <StageBadge stageId={lead.stage} size="sm" />
          {rottingInfo.isRotting && (
            <span className="w-1.5 h-1.5 rounded-full bg-status-clay" title={rottingInfo.label} />
          )}
        </div>
      </td>

      {/* Follow-Up Tracker Cell (1-click log / schedule) */}
      <td
        className="py-3.5 px-3 whitespace-nowrap"
        onClick={(e) => {
          e.stopPropagation();
          onQuickFollowUp(lead);
        }}
      >
        <div className="flex flex-col items-start gap-0.5">
          <button
            type="button"
            className={cn(
              'inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10.5px] font-mono border transition-all hover:scale-[1.02]',
              connectSummary.followupStatus === 'overdue'
                ? 'bg-rose-500/15 text-rose-400 border-rose-500/40 font-bold'
                : connectSummary.followupStatus === 'due_today'
                  ? 'bg-amber-500/15 text-amber-400 border-amber-500/40 font-bold'
                  : connectSummary.followupStatus === 'upcoming'
                    ? 'bg-sky-500/15 text-sky-400 border-sky-500/35'
                    : 'bg-surface-subtle text-muted-text border-border hover:border-gold hover:text-ink'
            )}
            title="Click to log call or schedule follow-up"
          >
            <CalendarCheck className="w-3 h-3 shrink-0" />
            <span>
              {connectSummary.followupStatus === 'none'
                ? '+ Schedule'
                : connectSummary.followupLabel}
            </span>
          </button>
          {connectSummary.completedCount > 0 && (
            <span className="text-[9.5px] font-mono text-emerald-400 pl-1">
              ✓ {connectSummary.completedCount} follow-up{connectSummary.completedCount === 1 ? '' : 's'} done
            </span>
          )}
        </div>
      </td>

      {/* Lead Score */}
      <td className="py-3.5 px-3 whitespace-nowrap text-center">
        <span className="font-mono font-bold text-xs text-ink">{score.totalScore}</span>
      </td>

      {/* Assigned Sales Member */}
      <td className="py-3.5 px-3 hidden lg:table-cell whitespace-nowrap">
        <div className="flex items-center gap-1.5">
          {assignee?.avatar && (
            <img
              src={assignee.avatar}
              alt={assignee.name}
              className="w-5 h-5 rounded-full object-cover border border-border"
              loading="lazy"
            />
          )}
          <span className="text-xs text-muted-text truncate max-w-[100px]">
            {assignee?.name || 'Unassigned'}
          </span>
        </div>
      </td>

      {/* Actions: Quick Connect / Follow-up + Row Menu */}
      <td
        className="py-3.5 px-4 text-right whitespace-nowrap relative"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="inline-flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => onQuickFollowUp(lead)}
            className={cn(
              'px-2.5 py-1 rounded-lg text-[11px] font-medium border transition-colors inline-flex items-center gap-1',
              connectSummary.hasStartedConnect
                ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-400 hover:bg-emerald-500/20'
                : 'border-gold/50 bg-gold/15 text-gold hover:bg-gold/25 font-semibold'
            )}
            title={connectSummary.hasStartedConnect ? 'Log Follow-Up' : 'Start Connect & Log Call'}
          >
            <PhoneCall className="w-3 h-3" />
            <span>{connectSummary.hasStartedConnect ? 'Follow-Up' : 'Connect'}</span>
          </button>

          <button
            type="button"
            onClick={() => onToggleMenu(isMenuOpen ? null : lead.id)}
            className="p-1.5 rounded-lg text-muted-text hover:text-ink hover:bg-surface-subtle transition-colors"
            aria-label="Row actions"
          >
            <MoreHorizontal className="w-4 h-4" />
          </button>
        </div>

        {isMenuOpen && (
          <div className="absolute right-6 top-10 z-30 w-48 rounded-xl border border-border bg-surface shadow-elevated py-1.5 text-left text-xs animate-in fade-in zoom-in-95">
            <button
              type="button"
              onClick={() => {
                onToggleMenu(null);
                onQuickFollowUp(lead);
              }}
              className="w-full px-3 py-1.5 hover:bg-surface-subtle text-emerald-400 flex items-center gap-2 font-medium"
            >
              <span>Log Call / Follow-Up</span>
            </button>
            <button
              type="button"
              onClick={() => {
                onToggleMenu(null);
                onNavigate(lead.id);
              }}
              className="w-full px-3 py-1.5 hover:bg-surface-subtle text-ink flex items-center gap-2"
            >
              <span>Open Full Lead Profile</span>
            </button>
            <button
              type="button"
              onClick={() => {
                onToggleMenu(null);
                onMoveStage(lead);
              }}
              className="w-full px-3 py-1.5 hover:bg-surface-subtle text-ink flex items-center gap-2"
            >
              <span>Move Pipeline Stage</span>
            </button>
            {!visiblePhone.isMasked && (
              <button
                type="button"
                onClick={() => {
                  onToggleMenu(null);
                  onOpenWhatsApp(lead);
                }}
                className="w-full px-3 py-1.5 hover:bg-surface-subtle text-emerald-400 flex items-center gap-2"
              >
                <span>Send WhatsApp</span>
              </button>
            )}
            {canDeleteLead && (
              <button
                type="button"
                onClick={() => {
                  onToggleMenu(null);
                  onDeleteSingle(lead);
                }}
                className="w-full px-3 py-1.5 hover:bg-status-clay/10 text-status-clay flex items-center gap-2 border-t border-border/60 mt-1 pt-1.5"
              >
                <span>Delete Lead</span>
              </button>
            )}
          </div>
        )}
      </td>
    </tr>
  );
});

const LeadMobileCard = React.memo(function LeadMobileCard({
  lead,
  isSelected,
  assignee,
  currentUser,
  phoneVisibility,
  canViewOtherNumbers,
  currency,
  connectSummary,
  onNavigate,
  onOpenWhatsApp,
  onQuickFollowUp,
}: {
  lead: Lead;
  isSelected: boolean;
  assignee?: User;
  currentUser: User;
  phoneVisibility: PhoneVisibilityScope;
  canViewOtherNumbers: boolean;
  currency: CurrencyCode;
  connectSummary: LeadConnectAndFollowUpSummary;
  onNavigate: (id: string) => void;
  onOpenWhatsApp: (lead: Lead) => void;
  onQuickFollowUp: (lead: Lead) => void;
}) {
  const score = calculateLeadScore(lead);
  const visiblePhone = getVisiblePhone(lead, currentUser, {
    isAdmin: currentUser.role === 'admin' || currentUser.role === 'owner',
    isOwner: currentUser.role === 'owner',
    phoneVisibility,
    canViewOtherNumbers,
  });

  return (
    <div
      onClick={() => onNavigate(lead.id)}
      className={cn(
        'p-3.5 rounded-xl border border-border bg-surface transition-all active:scale-[0.99] space-y-2.5 cursor-pointer shadow-xs',
        connectSummary.connectState === 'connected' &&
          'border-l-4 border-l-emerald-500 bg-emerald-500/[0.04]',
        connectSummary.connectState === 'awaiting' &&
          'border-l-4 border-l-amber-400/75',
        isSelected && 'border-gold/60 bg-gold/5'
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <MonogramAvatar name={lead.name} stageId={lead.stage} size="sm" />
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="font-semibold text-sm text-ink truncate">{lead.name}</span>
              <span className="text-[10px] font-mono text-muted-text">{lead.leadCode}</span>
              {connectSummary.connectState === 'connected' && (
                <span className="px-1.5 py-0.2 rounded-full bg-emerald-500/15 text-emerald-400 border border-emerald-500/35 text-[9.5px] font-mono font-bold">
                  ✓ Connected
                </span>
              )}
            </div>
            <p className="text-[11px] text-muted-text truncate">
              {lead.propertyType} • {lead.carpetArea} sq ft • {lead.builderSocietyName || lead.locality}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onQuickFollowUp(lead);
            }}
            className={cn(
              'px-2 py-1.5 rounded-lg border text-[10.5px] font-mono font-semibold min-h-[36px] flex items-center gap-1',
              connectSummary.hasStartedConnect
                ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-400'
                : 'border-gold/40 bg-gold/15 text-gold'
            )}
          >
            <PhoneCall className="w-3 h-3" />
            <span>{connectSummary.hasStartedConnect ? 'Follow-Up' : 'Connect'}</span>
          </button>
          {!visiblePhone.isMasked ? (
            <>
              <a
                href={`tel:${lead.phone}`}
                onClick={(e) => e.stopPropagation()}
                className="p-2 rounded-lg border border-border/80 bg-surface-subtle text-gold min-h-[36px] min-w-[36px] flex items-center justify-center"
                title="Call Client"
              >
                <Phone className="w-3.5 h-3.5" />
              </a>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onOpenWhatsApp(lead);
                }}
                className="p-2 rounded-lg border border-emerald-500/30 bg-emerald-500/10 text-emerald-400 min-h-[36px] min-w-[36px] flex items-center justify-center"
                title="WhatsApp"
              >
                <MessageSquare className="w-3.5 h-3.5 text-[#25D366]" />
              </button>
            </>
          ) : (
            <span className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-amber-500/10 border border-amber-500/30 text-[10px] font-mono text-amber-400">
              <Lock className="w-3 h-3" /> {visiblePhone.displayPhone}
            </span>
          )}
        </div>
      </div>

      <div className="flex items-center justify-between text-xs pt-1.5 border-t border-border/50 gap-2">
        <div className="flex items-center gap-1.5 flex-wrap">
          <span
            className={cn(
              'px-2 py-0.5 rounded-full text-[10px] font-medium border',
              getSourceBadgeClass(lead.source)
            )}
          >
            {lead.source}
          </span>
          <StageBadge stageId={lead.stage} size="sm" />
          <span
            onClick={(e) => {
              e.stopPropagation();
              onQuickFollowUp(lead);
            }}
            className={cn(
              'px-2 py-0.5 rounded-full text-[10px] font-mono border',
              connectSummary.followupStatus === 'overdue'
                ? 'bg-rose-500/15 text-rose-400 border-rose-500/40 font-bold'
                : connectSummary.followupStatus === 'due_today'
                  ? 'bg-amber-500/15 text-amber-400 border-amber-500/40 font-bold'
                  : 'bg-surface-subtle text-muted-text border-border'
            )}
          >
            {connectSummary.followupLabel}
          </span>
        </div>
        <div className="text-right shrink-0">
          <span className="font-bold text-gold tabular-nums text-xs block">
            {formatCurrency(lead.budget, true, currency)}
          </span>
          <span className="text-[10px] font-mono text-muted-text">
            Score {score.totalScore} • {assignee?.name.split(' ')[0] || 'Unassigned'}
          </span>
        </div>
      </div>
    </div>
  );
});

type DatePresetFilter =
  | 'all'
  | 'today'
  | 'last_7'
  | 'this_month'
  | 'last_30'
  | 'hot'
  | 'sla_overdue'
  | 'rotting'
  | 'my_leads';

export function Leads() {
  const {
    leads,
    filters,
    setFilters,
    resetFilters,
    addLead,
    deleteLead,
    deleteLeads,
    bulkAssignLeads,
    clearAllLeads,
  } = useLeadStore();
  const { followUps, addFollowUp } = useFollowUpStore();
  const { quotations } = useQuotationStore();
  const { currentUser, users } = useAuthStore();
  const {
    isAdmin,
    isOwner,
    isManager,
    canViewAllLeads,
    phoneVisibility,
    canViewOtherNumbers,
    canReassignLead,
    canDeleteLead,
    canExportData,
    canImportData,
  } = usePermission();
  const {
    leadsViewMode,
    setLeadsViewMode,
    setQuickAddModalOpen,
    setGoogleSheetModalOpen,
    currency,
  } = useUiStore();
  const navigate = useNavigate();

  // Workspace Separation Tabs: All, Ongoing, Site Visits, BOQ Sent, Booked, Lost
  const [workspaceTab, setWorkspaceTab] = useState<LeadWorkspaceTab>('all');
  const [connectFilter, setConnectFilter] = useState<ConnectFilterState>('all');
  const [puneZoneFilter, setPuneZoneFilter] = useState<string>('all');
  const [dateFilter, setDateFilter] = useState<DatePresetFilter>('all');
  const [searchQuery, setSearchQuery] = useState(filters.search);
  const deferredSearch = useDeferredValue(searchQuery);
  const [sortBy, setSortBy] = useState<'recent' | 'score' | 'budget' | 'name'>('recent');
  const [currentPage, setCurrentPage] = useState(1);

  // Pipeline mode: 7 Clean Core Workflow Stages vs All 24 Sub-Stages
  const [pipelineDensity, setPipelineDensity] = useState<'core' | 'detailed'>('core');

  // Selection, Menus & Modals
  const [selectedLeadIds, setSelectedLeadIds] = useState<string[]>([]);
  const selectedLeadSet = useMemo(() => new Set(selectedLeadIds), [selectedLeadIds]);
  const [bulkAssigneeId, setBulkAssigneeId] = useState<string>('');
  const [openRowMenuId, setOpenRowMenuId] = useState<string | null>(null);
  const [headerMenuOpen, setHeaderMenuOpen] = useState(false);

  const [draggedLeadId, setDraggedLeadId] = useState<string | null>(null);
  const [stageModalLead, setStageModalLead] = useState<Lead | null>(null);
  const [stageModalTarget, setStageModalTarget] = useState<StageId | null>(null);
  const [quickFollowUpLead, setQuickFollowUpLead] = useState<Lead | null>(null);

  const [isCsvImportOpen, setIsCsvImportOpen] = useState(false);
  const [whatsAppLead, setWhatsAppLead] = useState<Lead | null>(null);
  const [isWhatsAppOpen, setIsWhatsAppOpen] = useState(false);

  const userMap = useMemo(() => new Map(users.map((u) => [u.id, u])), [users]);
  const isAdminOrManager = isAdmin || isOwner || isManager;

  const quotedLeadIds = useMemo(() => new Set(quotations.map((q) => q.leadId)), [quotations]);
  const siteVisitFollowUpLeadIds = useMemo(
    () =>
      new Set(
        followUps
          .filter((f) => f.type === 'site_visit' && f.status !== 'done')
          .map((f) => f.leadId)
      ),
    [followUps]
  );

  // Dynamic Lead Sources present across CRM + key channels (Meta Ads, BuyOut, Google Ads, etc.)
  const availableSources = useMemo(() => {
    const s = new Set<string>([
      'Meta Ads',
      'BuyOut/Third-Party',
      'Google Ads',
      'Instagram',
      'Facebook Ads',
      'Website',
      'Channel Partner',
      'Broker / Consultant',
      'Reference',
      'Walk-in',
      'Architect Partner',
    ]);
    leads.forEach((l) => {
      if (l.source) s.add(l.source);
    });
    return Array.from(s);
  }, [leads]);

  // Base visible leads for workspace tab counters
  const visibleLeads = useMemo(() => {
    return canViewAllLeads ? leads : leads.filter((l) => l.assignedTo === currentUser.id);
  }, [leads, canViewAllLeads, currentUser.id]);

  const todayIso = useMemo(() => formatISO(new Date(), { representation: 'date' }), []);

  const followUpsByLeadId = useMemo(() => {
    const map = new Map<string, typeof followUps>();
    for (const fu of followUps) {
      const list = map.get(fu.leadId);
      if (list) list.push(fu);
      else map.set(fu.leadId, [fu]);
    }
    return map;
  }, [followUps]);

  const connectSummaryByLeadId = useMemo(() => {
    const map = new Map<string, LeadConnectAndFollowUpSummary>();
    for (const lead of visibleLeads) {
      map.set(lead.id, getLeadConnectAndFollowUpSummary(lead, followUpsByLeadId.get(lead.id) || [], todayIso));
    }
    return map;
  }, [visibleLeads, followUpsByLeadId, todayIso]);

  const masterStats = useMemo(() => {
    let startedConnect = 0;
    let awaitingConnect = 0;
    let followUpsDue = 0;
    let siteVisitsAndBoqCount = 0;
    let siteVisitsAndBoqValue = 0;
    for (const lead of visibleLeads) {
      const s = connectSummaryByLeadId.get(lead.id);
      if (s?.connectState === 'connected') startedConnect++;
      if (s?.connectState === 'awaiting') awaitingConnect++;
      if (s?.followupStatus === 'overdue' || s?.followupStatus === 'due_today') followUpsDue++;
      if (
        matchesLeadWorkspaceTab(lead, 'site_visits', quotedLeadIds, siteVisitFollowUpLeadIds) ||
        matchesLeadWorkspaceTab(lead, 'boq_sent', quotedLeadIds, siteVisitFollowUpLeadIds)
      ) {
        siteVisitsAndBoqCount++;
        siteVisitsAndBoqValue += lead.budget || 0;
      }
    }
    return {
      total: visibleLeads.length,
      startedConnect,
      awaitingConnect,
      followUpsDue,
      siteVisitsAndBoqCount,
      siteVisitsAndBoqValue,
    };
  }, [visibleLeads, connectSummaryByLeadId, quotedLeadIds, siteVisitFollowUpLeadIds]);

  const tabCounts = useMemo(() => {
    const tabs: LeadWorkspaceTab[] = ['all', 'ongoing', 'site_visits', 'boq_sent', 'booked', 'lost'];
    const map: Record<LeadWorkspaceTab, number> = {
      all: visibleLeads.length,
      ongoing: 0,
      site_visits: 0,
      boq_sent: 0,
      booked: 0,
      lost: 0,
    };
    for (const l of visibleLeads) {
      for (const t of tabs) {
        if (t !== 'all' && matchesLeadWorkspaceTab(l, t, quotedLeadIds, siteVisitFollowUpLeadIds)) {
          map[t]++;
        }
      }
    }
    return map;
  }, [visibleLeads, quotedLeadIds, siteVisitFollowUpLeadIds]);

  const filteredLeads = useMemo(() => {
    const q = (deferredSearch || '').trim();
    const now = new Date();
    const matchedWithScore: Array<{ lead: Lead; score: number }> = [];

    for (const lead of visibleLeads) {
      if (!matchesLeadWorkspaceTab(lead, workspaceTab, quotedLeadIds, siteVisitFollowUpLeadIds)) {
        continue;
      }

      let searchScore = 0;
      if (q) {
        const res = evaluateSmartLeadSearch(lead, q, userMap, {
          viewer: currentUser,
          perms: { isAdmin, isOwner, phoneVisibility, canViewOtherNumbers },
        });
        if (!res.matched) continue;
        searchScore = res.score;
      }

      if (filters.stage !== 'all' && lead.stage !== filters.stage) continue;
      if (filters.source !== 'all' && lead.source !== filters.source) continue;
      if (filters.assignedTo !== 'all' && lead.assignedTo !== filters.assignedTo) continue;
      if (puneZoneFilter !== 'all' && lead.puneZone !== puneZoneFilter) continue;

      if (connectFilter !== 'all') {
        const cs = connectSummaryByLeadId.get(lead.id);
        if (connectFilter === 'started_connect' && !cs?.hasStartedConnect) continue;
        if (connectFilter === 'awaiting_connect' && cs?.connectState !== 'awaiting') continue;
        if (connectFilter === 'followup_overdue' && cs?.followupStatus !== 'overdue') continue;
        if (connectFilter === 'followup_today' && cs?.followupStatus !== 'due_today') continue;
        if (connectFilter === 'no_followup' && cs?.followupStatus !== 'none') continue;
      }

      if (dateFilter !== 'all') {
        const created = lead.createdAt ? new Date(lead.createdAt) : null;
        if (dateFilter === 'today') {
          if (!created || !isToday(created)) continue;
        } else if (dateFilter === 'last_7') {
          if (!created || !isAfter(created, subDays(now, 7))) continue;
        } else if (dateFilter === 'this_month') {
          if (!created || !isAfter(created, startOfMonth(now))) continue;
        } else if (dateFilter === 'last_30') {
          if (!created || !isAfter(created, subDays(now, 30))) continue;
        } else if (dateFilter === 'hot') {
          if (lead.temperature !== 'hot') continue;
        } else if (dateFilter === 'sla_overdue') {
          if (!getLeadSlaInfo(lead).isBreached) continue;
        } else if (dateFilter === 'rotting') {
          if (!getLeadRottingInfo(lead).isRotting && daysSince(lead.lastActivityAt) < 3) continue;
        } else if (dateFilter === 'my_leads') {
          if (lead.assignedTo !== currentUser.id) continue;
        }
      }

      matchedWithScore.push({ lead, score: searchScore });
    }

    if (q) {
      matchedWithScore.sort((a, b) => b.score - a.score);
    } else if (sortBy === 'score') {
      matchedWithScore.sort((a, b) => calculateLeadScore(b.lead).totalScore - calculateLeadScore(a.lead).totalScore);
    } else if (sortBy === 'budget') {
      matchedWithScore.sort((a, b) => (b.lead.budget || 0) - (a.lead.budget || 0));
    } else if (sortBy === 'name') {
      matchedWithScore.sort((a, b) => a.lead.name.localeCompare(b.lead.name));
    } else {
      matchedWithScore.sort(
        (a, b) => new Date(b.lead.createdAt || 0).getTime() - new Date(a.lead.createdAt || 0).getTime()
      );
    }

    return matchedWithScore.map((item) => item.lead);
  }, [
    visibleLeads,
    workspaceTab,
    quotedLeadIds,
    siteVisitFollowUpLeadIds,
    deferredSearch,
    userMap,
    currentUser,
    isAdmin,
    isOwner,
    phoneVisibility,
    canViewOtherNumbers,
    filters.stage,
    filters.source,
    filters.assignedTo,
    puneZoneFilter,
    connectFilter,
    connectSummaryByLeadId,
    dateFilter,
    sortBy,
  ]);

  // Reset pagination whenever filters change
  useEffect(() => {
    setCurrentPage(1);
  }, [workspaceTab, deferredSearch, filters.stage, filters.source, filters.assignedTo, puneZoneFilter, connectFilter, dateFilter, sortBy]);

  const totalPages = Math.max(1, Math.ceil(filteredLeads.length / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedLeads = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return filteredLeads.slice(start, start + PAGE_SIZE);
  }, [filteredLeads, safePage]);

  const totalFilteredValue = useMemo(
    () => filteredLeads.reduce((sum, l) => sum + (l.budget || 0), 0),
    [filteredLeads]
  );

  const handleSelectAllPage = useCallback(() => {
    const pageIds = paginatedLeads.map((l) => l.id);
    const allPageSelected = pageIds.length > 0 && pageIds.every((id) => selectedLeadSet.has(id));
    if (allPageSelected) {
      setSelectedLeadIds((prev) => prev.filter((id) => !pageIds.includes(id)));
    } else {
      setSelectedLeadIds((prev) => Array.from(new Set([...prev, ...pageIds])));
    }
  }, [paginatedLeads, selectedLeadSet]);

  const toggleSelectLead = useCallback((id: string) => {
    setSelectedLeadIds((prev) =>
      prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]
    );
  }, []);

  const handleNavigateToLead = useCallback(
    (id: string) => {
      navigate(`/leads/${id}`);
    },
    [navigate]
  );

  const handleExportExcel = useCallback(() => {
    if (!canExportData) {
      toast.error('Sales executives are not permitted to export lead dossiers.');
      return;
    }
    const rawTarget = selectedLeadIds.length > 0 ? leads.filter((l) => selectedLeadSet.has(l.id)) : filteredLeads;
    const sanitizedTarget = rawTarget.map((l) => {
      const vp = getVisiblePhone(l, currentUser, { isAdmin, isOwner, phoneVisibility, canViewOtherNumbers });
      return vp.isMasked ? { ...l, phone: vp.displayPhone, whatsappNumber: vp.displayPhone } : l;
    });
    exportLeadsToExcel(sanitizedTarget, followUps);
    toast.success(`Exported ${sanitizedTarget.length} leads to Excel (.xlsx).`);
  }, [canExportData, selectedLeadIds.length, selectedLeadSet, leads, filteredLeads, followUps, currentUser, isAdmin, isOwner, phoneVisibility, canViewOtherNumbers]);

  const handleExportCSV = useCallback(() => {
    if (!canExportData) {
      toast.error('Sales executives are not permitted to export lead dossiers.');
      return;
    }
    const rawTarget = selectedLeadIds.length > 0 ? leads.filter((l) => selectedLeadSet.has(l.id)) : filteredLeads;
    const sanitizedTarget = rawTarget.map((l) => {
      const vp = getVisiblePhone(l, currentUser, { isAdmin, isOwner, phoneVisibility, canViewOtherNumbers });
      return vp.isMasked ? { ...l, phone: vp.displayPhone, whatsappNumber: vp.displayPhone } : l;
    });
    exportLeadsToCsv(sanitizedTarget, followUps);
    toast.success(`Exported ${sanitizedTarget.length} leads to CSV.`);
  }, [canExportData, selectedLeadIds.length, selectedLeadSet, leads, filteredLeads, followUps, currentUser, isAdmin, isOwner, phoneVisibility, canViewOtherNumbers]);

  const handleBulkAssignSelected = () => {
    if (!bulkAssigneeId || selectedLeadIds.length === 0) {
      toast.error('Select leads and choose a team member to assign.');
      return;
    }
    const member = userMap.get(bulkAssigneeId);
    const count = bulkAssignLeads(
      selectedLeadIds,
      bulkAssigneeId,
      currentUser.name,
      member?.name || 'Team Member'
    );
    setSelectedLeadIds([]);
    toast.success(`Assigned ${count} selected lead(s) to ${member?.name || 'Team Member'}.`);
  };

  const handleBulkDelete = useCallback(() => {
    if (!canDeleteLead || selectedLeadIds.length === 0) return;
    if (confirm(`Delete ${selectedLeadIds.length} selected lead(s) permanently?`)) {
      deleteLeads(selectedLeadIds);
      setSelectedLeadIds([]);
      toast.success(`Deleted ${selectedLeadIds.length} lead(s).`);
    }
  }, [canDeleteLead, selectedLeadIds, deleteLeads]);

  const handleDropOnStage = (targetStageId: StageId) => {
    if (!draggedLeadId) return;
    const lead = leads.find((l) => l.id === draggedLeadId);
    if (!lead || lead.stage === targetStageId) {
      setDraggedLeadId(null);
      return;
    }
    setStageModalLead(lead);
    setStageModalTarget(targetStageId);
    setDraggedLeadId(null);
  };

  const handleLoadPuneScenarioPack = useCallback(() => {
    const pack = buildPuneRealScenarioPack(users);
    const existingPhones = new Set(leads.map((l) => l.phone.replace(/\D/g, '').slice(-10)));
    let addedLeads = 0;
    let addedFollowUps = 0;

    for (const item of pack.leads) {
      const digits = item.phone.replace(/\D/g, '').slice(-10);
      if (existingPhones.has(digits)) continue;
      const { seedTag: _seedTag, followUpSpec, ...leadPayload } = item;
      const created = addLead(leadPayload);
      addedLeads++;
      existingPhones.add(digits);

      if (followUpSpec) {
        addFollowUp({
          leadId: created.id,
          leadName: created.name,
          leadPhone: created.phone,
          type: followUpSpec.type,
          dueDate: followUpSpec.dueDate,
          time: followUpSpec.time,
          note: followUpSpec.note,
          status: followUpSpec.status,
          assignedTo: created.assignedTo || currentUser.id,
          puneZone: created.puneZone,
          societyName: created.builderSocietyName || created.locality,
          stageAtCreation: created.stage,
          createdBy: currentUser.id,
          createdByName: currentUser.name,
        });
        addedFollowUps++;
      }
    }

    if (addedLeads === 0) {
      toast.info('Pune real-scenario sample leads are already loaded in your Lead Master.');
    } else {
      toast.success(`Loaded ${addedLeads} Pune Real-Scenario Leads & ${addedFollowUps} Follow-Ups!`, {
        description: 'Includes Baner, Wakad, Kharadi, Viman Nagar, Pimple Saudagar & Kothrud mandates.',
      });
    }
  }, [users, leads, addLead, addFollowUp, currentUser]);

  const resetAllControls = () => {
    setSearchQuery('');
    setWorkspaceTab('all');
    setConnectFilter('all');
    setPuneZoneFilter('all');
    setDateFilter('all');
    resetFilters();
  };

  const hasActiveFilters =
    Boolean(searchQuery) ||
    workspaceTab !== 'all' ||
    connectFilter !== 'all' ||
    puneZoneFilter !== 'all' ||
    dateFilter !== 'all' ||
    filters.stage !== 'all' ||
    filters.source !== 'all' ||
    filters.assignedTo !== 'all';

  return (
    <div
      className="p-4 sm:p-6 lg:p-8 space-y-5 max-w-[1600px] mx-auto select-none"
      onClick={() => {
        if (openRowMenuId) setOpenRowMenuId(null);
        if (headerMenuOpen) setHeaderMenuOpen(false);
      }}
    >
      {/* 1. Clean SaaS Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-3 flex-wrap">
            <h1 className="font-serif text-2xl sm:text-3xl font-bold text-ink tracking-tight">
              All Leads
            </h1>
            <span className="text-xs px-2.5 py-0.5 rounded-full bg-gold/10 text-gold border border-gold/30 font-mono font-bold">
              {filteredLeads.length}
            </span>
            <span className="text-xs font-mono text-muted-text hidden sm:inline">
              Portfolio: <strong className="text-gold">{formatCurrency(totalFilteredValue, true, currency)}</strong>
            </span>
          </div>
          <p className="text-xs sm:text-sm text-muted-text mt-0.5">
            Manage ongoing mandates, site visits, BOQ proposals, and lead-type privacy across your team.
          </p>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          {/* Table vs Proper Pipeline Toggle */}
          <div className="flex items-center rounded-full border border-border bg-surface p-1 shadow-xs">
            <button
              type="button"
              onClick={() => setLeadsViewMode('list')}
              className={cn(
                'flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium transition-all',
                leadsViewMode === 'list'
                  ? 'bg-ink text-gold shadow-xs font-semibold'
                  : 'text-muted-text hover:text-ink'
              )}
            >
              <List className="w-3.5 h-3.5" />
              <span>Leads List</span>
            </button>
            <button
              type="button"
              onClick={() => setLeadsViewMode('kanban')}
              className={cn(
                'flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium transition-all',
                leadsViewMode === 'kanban'
                  ? 'bg-ink text-gold shadow-xs font-semibold'
                  : 'text-muted-text hover:text-ink'
              )}
            >
              <KanbanIcon className="w-3.5 h-3.5" />
              <span>Pipeline</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => setQuickAddModalOpen(true)}
            className="btn-gold-luxe flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-bold shadow-gold-sm"
          >
            <Plus className="w-4 h-4 stroke-[2.5]" />
            <span>Add Lead</span>
          </button>

          {/* Compact Tools Overflow Menu (matches screenshot's 3-dot utility trigger) */}
          <div className="relative" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              onClick={() => setHeaderMenuOpen(!headerMenuOpen)}
              className="w-9 h-9 rounded-full border border-border bg-surface hover:bg-surface-subtle flex items-center justify-center text-muted-text hover:text-ink transition-colors shadow-xs"
              title="More Lead Tools"
              aria-label="More Lead Tools"
            >
              <MoreHorizontal className="w-4 h-4" />
            </button>

            {headerMenuOpen && (
              <div className="absolute right-0 top-11 z-40 w-56 rounded-xl border border-border bg-surface shadow-elevated py-1.5 text-xs animate-in fade-in zoom-in-95">
                {canImportData && (
                  <button
                    type="button"
                    onClick={() => {
                      setHeaderMenuOpen(false);
                      setIsCsvImportOpen(true);
                    }}
                    className="w-full px-3.5 py-2 hover:bg-surface-subtle text-ink flex items-center gap-2 text-left"
                  >
                    <Upload className="w-3.5 h-3.5 text-gold" />
                    <span>Import Excel / CSV</span>
                  </button>
                )}
                {canExportData && (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        setHeaderMenuOpen(false);
                        handleExportExcel();
                      }}
                      className="w-full px-3.5 py-2 hover:bg-surface-subtle text-emerald-400 flex items-center gap-2 text-left"
                    >
                      <FileSpreadsheet className="w-3.5 h-3.5" />
                      <span>Export Excel (.xlsx)</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setHeaderMenuOpen(false);
                        handleExportCSV();
                      }}
                      className="w-full px-3.5 py-2 hover:bg-surface-subtle text-ink flex items-center gap-2 text-left"
                    >
                      <Download className="w-3.5 h-3.5 text-gold" />
                      <span>Export CSV</span>
                    </button>
                  </>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setHeaderMenuOpen(false);
                    handleLoadPuneScenarioPack();
                  }}
                  className="w-full px-3.5 py-2 hover:bg-surface-subtle text-sky-400 flex items-center gap-2 text-left"
                >
                  <MapPin className="w-3.5 h-3.5" />
                  <span>Load Pune Real Sample Leads</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setHeaderMenuOpen(false);
                    setGoogleSheetModalOpen(true);
                  }}
                  className="w-full px-3.5 py-2 hover:bg-surface-subtle text-emerald-400 flex items-center gap-2 text-left"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5" />
                  <span>Google Sheet Live Sync</span>
                </button>
                {isAdmin && (
                  <button
                    type="button"
                    onClick={() => {
                      setHeaderMenuOpen(false);
                      navigate('/team');
                    }}
                    className="w-full px-3.5 py-2 hover:bg-surface-subtle text-gold flex items-center gap-2 text-left border-t border-border/60 mt-1 pt-2"
                  >
                    <Users className="w-3.5 h-3.5" />
                    <span>Assign Lead Types (Meta / BuyOut)</span>
                  </button>
                )}
                {canDeleteLead && leads.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setHeaderMenuOpen(false);
                      if (confirm('Remove ALL leads from CRM & MongoDB?')) {
                        clearAllLeads();
                        setSelectedLeadIds([]);
                      }
                    }}
                    className="w-full px-3.5 py-2 hover:bg-status-clay/10 text-status-clay flex items-center gap-2 text-left border-t border-border/60 mt-1 pt-2"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Remove All Leads</span>
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* 1b. Pune Lead Master Action Strip (Click any card to filter immediately) */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5">
        <button
          type="button"
          onClick={() => {
            setWorkspaceTab('all');
            setConnectFilter('all');
          }}
          className={cn(
            'text-left p-3 rounded-xl border transition-all bg-surface hover:border-gold/50',
            workspaceTab === 'all' && connectFilter === 'all'
              ? 'border-gold/60 shadow-xs'
              : 'border-border'
          )}
        >
          <span className="text-[10px] font-mono uppercase tracking-wider text-muted-text block">
            Pune Lead Master
          </span>
          <div className="flex items-baseline justify-between mt-1">
            <span className="font-serif text-xl font-bold text-ink">{masterStats.total}</span>
            <span className="text-[11px] font-mono text-gold font-semibold">
              {formatCurrency(totalFilteredValue, true, currency)}
            </span>
          </div>
        </button>

        <button
          type="button"
          onClick={() =>
            setConnectFilter((prev) => (prev === 'started_connect' ? 'all' : 'started_connect'))
          }
          className={cn(
            'text-left p-3 rounded-xl border transition-all',
            connectFilter === 'started_connect'
              ? 'border-emerald-500 bg-emerald-500/15 shadow-xs'
              : 'border-emerald-500/35 bg-emerald-500/[0.06] hover:bg-emerald-500/10'
          )}
        >
          <span className="text-[10px] font-mono uppercase tracking-wider text-emerald-400 font-bold flex items-center gap-1">
            <CheckCircle2 className="w-3 h-3" />
            Started Connect
          </span>
          <div className="flex items-baseline justify-between mt-1">
            <span className="font-serif text-xl font-bold text-emerald-400">
              {masterStats.startedConnect}
            </span>
            <span className="text-[10px] font-mono text-emerald-400/90">
              {masterStats.total > 0
                ? `${Math.round((masterStats.startedConnect / masterStats.total) * 100)}% engaged`
                : 'Highlighted'}
            </span>
          </div>
        </button>

        <button
          type="button"
          onClick={() =>
            setConnectFilter((prev) => (prev === 'awaiting_connect' ? 'all' : 'awaiting_connect'))
          }
          className={cn(
            'text-left p-3 rounded-xl border transition-all',
            connectFilter === 'awaiting_connect'
              ? 'border-amber-500 bg-amber-500/15 shadow-xs'
              : 'border-amber-500/30 bg-surface hover:bg-amber-500/[0.06]'
          )}
        >
          <span className="text-[10px] font-mono uppercase tracking-wider text-amber-400 font-semibold block">
            ⚡ Awaiting 1st Connect
          </span>
          <div className="flex items-baseline justify-between mt-1">
            <span className="font-serif text-xl font-bold text-amber-400">
              {masterStats.awaitingConnect}
            </span>
            <span className="text-[10px] font-mono text-muted-text">Call ASAP</span>
          </div>
        </button>

        <button
          type="button"
          onClick={() =>
            setConnectFilter((prev) => (prev === 'followup_overdue' ? 'followup_today' : prev === 'followup_today' ? 'all' : 'followup_today'))
          }
          className={cn(
            'text-left p-3 rounded-xl border transition-all',
            connectFilter === 'followup_today' || connectFilter === 'followup_overdue'
              ? 'border-rose-500 bg-rose-500/15 shadow-xs'
              : 'border-border bg-surface hover:border-rose-500/40'
          )}
        >
          <span className="text-[10px] font-mono uppercase tracking-wider text-rose-400 font-semibold flex items-center gap-1">
            <CalendarCheck className="w-3 h-3" />
            Follow-Ups Due / Missed
          </span>
          <div className="flex items-baseline justify-between mt-1">
            <span className="font-serif text-xl font-bold text-ink">
              {masterStats.followUpsDue}
            </span>
            <span className="text-[10px] font-mono text-rose-400">Work Queue</span>
          </div>
        </button>

        <button
          type="button"
          onClick={() => setWorkspaceTab((prev) => (prev === 'site_visits' ? 'boq_sent' : prev === 'boq_sent' ? 'all' : 'site_visits'))}
          className="col-span-2 sm:col-span-1 text-left p-3 rounded-xl border border-border bg-surface hover:border-sky-500/40 transition-all"
        >
          <span className="text-[10px] font-mono uppercase tracking-wider text-sky-400 font-semibold block">
            Visits &amp; BOQ Pipeline
          </span>
          <div className="flex items-baseline justify-between mt-1">
            <span className="font-serif text-xl font-bold text-ink">
              {masterStats.siteVisitsAndBoqCount}
            </span>
            <span className="text-[10px] font-mono text-gold font-semibold">
              {formatCurrency(masterStats.siteVisitsAndBoqValue, true, currency)}
            </span>
          </div>
        </button>
      </div>

      {/* 2. Separate Lead Workspace Tabs: Ongoing / Site Visit / BOQ Sent / Booked / Lost */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
        {(
          [
            { id: 'all', label: 'All Leads', count: tabCounts.all, accent: 'border-gold/50 text-gold bg-ink' },
            { id: 'ongoing', label: 'Ongoing Leads', count: tabCounts.ongoing, accent: 'border-emerald-500/50 text-emerald-400 bg-emerald-500/10' },
            { id: 'site_visits', label: 'Site Visit Leads', count: tabCounts.site_visits, accent: 'border-sky-500/50 text-sky-400 bg-sky-500/10' },
            { id: 'boq_sent', label: 'BOQ Sent Leads', count: tabCounts.boq_sent, accent: 'border-amber-500/50 text-amber-400 bg-amber-500/10' },
            { id: 'booked', label: 'Booked / Won', count: tabCounts.booked, accent: 'border-status-sage/50 text-status-sage bg-status-sage/10' },
            { id: 'lost', label: 'Lost / Closed', count: tabCounts.lost, accent: 'border-status-clay/50 text-status-clay bg-status-clay/10' },
          ] as Array<{ id: LeadWorkspaceTab; label: string; count: number; accent: string }>
        ).map((tab) => {
          const isActive = workspaceTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setWorkspaceTab(tab.id)}
              className={cn(
                'px-3.5 py-2 rounded-xl text-xs font-medium whitespace-nowrap transition-all border flex items-center gap-2',
                isActive
                  ? cn(tab.accent, 'font-bold shadow-xs')
                  : 'bg-surface border-border text-muted-text hover:text-ink hover:bg-surface-subtle'
              )}
            >
              <span>{tab.label}</span>
              <span
                className={cn(
                  'text-[10px] font-mono px-1.5 py-0.2 rounded-full border',
                  isActive
                    ? 'border-current/30 bg-black/15'
                    : 'border-border bg-surface-subtle text-muted-text'
                )}
              >
                {tab.count}
              </span>
            </button>
          );
        })}
      </div>

      {/* 3. SaaS Filter Pill Bar & Smart Search (matching reference UI) */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {/* Status Dropdown */}
          <select
            value={filters.stage}
            onChange={(e) => setFilters({ stage: e.target.value as any })}
            className="h-9 rounded-full border border-border bg-surface px-3.5 text-xs font-medium text-ink focus:outline-none focus:border-gold shadow-xs"
          >
            <option value="all">All Status</option>
            {STAGES.map((st) => (
              <option key={st.id} value={st.id}>
                {st.name}
              </option>
            ))}
          </select>

          {/* Source / Lead Type Dropdown */}
          <select
            value={filters.source}
            onChange={(e) => setFilters({ source: e.target.value as any })}
            className="h-9 rounded-full border border-border bg-surface px-3.5 text-xs font-medium text-ink focus:outline-none focus:border-gold shadow-xs"
          >
            <option value="all">All Sources</option>
            {availableSources.map((src) => (
              <option key={src} value={src}>
                {src}
              </option>
            ))}
          </select>

          {/* Date Ranges & Quick Presets Dropdown */}
          <select
            value={dateFilter}
            onChange={(e) => setDateFilter(e.target.value as DatePresetFilter)}
            className="h-9 rounded-full border border-border bg-surface px-3.5 text-xs font-medium text-ink focus:outline-none focus:border-gold shadow-xs"
          >
            <option value="all">Date Ranges</option>
            <option value="today">Today&apos;s Leads</option>
            <option value="last_7">Last 7 Days</option>
            <option value="this_month">This Month</option>
            <option value="last_30">Last 30 Days</option>
            <option value="hot">🔥 Hot Priority</option>
            <option value="sla_overdue">🚨 SLA Overdue</option>
            <option value="rotting">⚠️ Stale / Follow-up Due</option>
            <option value="my_leads">👤 My Assigned Leads</option>
          </select>

          {/* Connect & Follow-Up Tracker Filter */}
          <select
            value={connectFilter}
            onChange={(e) => setConnectFilter(e.target.value as ConnectFilterState)}
            className="h-9 rounded-full border border-border bg-surface px-3.5 text-xs font-medium text-ink focus:outline-none focus:border-gold shadow-xs"
          >
            <option value="all">Connect &amp; Follow-Up: All</option>
            <option value="started_connect">✓ Started Connect Only</option>
            <option value="awaiting_connect">⚡ Awaiting 1st Connect</option>
            <option value="followup_today">🟠 Follow-Up Due Today</option>
            <option value="followup_overdue">🔴 Follow-Up Overdue</option>
            <option value="no_followup">⚪ No Follow-Up Scheduled</option>
          </select>

          {/* Pune Micro-Market Zone Filter */}
          <select
            value={puneZoneFilter}
            onChange={(e) => setPuneZoneFilter(e.target.value)}
            className="h-9 rounded-full border border-border bg-surface px-3.5 text-xs font-medium text-ink focus:outline-none focus:border-gold shadow-xs"
          >
            <option value="all">All Pune Zones</option>
            {PUNE_ZONE_OPTIONS.map((z) => (
              <option key={z} value={z}>
                {z}
              </option>
            ))}
          </select>

          {/* Assignee Filter (Admin / Manager / Multi-rep view) */}
          {isAdminOrManager && (
            <select
              value={filters.assignedTo}
              onChange={(e) => setFilters({ assignedTo: e.target.value })}
              className="h-9 rounded-full border border-border bg-surface px-3.5 text-xs font-medium text-ink focus:outline-none focus:border-gold shadow-xs"
            >
              <option value="all">All Sales Members</option>
              {users.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name}
                </option>
              ))}
            </select>
          )}

          {hasActiveFilters && (
            <button
              type="button"
              onClick={resetAllControls}
              className="text-xs text-gold hover:underline px-2 font-medium"
            >
              Reset
            </button>
          )}
        </div>

        {/* Right-Aligned Search + Sort */}
        <div className="flex items-center gap-2 w-full lg:w-auto">
          <div className="relative flex-1 lg:w-72">
            <Search className="w-3.5 h-3.5 absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-text" />
            <input
              type="text"
              placeholder="Search name, source, 3bhk, >40l..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full h-9 pl-9 pr-8 rounded-full border border-border bg-surface text-xs text-ink placeholder:text-muted-text/60 focus:outline-none focus:border-gold shadow-xs"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-text hover:text-ink"
                aria-label="Clear search"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={() =>
              setSortBy((prev) =>
                prev === 'recent' ? 'score' : prev === 'score' ? 'budget' : prev === 'budget' ? 'name' : 'recent'
              )
            }
            className="h-9 px-3 rounded-full border border-border bg-surface hover:bg-surface-subtle text-xs text-muted-text hover:text-ink flex items-center gap-1.5 shrink-0 shadow-xs"
            title="Cycle Sort Order"
          >
            <ArrowUpDown className="w-3.5 h-3.5 text-gold" />
            <span className="hidden sm:inline capitalize">{sortBy}</span>
          </button>
        </div>
      </div>

      {/* Bulk Action Strip (Assign Selected to Sales Member / Export / Delete) */}
      {selectedLeadIds.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-2xl bg-surface border border-gold/40 shadow-gold-sm animate-in fade-in">
          <div className="flex items-center gap-2 text-xs font-semibold text-ink">
            <span className="w-2.5 h-2.5 rounded-full bg-gold animate-pulse" />
            <span>
              {selectedLeadIds.length} lead{selectedLeadIds.length === 1 ? '' : 's'} selected
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {canReassignLead && (
              <div className="flex items-center gap-1.5">
                <select
                  value={bulkAssigneeId}
                  onChange={(e) => setBulkAssigneeId(e.target.value)}
                  className="h-8 rounded-input border border-border bg-surface-subtle px-2.5 text-xs text-ink"
                >
                  <option value="">Assign to Member...</option>
                  {users.filter((u) => u.status !== 'inactive').map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.name}
                    </option>
                  ))}
                </select>
                <Button size="sm" variant="secondary" onClick={handleBulkAssignSelected} className="h-8 text-xs border-gold/40 text-gold">
                  Assign
                </Button>
              </div>
            )}

            {canExportData && (
              <Button size="sm" variant="secondary" onClick={handleExportExcel} className="h-8 text-xs text-emerald-400 border-emerald-500/40">
                <FileSpreadsheet className="w-3.5 h-3.5 mr-1" /> Excel
              </Button>
            )}

            {canDeleteLead && (
              <Button size="sm" variant="secondary" onClick={handleBulkDelete} className="h-8 text-xs text-status-clay border-status-clay/40">
                <Trash2 className="w-3.5 h-3.5 mr-1" /> Delete
              </Button>
            )}

            <Button size="sm" variant="ghost" onClick={() => setSelectedLeadIds([])} className="h-8 text-xs text-muted-text">
              Cancel
            </Button>
          </div>
        </div>
      )}

      {/* 4. List View (Clean SaaS Table + Pagination) OR Proper Pipeline View */}
      {leadsViewMode === 'list' ? (
        <>
          {/* Mobile Touch Cards */}
          {paginatedLeads.length > 0 && (
            <div className="space-y-2.5 md:hidden">
              {paginatedLeads.map((lead) => (
                <LeadMobileCard
                  key={lead.id}
                  lead={lead}
                  isSelected={selectedLeadSet.has(lead.id)}
                  assignee={userMap.get(lead.assignedTo)}
                  currentUser={currentUser}
                  phoneVisibility={phoneVisibility}
                  canViewOtherNumbers={canViewOtherNumbers}
                  currency={currency}
                  connectSummary={
                    connectSummaryByLeadId.get(lead.id) ||
                    getLeadConnectAndFollowUpSummary(lead, followUpsByLeadId.get(lead.id) || [], todayIso)
                  }
                  onNavigate={handleNavigateToLead}
                  onOpenWhatsApp={(targetLead) => {
                    setWhatsAppLead(targetLead);
                    setIsWhatsAppOpen(true);
                  }}
                  onQuickFollowUp={(targetLead) => setQuickFollowUpLead(targetLead)}
                />
              ))}
            </div>
          )}

          {/* Desktop SaaS Table Card */}
          <div className={cn('rounded-2xl border border-border bg-surface shadow-sm overflow-hidden', paginatedLeads.length > 0 && 'hidden md:block')}>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-border/80 bg-surface-subtle/50 text-[11px] font-medium text-muted-text">
                    <th className="py-3 px-4 w-10 text-center">
                      <button onClick={handleSelectAllPage} className="p-1 hover:text-ink" aria-label="Select page leads">
                        {paginatedLeads.length > 0 && paginatedLeads.every((l) => selectedLeadSet.has(l.id)) ? (
                          <CheckSquare className="w-4 h-4 text-gold" />
                        ) : (
                          <Square className="w-4 h-4" />
                        )}
                      </button>
                    </th>
                    <th className="py-3 px-3">Client &amp; Connect</th>
                    <th className="py-3 px-3">Pune Property &amp; Budget</th>
                    <th className="py-3 px-3">Source</th>
                    <th className="py-3 px-3">Phone</th>
                    <th className="py-3 px-3">Stage</th>
                    <th className="py-3 px-3">Follow-Up Tracker</th>
                    <th className="py-3 px-3 text-center">Score</th>
                    <th className="py-3 px-3 hidden lg:table-cell">Assigned</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/50 text-xs">
                  {paginatedLeads.length === 0 ? (
                    <tr>
                      <td colSpan={10} className="py-16 text-center text-muted-text">
                        {leads.length === 0 ? (
                          <div className="max-w-md mx-auto space-y-3">
                            <Sparkles className="w-10 h-10 mx-auto text-gold/70" />
                            <p className="text-base font-serif font-bold text-ink">No Leads in Pune Pipeline</p>
                            <p className="text-xs text-muted-text">
                              Add a homeowner lead, import from Excel, or load our Pune Real-Scenario Pack (Baner, Wakad, Kharadi, PCMC, Kothrud) to start right away.
                            </p>
                            <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                              <Button size="sm" onClick={() => setQuickAddModalOpen(true)} className="btn-gold-luxe text-xs">
                                <Plus className="w-3.5 h-3.5 mr-1" /> Add Lead
                              </Button>
                              <Button size="sm" variant="outline" onClick={handleLoadPuneScenarioPack} className="text-xs border-sky-500/40 text-sky-400">
                                <MapPin className="w-3.5 h-3.5 mr-1" /> Load Pune Sample Pack
                              </Button>
                            </div>
                          </div>
                        ) : (
                          <div className="space-y-2">
                            <p className="text-sm font-medium text-ink">No leads match current filters.</p>
                            <button type="button" onClick={resetAllControls} className="text-xs text-gold underline">
                              Reset All Filters
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  ) : (
                    paginatedLeads.map((lead) => (
                      <LeadTableRow
                        key={lead.id}
                        lead={lead}
                        isSelected={selectedLeadSet.has(lead.id)}
                        assignee={userMap.get(lead.assignedTo)}
                        currentUser={currentUser}
                        phoneVisibility={phoneVisibility}
                        canViewOtherNumbers={canViewOtherNumbers}
                        canDeleteLead={canDeleteLead}
                        currency={currency}
                        isMenuOpen={openRowMenuId === lead.id}
                        connectSummary={
                          connectSummaryByLeadId.get(lead.id) ||
                          getLeadConnectAndFollowUpSummary(lead, followUpsByLeadId.get(lead.id) || [], todayIso)
                        }
                        onToggleSelect={toggleSelectLead}
                        onNavigate={handleNavigateToLead}
                        onToggleMenu={setOpenRowMenuId}
                        onOpenWhatsApp={(targetLead) => {
                          setWhatsAppLead(targetLead);
                          setIsWhatsAppOpen(true);
                        }}
                        onQuickFollowUp={(targetLead) => setQuickFollowUpLead(targetLead)}
                        onMoveStage={(targetLead) => {
                          setStageModalLead(targetLead);
                          setStageModalTarget(targetLead.stage);
                        }}
                        onDeleteSingle={(targetLead) => {
                          if (confirm(`Delete lead "${targetLead.name}" permanently?`)) {
                            deleteLead(targetLead.id);
                            toast.success(`Deleted ${targetLead.name}.`);
                          }
                        }}
                      />
                    ))
                  )}
                </tbody>
              </table>
            </div>

            {/* Clean SaaS Pagination Footer */}
            {filteredLeads.length > 0 && (
              <div className="flex flex-col sm:flex-row items-center justify-between gap-3 px-4 py-3 border-t border-border/70 bg-surface-subtle/30 text-xs">
                <span className="text-muted-text">
                  Showing{' '}
                  <strong className="text-ink">
                    {(safePage - 1) * PAGE_SIZE + 1} to {Math.min(safePage * PAGE_SIZE, filteredLeads.length)}
                  </strong>{' '}
                  of <strong className="text-ink">{filteredLeads.length}</strong> leads
                </span>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    disabled={safePage <= 1}
                    onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                    className="p-1.5 rounded-lg border border-border bg-surface text-muted-text hover:text-ink disabled:opacity-40"
                    aria-label="Previous page"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                  </button>

                  {Array.from({ length: totalPages }, (_, idx) => idx + 1)
                    .filter((p) => p === 1 || p === totalPages || Math.abs(p - safePage) <= 1)
                    .map((pageNum, idx, arr) => {
                      const prevPage = idx > 0 ? arr[idx - 1] : 0;
                      const showEllipsis = pageNum - prevPage > 1;
                      return (
                        <React.Fragment key={pageNum}>
                          {showEllipsis && <span className="px-1.5 text-muted-text">...</span>}
                          <button
                            type="button"
                            onClick={() => setCurrentPage(pageNum)}
                            className={cn(
                              'w-7 h-7 rounded-lg text-xs font-mono transition-colors',
                              safePage === pageNum
                                ? 'bg-gold/20 text-gold border border-gold/50 font-bold'
                                : 'text-muted-text hover:text-ink hover:bg-surface-subtle'
                            )}
                          >
                            {pageNum}
                          </button>
                        </React.Fragment>
                      );
                    })}

                  <button
                    type="button"
                    disabled={safePage >= totalPages}
                    onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                    className="p-1.5 rounded-lg border border-border bg-surface text-muted-text hover:text-ink disabled:opacity-40"
                    aria-label="Next page"
                  >
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            )}
          </div>
        </>
      ) : (
        /* PROPER STUDIO PIPELINE BOARD (7 Clean Core Stages OR All 24 Detailed Stages) */
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 px-1">
            <span className="text-xs text-muted-text">
              Drag any card to another stage column, or click the quick stage selector inside any card.
            </span>
            <div className="flex items-center p-0.5 rounded-lg border border-border bg-surface text-[11px] font-mono">
              <button
                type="button"
                onClick={() => setPipelineDensity('core')}
                className={cn(
                  'px-2.5 py-1 rounded-md transition-colors',
                  pipelineDensity === 'core' ? 'bg-ink text-gold font-bold' : 'text-muted-text hover:text-ink'
                )}
              >
                Core Stages (7)
              </button>
              <button
                type="button"
                onClick={() => setPipelineDensity('detailed')}
                className={cn(
                  'px-2.5 py-1 rounded-md transition-colors',
                  pipelineDensity === 'detailed' ? 'bg-ink text-gold font-bold' : 'text-muted-text hover:text-ink'
                )}
              >
                All Sub-Stages ({STAGES.length})
              </button>
            </div>
          </div>

          <div className="flex gap-3.5 overflow-x-auto pb-6 scrollbar-thin pt-1">
            {(pipelineDensity === 'core'
              ? CORE_PIPELINE_COLUMNS.map((c) => ({
                  id: c.id,
                  name: c.title,
                  color: c.color,
                  targetStage: c.defaultStage,
                  stageIds: c.stageIds,
                }))
              : STAGES.map((s) => ({
                  id: s.id,
                  name: s.name,
                  color: s.color,
                  targetStage: s.id,
                  stageIds: [s.id],
                }))
            ).map((col) => {
              const stageSet = new Set(col.stageIds);
              const colLeads = filteredLeads.filter((l) => stageSet.has(l.stage));
              const colTotal = colLeads.reduce((sum, l) => sum + (l.budget || 0), 0);

              return (
                <div
                  key={col.id}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={() => handleDropOnStage(col.targetStage)}
                  className="w-80 shrink-0 flex flex-col rounded-2xl border border-border bg-surface-subtle/50 overflow-hidden max-h-[75vh]"
                >
                  <div className="h-1 w-full" style={{ backgroundColor: col.color }} />

                  {/* Column Header */}
                  <div className="flex items-center justify-between px-3.5 py-3 border-b border-border/80 bg-surface/60">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: col.color }}
                      />
                      <h3 className="text-xs font-bold text-ink truncate">{col.name}</h3>
                    </div>

                    <div className="flex items-center gap-1.5 text-[10px]">
                      <span className="px-2 py-0.5 rounded-full bg-surface border border-gold/30 font-mono font-bold text-gold">
                        {colLeads.length}
                      </span>
                      <span className="font-semibold text-ink tabular-nums">
                        {formatCurrency(colTotal, true, currency)}
                      </span>
                    </div>
                  </div>

                  {/* Cards */}
                  <div className="flex-1 overflow-y-auto space-y-2.5 p-3">
                    {colLeads.length === 0 ? (
                      <div className="py-10 text-center text-muted-text/50 border border-dashed border-border/80 rounded-xl text-[11px] font-mono">
                        Drop lead here
                      </div>
                    ) : (
                      colLeads.map((lead) => {
                        const daysInactive = daysSince(lead.lastActivityAt);
                        const assignee = userMap.get(lead.assignedTo);
                        const cardScore = calculateLeadScore(lead);
                        const cardSummary =
                          connectSummaryByLeadId.get(lead.id) ||
                          getLeadConnectAndFollowUpSummary(lead, followUpsByLeadId.get(lead.id) || [], todayIso);
                        const vp = getVisiblePhone(lead, currentUser, {
                          isAdmin,
                          isOwner,
                          phoneVisibility,
                          canViewOtherNumbers,
                        });

                        return (
                          <div
                            key={lead.id}
                            draggable
                            onDragStart={() => setDraggedLeadId(lead.id)}
                            onClick={() => navigate(`/leads/${lead.id}`)}
                            className={cn(
                              'rounded-xl border border-border bg-surface p-3 space-y-2 cursor-grab active:cursor-grabbing hover:border-gold/60 transition-all shadow-xs group',
                              cardSummary.connectState === 'connected' &&
                                'border-l-4 border-l-emerald-500 bg-emerald-500/[0.04]',
                              cardSummary.connectState === 'awaiting' &&
                                'border-l-4 border-l-amber-400/75',
                              draggedLeadId === lead.id && 'opacity-40'
                            )}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="flex items-center gap-2 min-w-0">
                                <MonogramAvatar name={lead.name} stageId={lead.stage} size="sm" />
                                <div className="min-w-0">
                                  <div className="flex items-center gap-1">
                                    <h4 className="text-xs font-bold text-ink truncate group-hover:text-gold transition-colors">
                                      {lead.name}
                                    </h4>
                                    {cardSummary.connectState === 'connected' && (
                                      <CheckCircle2 className="w-3 h-3 text-emerald-400 shrink-0" />
                                    )}
                                  </div>
                                  <span className="text-[10px] font-mono text-muted-text flex items-center gap-1">
                                    {vp.isMasked ? <Lock className="w-2.5 h-2.5 text-amber-400" /> : null}
                                    {vp.displayPhone}
                                  </span>
                                </div>
                              </div>
                              <TemperatureBadge temperature={lead.temperature} showIcon={false} />
                            </div>

                            <div className="flex items-center justify-between gap-2 text-[11px]">
                              <span
                                className={cn(
                                  'px-2 py-0.5 rounded-full text-[10px] font-medium border truncate max-w-[140px]',
                                  getSourceBadgeClass(lead.source)
                                )}
                              >
                                {lead.source}
                              </span>
                              <span className="font-bold text-gold tabular-nums">
                                {formatCurrency(lead.budget, true, currency)}
                              </span>
                            </div>

                            <div className="flex items-center justify-between text-[10px] text-muted-text pt-1.5 border-t border-border/50">
                              <span className="truncate">
                                {lead.propertyType} • {lead.carpetArea} sq ft • {lead.locality}
                              </span>
                              <span className="font-mono font-bold text-ink shrink-0">
                                ★ {cardScore.totalScore}
                              </span>
                            </div>

                            {/* Quick Connect / Follow-Up + Move Stage Footer */}
                            <div
                              className="flex items-center justify-between gap-1.5 pt-1 text-[10px] text-muted-text"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <button
                                type="button"
                                onClick={() => setQuickFollowUpLead(lead)}
                                className={cn(
                                  'px-2 py-0.5 rounded border font-mono transition-colors truncate max-w-[130px]',
                                  cardSummary.followupStatus === 'overdue'
                                    ? 'bg-rose-500/15 border-rose-500/40 text-rose-400 font-bold'
                                    : cardSummary.followupStatus === 'due_today'
                                      ? 'bg-amber-500/15 border-amber-500/40 text-amber-400 font-bold'
                                      : cardSummary.hasStartedConnect
                                        ? 'bg-emerald-500/10 border-emerald-500/35 text-emerald-400'
                                        : 'bg-gold/10 border-gold/40 text-gold font-semibold'
                                )}
                                title="Click to log call or schedule follow-up"
                              >
                                {cardSummary.followupStatus !== 'none'
                                  ? cardSummary.followupLabel
                                  : cardSummary.hasStartedConnect
                                    ? '+ Follow-Up'
                                    : 'Connect Now'}
                              </button>

                              <button
                                type="button"
                                onClick={() => {
                                  setStageModalLead(lead);
                                  setStageModalTarget(lead.stage);
                                }}
                                className="px-2 py-0.5 rounded border border-border bg-surface-subtle hover:border-gold text-ink text-[10px] font-mono transition-colors shrink-0"
                              >
                                Move Stage
                              </button>

                              <span className="font-mono flex items-center gap-0.5 shrink-0">
                                <Clock className="w-2.5 h-2.5" />
                                {daysInactive === 0 ? 'Today' : `${daysInactive}d`}
                              </span>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Stage Transition Modal */}
      <StageTransitionModal
        lead={stageModalLead}
        targetStageId={stageModalTarget}
        isOpen={Boolean(stageModalLead && stageModalTarget)}
        onClose={() => {
          setStageModalLead(null);
          setStageModalTarget(null);
        }}
      />

      {/* Batch CSV / Excel Ingestion Modal */}
      <CsvImportModal isOpen={isCsvImportOpen} onClose={() => setIsCsvImportOpen(false)} />

      {/* Quick Connect & Follow-Up Tracker Modal */}
      <QuickFollowUpModal
        lead={quickFollowUpLead}
        isOpen={Boolean(quickFollowUpLead)}
        onClose={() => setQuickFollowUpLead(null)}
        onOpenWhatsApp={(targetLead) => {
          setQuickFollowUpLead(null);
          setWhatsAppLead(targetLead);
          setIsWhatsAppOpen(true);
        }}
      />

      {/* Direct Pune Luxury WhatsApp Template Modal */}
      <WhatsAppModal
        lead={whatsAppLead}
        isOpen={isWhatsAppOpen}
        onClose={() => {
          setIsWhatsAppOpen(false);
          setWhatsAppLead(null);
        }}
      />
    </div>
  );
}
