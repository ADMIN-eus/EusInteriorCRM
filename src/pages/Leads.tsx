import React, { useState, useMemo, useCallback, useDeferredValue } from 'react';
import { useNavigate } from 'react-router-dom';
import { useLeadStore } from '@/store/useLeadStore';
import { useFollowUpStore } from '@/store/useFollowUpStore';
import { useAuthStore } from '@/store/useAuthStore';
import { useUiStore, CurrencyCode } from '@/store/useUiStore';
import { usePermission } from '@/hooks/usePermission';
import { Lead, StageId, LeadTemperature, LeadSource, PipelinePhase, User } from '@/types';
import { STAGES, PIPELINE_PHASES, getStageConfig } from '@/lib/pipeline';
import { formatCurrency, daysSince } from '@/lib/utils';
import { exportLeadsToExcel, exportLeadsToCsv } from '@/services/excelService';
import { MonogramAvatar } from '@/components/leads/MonogramAvatar';
import { TemperatureBadge, StageBadge } from '@/components/leads/StageBadges';
import { PipelineRibbon } from '@/components/leads/PipelineRibbon';
import { StageTransitionModal } from '@/components/leads/StageTransitionModal';
import { Button } from '@/components/ui/button';
import {
  List,
  Kanban as KanbanIcon,
  Search,
  Filter,
  Plus,
  Download,
  Calendar,
  Clock,
  Sparkles,
  Phone,
  CheckSquare,
  Square,
  ChevronDown,
  Flame,
  AlertCircle,
  Gem,
  MessageSquare,
  ArrowRight,
  TrendingUp,
  FileSpreadsheet,
  Upload,
  Trash2,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';
import { CsvImportModal } from '@/components/leads/CsvImportModal';
import { WhatsAppModal } from '@/components/leads/WhatsAppModal';
import { calculateLeadScore } from '@/lib/leadScoring';
import { evaluateSmartLeadSearch } from '@/lib/smartLeadSearch';
import { getLeadSlaInfo, getLeadRottingInfo } from '@/lib/leadSla';

// Memoized table row for smooth and instant list rendering
interface LeadTableRowProps {
  lead: Lead;
  isSelected: boolean;
  assignee?: User;
  currency: CurrencyCode;
  onToggleSelect: (id: string) => void;
  onNavigate: (id: string) => void;
  onOpenWhatsApp?: (lead: Lead) => void;
}

const LeadTableRow = React.memo(function LeadTableRow({
  lead,
  isSelected,
  assignee,
  currency,
  onToggleSelect,
  onNavigate,
  onOpenWhatsApp,
}: LeadTableRowProps) {
  const daysInactive = daysSince(lead.lastActivityAt);
  const score = calculateLeadScore(lead);
  const slaInfo = getLeadSlaInfo(lead);
  const rottingInfo = getLeadRottingInfo(lead);

  return (
    <tr
      onClick={() => onNavigate(lead.id)}
      className={cn(
        'hover:bg-surface-subtle/70 transition-colors cursor-pointer group',
        isSelected && 'bg-gold/5'
      )}
    >
      <td
        className="py-3.5 px-4 text-center"
        onClick={(e) => {
          e.stopPropagation();
          onToggleSelect(lead.id);
        }}
      >
        <button className="p-1 text-muted-text hover:text-ink">
          {isSelected ? (
            <CheckSquare className="w-4 h-4 text-gold" />
          ) : (
            <Square className="w-4 h-4" />
          )}
        </button>
      </td>

      <td className="py-3.5 px-4 min-w-[240px]">
        <div className="flex items-center gap-3">
          <MonogramAvatar name={lead.name} stageId={lead.stage} size="md" />
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <span className="font-serif font-bold text-sm text-ink group-hover:text-gold transition-colors truncate">
                {lead.name}
              </span>
              <span className="text-[10px] font-mono text-muted-text">
                {lead.leadCode}
              </span>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onOpenWhatsApp?.(lead);
                }}
                title="Open WhatsApp Quick-Action"
                className="p-1 rounded text-emerald-500 hover:bg-emerald-500/10 transition-colors"
              >
                <MessageSquare className="w-3.5 h-3.5 text-[#25D366]" />
              </button>
              {lead.latestInterestLevel && (
                <span
                  className={`text-[9px] font-mono px-1.5 py-0.2 rounded-full font-bold border ${lead.latestInterestLevel === 'ready_to_close'
                    ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30'
                    : lead.latestInterestLevel === 'high'
                      ? 'bg-gold/15 text-gold border-gold/30'
                      : lead.latestInterestLevel === 'medium'
                        ? 'bg-sky-500/15 text-sky-400 border-sky-500/30'
                        : 'bg-status-clay/15 text-status-clay border-status-clay/30'
                    }`}
                >
                  ● {lead.latestInterestLevel.replace('_', ' ')}
                </span>
              )}
            </div>
            <p className="text-[11px] text-muted-text truncate mt-0.5">
              {lead.propertyType} • {lead.locality} • {lead.carpetArea} sq ft
            </p>
            {/* SLA & Rotting Alert Badges */}
            <div className="flex flex-wrap items-center gap-1.5 mt-1">
              {slaInfo.status !== 'contacted' && (
                <span className={cn('text-[9px] font-mono px-1.5 py-0.2 rounded border', slaInfo.badgeClass)}>
                  {slaInfo.label}
                </span>
              )}
              {rottingInfo.isRotting && (
                <span className={cn('text-[9px] font-mono px-1.5 py-0.2 rounded border', rottingInfo.badgeClass)}>
                  {rottingInfo.label}
                </span>
              )}
            </div>
            {lead.latestRemarkSummary && (
              <p className="text-[10px] text-muted-text/80 truncate mt-0.5 italic max-w-[280px]">
                "{lead.latestRemarkSummary}"
              </p>
            )}
          </div>
        </div>
      </td>

      <td className="py-3.5 px-4 min-w-[200px]">
        <div className="space-y-1.5">
          <StageBadge stageId={lead.stage} size="sm" />
          <PipelineRibbon currentStageId={lead.stage} size="compact" />
        </div>
      </td>

      <td className="py-3.5 px-4 whitespace-nowrap">
        <span className="font-serif font-bold text-gold-gradient tabular-nums text-sm">
          {formatCurrency(lead.budget, true, currency)}
        </span>
        <span className="text-[10px] text-status-sage font-mono block">
          Win Prob: {lead.winProbability}%
        </span>
      </td>

      <td className="py-3.5 px-4 whitespace-nowrap">
        <TemperatureBadge temperature={lead.temperature} />
        <span
          className="text-[9px] font-mono font-bold block mt-1 px-1.5 py-0.2 rounded w-fit border"
          style={{
            backgroundColor: `${score.badgeColor}15`,
            color: score.badgeColor,
            borderColor: `${score.badgeColor}35`,
          }}
        >
          ★ {score.totalScore} pts
        </span>
      </td>

      <td className="py-3.5 px-4 hidden md:table-cell text-muted-text whitespace-nowrap font-mono text-[11px]">
        {lead.source}
      </td>

      <td className="py-3.5 px-4 hidden lg:table-cell whitespace-nowrap">
        <div className="flex items-center gap-2">
          {assignee?.avatar && (
            <img
              src={assignee.avatar}
              alt={assignee.name}
              className="w-5 h-5 rounded-full object-cover border border-gold/30"
              loading="lazy"
            />
          )}
          <span className="text-muted-text font-medium">{assignee?.name}</span>
        </div>
      </td>

      <td className="py-3.5 px-4 text-right whitespace-nowrap">
        <div className="flex flex-col items-end">
          <span className={cn('text-[11px] font-mono', rottingInfo.isRotting ? 'text-status-clay font-bold' : 'text-muted-text')}>
            {daysInactive === 0 ? 'Today' : `${daysInactive}d ago`}
          </span>
          {rottingInfo.isRotting && (
            <span className="text-[9px] uppercase px-1.5 py-0.2 rounded bg-status-clay/15 text-status-clay font-mono mt-0.5 border border-status-clay/30">
              Stale
            </span>
          )}
        </div>
      </td>
    </tr>
  );
});

// Touch-optimized Mobile Card component for iPhone 12 / Pro Max & mobile viewports
const LeadMobileCard = React.memo(function LeadMobileCard({
  lead,
  isSelected,
  currency,
  onNavigate,
  onOpenWhatsApp,
}: LeadTableRowProps) {
  const slaInfo = getLeadSlaInfo(lead);
  const rottingInfo = getLeadRottingInfo(lead);

  return (
    <div
      onClick={() => onNavigate(lead.id)}
      className={cn(
        'p-3.5 rounded-xl border border-border bg-surface transition-all active:scale-[0.99] space-y-2.5 relative cursor-pointer shadow-xs',
        isSelected && 'border-gold/60 bg-gold/5'
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <MonogramAvatar name={lead.name} stageId={lead.stage} size="sm" />
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="font-serif font-bold text-sm text-ink truncate">{lead.name}</span>
              <span className="text-[10px] font-mono text-muted-text">{lead.leadCode}</span>
            </div>
            <p className="text-[11px] text-muted-text truncate">
              {lead.propertyType} • {lead.locality}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <a
            href={`tel:${lead.phone}`}
            onClick={(e) => e.stopPropagation()}
            className="p-2 rounded-lg border border-border/80 bg-surface-subtle text-muted-text hover:text-ink min-h-[38px] min-w-[38px] flex items-center justify-center"
            title="Call Client"
          >
            <Phone className="w-3.5 h-3.5 text-gold" />
          </a>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onOpenWhatsApp?.(lead);
            }}
            className="p-2 rounded-lg border border-emerald-500/30 bg-emerald-500/10 text-emerald-400 min-h-[38px] min-w-[38px] flex items-center justify-center"
            title="WhatsApp"
          >
            <MessageSquare className="w-3.5 h-3.5 text-[#25D366]" />
          </button>
        </div>
      </div>

      <div className="flex items-center justify-between text-xs pt-1.5 border-t border-border/50">
        <div>
          <span className="font-serif font-bold text-gold tabular-nums text-sm">
            {formatCurrency(lead.budget, true, currency)}
          </span>
          <span className="text-[10px] text-muted-text font-mono block">
            {lead.source}
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <StageBadge stageId={lead.stage} size="sm" />
          <TemperatureBadge temperature={lead.temperature} />
        </div>
      </div>

      {/* SLA / Rotting Alert if active */}
      {(slaInfo.status !== 'contacted' || rottingInfo.isRotting) && (
        <div className="flex items-center gap-1.5 text-[10px] font-mono pt-1">
          {slaInfo.status !== 'contacted' && (
            <span
              className={cn(
                'px-1.5 py-0.5 rounded border',
                slaInfo.status === 'breached'
                  ? 'bg-rose-500/15 text-rose-400 border-rose-500/30'
                  : 'bg-amber-500/15 text-amber-400 border-amber-500/30'
              )}
            >
              SLA: {slaInfo.label}
            </span>
          )}
          {rottingInfo.isRotting && (
            <span className="px-1.5 py-0.5 rounded border bg-rose-500/15 text-rose-400 border-rose-500/30">
              Rotting ({rottingInfo.daysInactive}d)
            </span>
          )}
        </div>
      )}
    </div>
  );
});

export function Leads() {
  const {
    leads,
    filters,
    setFilters,
    resetFilters,
    deleteLeads,
    clearAllLeads,
  } = useLeadStore();
  const { followUps } = useFollowUpStore();
  const { currentUser, users } = useAuthStore();
  const {
    leadsViewMode,
    setLeadsViewMode,
    setQuickAddModalOpen,
    setGoogleSheetModalOpen,
    currency,
  } = useUiStore();
  const {
    isOwner,
    isManager,
    canViewAllLeads,
    canDeleteLead,
    canExportData,
    canImportData,
    isSalesExecutive,
  } = usePermission();
  const navigate = useNavigate();

  // Selected leads for bulk actions
  const [selectedLeadIds, setSelectedLeadIds] = useState<string[]>([]);
  const selectedLeadSet = useMemo(() => new Set(selectedLeadIds), [selectedLeadIds]);
  const userMap = useMemo(() => new Map(users.map((u) => [u.id, u])), [users]);

  // Instant responsive search with deferred value
  const [searchQuery, setSearchQuery] = useState(filters.search);
  const deferredSearch = useDeferredValue(searchQuery);

  // Drag and drop / stage transition state
  const [draggedLeadId, setDraggedLeadId] = useState<string | null>(null);
  const [stageModalLead, setStageModalLead] = useState<Lead | null>(null);
  const [stageModalTarget, setStageModalTarget] = useState<StageId | null>(null);

  // Active saved view
  const [activeSavedView, setActiveSavedView] = useState<string>('all');
  const [isCsvImportOpen, setIsCsvImportOpen] = useState<boolean>(false);
  const [whatsAppLead, setWhatsAppLead] = useState<Lead | null>(null);
  const [isWhatsAppOpen, setIsWhatsAppOpen] = useState<boolean>(false);

  // Smart Filter & Search computation - fast, typo-tolerant, phone & budget aware
  const userLookupMap = useMemo(() => new Map(users.map((u) => [u.id, u])), [users]);

  const filteredLeads = useMemo(() => {
    const q = (deferredSearch || '').trim();
    const matchedWithScore: Array<{ lead: Lead; score: number }> = [];

    for (const lead of leads) {
      if (!canViewAllLeads && lead.assignedTo !== currentUser.id) {
        continue;
      }

      let searchScore = 0;
      if (q) {
        const res = evaluateSmartLeadSearch(lead, q, userLookupMap);
        if (!res.matched) continue;
        searchScore = res.score;
      }

      // Presets
      if (activeSavedView === 'hot_this_week') {
        if (lead.temperature !== 'hot') continue;
      } else if (activeSavedView === 'untouched_3days' || activeSavedView === 'rotting') {
        if (!getLeadRottingInfo(lead).isRotting && daysSince(lead.lastActivityAt) < 3) continue;
      } else if (activeSavedView === 'sla_overdue') {
        if (!getLeadSlaInfo(lead).isBreached) continue;
      } else if (activeSavedView === 'sla_fast') {
        const sla = getLeadSlaInfo(lead);
        if (sla.status !== 'within_15m' && sla.status !== 'within_1h') continue;
      } else if (activeSavedView === 'site_visits') {
        if (lead.stage !== 'site_visit_scheduled' && lead.stage !== 'site_visit_done') continue;
      } else if (activeSavedView === 'high_value') {
        if (lead.budget < 10000000) continue; // >= 1 Crore
      } else if (activeSavedView === 'my_leads') {
        if (lead.assignedTo !== currentUser.id) continue;
      }

      if (filters.phase !== 'all' && lead.phase !== filters.phase) continue;
      if (filters.stage !== 'all' && lead.stage !== filters.stage) continue;
      if (filters.temperature !== 'all' && lead.temperature !== filters.temperature) continue;
      if (filters.source !== 'all' && lead.source !== filters.source) continue;
      if (filters.assignedTo !== 'all' && lead.assignedTo !== filters.assignedTo) continue;

      matchedWithScore.push({ lead, score: searchScore });
    }

    if (q) {
      matchedWithScore.sort((a, b) => b.score - a.score);
    }

    return matchedWithScore.map((item) => item.lead);
  }, [leads, deferredSearch, filters, activeSavedView, canViewAllLeads, currentUser.id, userLookupMap]);

  const totalFilteredValue = useMemo(
    () => filteredLeads.reduce((sum, l) => sum + (l.budget || 0), 0),
    [filteredLeads]
  );

  // Bulk select handlers
  const handleSelectAll = useCallback(() => {
    if (selectedLeadIds.length === filteredLeads.length) {
      setSelectedLeadIds([]);
    } else {
      setSelectedLeadIds(filteredLeads.map((l) => l.id));
    }
  }, [selectedLeadIds.length, filteredLeads]);

  const toggleSelectLead = useCallback((id: string) => {
    setSelectedLeadIds((prev) =>
      prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]
    );
  }, []);

  const handleNavigateToLead = useCallback((id: string) => {
    navigate(`/leads/${id}`);
  }, [navigate]);

  // Excel (.xlsx) export with all 16 columns
  const handleExportExcel = useCallback(() => {
    if (!canExportData) {
      toast.error('Sales executives are not permitted to download or export lead dossiers.');
      return;
    }
    const leadsToExport = selectedLeadIds.length > 0
      ? leads.filter((l) => selectedLeadIds.includes(l.id))
      : filteredLeads;

    exportLeadsToExcel(leadsToExport, followUps);
    toast.success(`Exported ${leadsToExport.length} leads to Excel (.xlsx) with 16 columns.`);
  }, [canExportData, selectedLeadIds, leads, filteredLeads, followUps]);

  // CSV export with all 16 columns
  const handleExportCSV = useCallback(() => {
    if (!canExportData) {
      toast.error('Sales executives are not permitted to download or export lead dossiers.');
      return;
    }
    const leadsToExport = selectedLeadIds.length > 0
      ? leads.filter((l) => selectedLeadIds.includes(l.id))
      : filteredLeads;

    exportLeadsToCsv(leadsToExport, followUps);
    toast.success(`Exported ${leadsToExport.length} leads to CSV with 16 columns.`);
  }, [canExportData, selectedLeadIds, leads, filteredLeads, followUps]);

  const handleClearAllLeads = useCallback(() => {
    if (!canDeleteLead) {
      toast.error('Sales executives are not permitted to remove leads.');
      return;
    }
    if (confirm('Are you sure you want to remove ALL leads from the system? This action cannot be undone.')) {
      clearAllLeads();
      setSelectedLeadIds([]);
      toast.success('All leads have been removed.');
    }
  }, [canDeleteLead, clearAllLeads]);

  const handleBulkDelete = useCallback(() => {
    if (!canDeleteLead) {
      toast.error('Sales executives are not permitted to delete leads.');
      return;
    }
    if (selectedLeadIds.length === 0) return;
    if (confirm(`Are you sure you want to delete ${selectedLeadIds.length} selected lead(s)?`)) {
      deleteLeads(selectedLeadIds);
      setSelectedLeadIds([]);
      toast.success(`Deleted ${selectedLeadIds.length} lead(s).`);
    }
  }, [canDeleteLead, selectedLeadIds, deleteLeads]);

  const handleDragStart = (leadId: string) => {
    setDraggedLeadId(leadId);
  };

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

  return (
    <div className="p-4 sm:p-6 lg:p-8 space-y-6 max-w-[1600px] mx-auto select-none">
      {/* 1. Header with Portfolio Valuation */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-border/80 pb-5">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="font-serif text-2xl sm:text-3xl font-bold text-ink tracking-tight">
              Bespoke Pipeline
            </h1>
            <span className="text-xs px-2.5 py-0.5 rounded-full bg-gold/10 text-gold border border-gold/30 font-mono font-bold">
              {filteredLeads.length} Mandates
            </span>
            <span className="text-xs font-serif font-bold text-gold-gradient tabular-nums hidden sm:inline">
              Valuation: {formatCurrency(totalFilteredValue, true, currency)}
            </span>
          </div>
          <p className="text-xs sm:text-sm text-muted-text mt-1">
            Tracking ultra-luxury residential & commercial architectural engagements from concept to delivery.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          {/* View Toggle */}
          <div className="flex items-center rounded-input border border-border bg-surface p-1 shadow-sm">
            <button
              onClick={() => setLeadsViewMode('list')}
              className={cn(
                'flex items-center gap-1.5 px-3 py-1.5 rounded-[8px] text-xs font-medium transition-all',
                leadsViewMode === 'list'
                  ? 'bg-ink text-gold border border-gold/40 shadow-xs font-semibold'
                  : 'text-muted-text hover:text-ink'
              )}
              title="Table View"
            >
              <List className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Table</span>
            </button>
            <button
              onClick={() => setLeadsViewMode('kanban')}
              className={cn(
                'flex items-center gap-1.5 px-3 py-1.5 rounded-[8px] text-xs font-medium transition-all',
                leadsViewMode === 'kanban'
                  ? 'bg-ink text-gold border border-gold/40 shadow-xs font-semibold'
                  : 'text-muted-text hover:text-ink'
              )}
              title="Kanban Runway"
            >
              <KanbanIcon className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Kanban</span>
            </button>
          </div>

          {canExportData && (
            <>
              <button
                onClick={handleExportExcel}
                className="flex items-center gap-1.5 px-3 py-2 rounded-input border border-emerald-500/40 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 text-xs font-semibold transition-all shadow-xs"
                title="Export leads to Excel (.xlsx) with 16 columns"
              >
                <FileSpreadsheet className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Excel (.xlsx)</span>
              </button>

              <button
                onClick={handleExportCSV}
                className="flex items-center gap-1.5 px-3 py-2 rounded-input border border-border hover:border-gold/40 bg-surface text-xs font-medium text-ink transition-colors shadow-sm"
                title="Export leads to CSV with 16 columns"
              >
                <Download className="w-3.5 h-3.5 text-gold" />
                <span className="hidden sm:inline">CSV</span>
              </button>
            </>
          )}

          {canImportData && (
            <button
              onClick={() => setIsCsvImportOpen(true)}
              className="flex items-center gap-1.5 px-3 py-2 rounded-input border border-border hover:border-gold/40 bg-surface text-xs font-medium text-ink transition-colors shadow-sm"
              title="Import Leads from Excel (.xlsx) or CSV"
            >
              <Upload className="w-3.5 h-3.5 text-gold" />
              <span className="hidden sm:inline">Import Excel / CSV</span>
            </button>
          )}

          {canDeleteLead && leads.length > 0 && (
            <button
              onClick={handleClearAllLeads}
              className="flex items-center gap-1.5 px-3 py-2 rounded-input border border-red-500/30 hover:border-red-500/60 bg-red-500/10 hover:bg-red-500/20 text-xs font-medium text-red-400 transition-colors shadow-sm"
              title="Remove All Leads"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Remove All</span>
            </button>
          )}

          <button
            onClick={() => setGoogleSheetModalOpen(true)}
            className="flex items-center gap-1.5 px-3 py-2 rounded-input border border-emerald-500/40 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 text-xs font-semibold transition-all shadow-xs"
            title="Google Sheet Live Sync & Webhook Console"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Google Sheet Live</span>
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
          </button>

          <button
            onClick={() => setQuickAddModalOpen(true)}
            className="btn-gold-luxe flex items-center gap-1.5 px-3.5 py-2 rounded-input text-xs font-bold shadow-gold-sm"
          >
            <Plus className="w-4 h-4 stroke-[2.5]" />
            <span>New VIP Lead</span>
          </button>
        </div>
      </div>

      {/* 2. Saved Filter Presets */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none text-xs">
        {[
          { id: 'all', label: 'All Inquiries' },
          { id: 'high_value', label: '💎 Penthouse & Villas (₹1Cr+)' },
          { id: 'hot_this_week', label: '🔥 Hot Priority', icon: Flame },
          { id: 'sla_fast', label: '⚡ Fast SLA (<1h)', icon: Clock },
          { id: 'sla_overdue', label: '🚨 SLA Overdue', icon: AlertCircle },
          { id: 'rotting', label: '⚠️ Stale / Neglected', icon: AlertCircle },
          { id: 'site_visits', label: '📐 Site Visits Pending' },
          { id: 'my_leads', label: '👤 My Mandates' },
        ].map((view) => (
          <button
            key={view.id}
            onClick={() => setActiveSavedView(view.id)}
            className={cn(
              'px-3.5 py-1.5 rounded-chip text-xs font-medium whitespace-nowrap transition-all border',
              activeSavedView === view.id
                ? 'bg-ink text-gold border-gold/50 shadow-gold-sm font-semibold'
                : 'bg-surface border-border text-muted-text hover:text-ink hover:bg-surface-subtle'
            )}
          >
            {view.label}
          </button>
        ))}
      </div>

      {/* 3. Smart Search & Filter Bar */}
      <div className="card-luxe p-3 space-y-2.5">
        <div className="flex flex-col md:flex-row items-center justify-between gap-3">
        <div className="relative w-full md:w-96">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-gold" />
          <input
            type="text"
            placeholder="Smart search: name, phone, locality, 3bhk, >40l, hot, consultant..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full h-9 pl-9 pr-8 rounded-input border border-border bg-surface text-xs text-ink placeholder:text-muted-text/60 focus:outline-none focus:border-gold"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-text hover:text-ink"
              title="Clear search"
              aria-label="Clear search"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full md:w-auto">
          {/* Phase Filter */}
          <select
            value={filters.phase}
            onChange={(e) => setFilters({ phase: e.target.value as any })}
            className="h-9 rounded-input border border-border bg-surface px-2.5 text-xs text-ink focus:outline-none focus:border-gold"
          >
            <option value="all">All Phases</option>
            {PIPELINE_PHASES.map((p) => (
              <option key={p.id} value={p.id}>
                Phase: {p.name}
              </option>
            ))}
          </select>

          {/* Temperature Filter */}
          <select
            value={filters.temperature}
            onChange={(e) => setFilters({ temperature: e.target.value as any })}
            className="h-9 rounded-input border border-border bg-surface px-2.5 text-xs text-ink focus:outline-none focus:border-gold"
          >
            <option value="all">All Intent Levels</option>
            <option value="hot">🔥 Hot VIP</option>
            <option value="warm">⚡ Warm</option>
            <option value="cold">❄️ Cold</option>
          </select>

          {/* Lead Type / Source Filter */}
          <select
            value={filters.source}
            onChange={(e) => setFilters({ source: e.target.value as any })}
            className="h-9 rounded-input border border-border bg-surface px-2.5 text-xs text-ink focus:outline-none focus:border-gold hidden sm:inline"
          >
            <option value="all">All Lead Types</option>
            <option value="Meta Ads">Meta Ads</option>
            <option value="Google Ads">Google Ads</option>
            <option value="Reference">Reference</option>
            <option value="Personal reference">Personal reference</option>
            <option value="BuyOut/Third-Party">BuyOut/Third-Party</option>
            <option value="Instagram">Instagram</option>
            <option value="Google">Google Search</option>
            <option value="Referral">Private Referral</option>
            <option value="Walk-in">Walk-in Studio</option>
            <option value="Architect Partner">Architect Partner</option>
          </select>

          {(searchQuery || filters.search || filters.phase !== 'all' || filters.temperature !== 'all' || filters.source !== 'all') && (
            <button
              onClick={() => {
                setSearchQuery('');
                resetFilters();
              }}
              className="text-xs text-gold hover:underline px-2 h-9"
            >
              Reset
            </button>
          )}
        </div>
        </div>

        {/* Smart Search Quick Queries */}
        <div className="flex items-center gap-1.5 flex-wrap text-[10px] pt-1 border-t border-border/40">
          <span className="text-muted-text font-mono uppercase tracking-wider mr-1">Smart Search:</span>
          {[
            { label: 'Hot Clients', q: 'hot' },
            { label: 'Budget ≥ ₹40L', q: '>=40l' },
            { label: '3 BHK', q: '3bhk' },
            { label: 'Site Visits', q: 'visit' },
            { label: 'Baner', q: 'baner' },
          ].map((preset) => (
            <button
              key={preset.q}
              type="button"
              onClick={() => setSearchQuery(preset.q)}
              className={cn(
                'px-2 py-0.5 rounded-full border font-mono transition-colors',
                searchQuery.toLowerCase().trim() === preset.q
                  ? 'bg-gold/15 border-gold/50 text-gold font-bold'
                  : 'border-border/70 text-muted-text hover:text-ink hover:border-gold/30'
              )}
            >
              {preset.label}
            </button>
          ))}
          {searchQuery.trim() && (
            <span className="ml-auto text-gold font-mono font-bold">
              {filteredLeads.length} match{filteredLeads.length === 1 ? '' : 'es'}
            </span>
          )}
        </div>
      </div>

      {/* Selected Leads Bulk Action Bar */}
      {selectedLeadIds.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-card bg-surface border border-gold/40 shadow-gold-sm animate-in fade-in slide-in-from-top-1 duration-200">
          <div className="flex items-center gap-2.5 text-xs font-semibold text-ink">
            <span className="w-2.5 h-2.5 rounded-full bg-gold animate-pulse" />
            <span>{selectedLeadIds.length} lead{selectedLeadIds.length > 1 ? 's' : ''} selected</span>
          </div>
          <div className="flex items-center gap-2">
            {canExportData && (
              <>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={handleExportExcel}
                  className="text-xs h-8 gap-1.5 text-emerald-400 border-emerald-500/40 hover:bg-emerald-500/10"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5" />
                  <span>Export Excel (.xlsx)</span>
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={handleExportCSV}
                  className="text-xs h-8 gap-1.5"
                >
                  <Download className="w-3.5 h-3.5 text-gold" />
                  <span>Export CSV</span>
                </Button>
              </>
            )}
            {canDeleteLead && (
              <Button
                size="sm"
                variant="secondary"
                onClick={handleBulkDelete}
                className="text-xs h-8 gap-1.5 text-red-400 border-red-500/30 hover:bg-red-500/10 hover:border-red-500/60"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Delete Selected ({selectedLeadIds.length})</span>
              </Button>
            )}
            <Button
              size="sm"
              variant="ghost"
              onClick={() => setSelectedLeadIds([])}
              className="text-xs h-8 text-muted-text hover:text-ink"
            >
              Cancel
            </Button>
          </div>
        </div>
      )}

      {/* 4. Table or Kanban Board */}
      {leadsViewMode === 'list' ? (
        <>
          {filteredLeads.length > 0 && (
            <div className="space-y-2.5 md:hidden">
              {filteredLeads.map((lead) => (
                <LeadMobileCard
                  key={lead.id}
                  lead={lead}
                  isSelected={selectedLeadSet.has(lead.id)}
                  assignee={userMap.get(lead.assignedTo)}
                  currency={currency}
                  onToggleSelect={toggleSelectLead}
                  onNavigate={handleNavigateToLead}
                  onOpenWhatsApp={(targetLead) => {
                    setWhatsAppLead(targetLead);
                    setIsWhatsAppOpen(true);
                  }}
                />
              ))}
            </div>
          )}

          {/* TABLE VIEW (Tablet & Desktop, or Empty State) */}
          <div className={cn('card-luxe overflow-hidden', filteredLeads.length > 0 && 'hidden md:block')}>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-border/80 bg-surface-subtle/60 text-[10px] uppercase font-mono tracking-wider text-muted-text font-semibold">
                    <th className="py-3 px-4 w-10 text-center">
                      <button onClick={handleSelectAll} className="p-1 hover:text-ink">
                        {selectedLeadIds.length === filteredLeads.length && filteredLeads.length > 0 ? (
                          <CheckSquare className="w-4 h-4 text-gold" />
                        ) : (
                          <Square className="w-4 h-4" />
                        )}
                      </button>
                    </th>
                    <th className="py-3 px-4">Mandate & Property</th>
                    <th className="py-3 px-4">Architectural Stage</th>
                    <th className="py-3 px-4">Capital Valuation</th>
                    <th className="py-3 px-4">Intent</th>
                    <th className="py-3 px-4 hidden md:table-cell">Channel</th>
                    <th className="py-3 px-4 hidden lg:table-cell">Principal/Designer</th>
                    <th className="py-3 px-4 text-right">Last Touch</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/60 text-xs">
                  {filteredLeads.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="py-16 text-center text-muted-text">
                        {leads.length === 0 ? (
                          <div className="max-w-md mx-auto space-y-3">
                            <div className="w-12 h-12 rounded-full bg-gold/10 border border-gold/30 flex items-center justify-center mx-auto text-gold">
                              <Sparkles className="w-6 h-6" />
                            </div>
                            <p className="text-base font-serif font-bold text-ink">No Leads in Pipeline</p>
                            <p className="text-xs text-muted-text">
                              All leads have been removed. Add new client mandates manually, import CSV, or connect your Google Sheet.
                            </p>
                            <div className="flex items-center justify-center gap-2 pt-2">
                              <Button
                                size="sm"
                                onClick={() => setQuickAddModalOpen(true)}
                                className="btn-gold-luxe text-xs"
                              >
                                <Plus className="w-3.5 h-3.5 mr-1" />
                                Add New VIP Lead
                              </Button>
                              <Button
                                size="sm"
                                variant="secondary"
                                onClick={() => setIsCsvImportOpen(true)}
                                className="text-xs"
                              >
                                <Upload className="w-3.5 h-3.5 mr-1" />
                                Import CSV
                              </Button>
                            </div>
                          </div>
                        ) : (
                          <>
                            <p className="text-sm font-medium font-serif">No mandates match current search criteria.</p>
                            <button
                              onClick={resetFilters}
                              className="mt-3 text-xs text-gold underline"
                            >
                              Reset Filters
                            </button>
                          </>
                        )}
                      </td>
                    </tr>
                  ) : (
                    filteredLeads.map((lead) => (
                      <LeadTableRow
                        key={lead.id}
                        lead={lead}
                        isSelected={selectedLeadSet.has(lead.id)}
                        assignee={userMap.get(lead.assignedTo)}
                        currency={currency}
                        onToggleSelect={toggleSelectLead}
                        onNavigate={handleNavigateToLead}
                        onOpenWhatsApp={(targetLead) => {
                          setWhatsAppLead(targetLead);
                          setIsWhatsAppOpen(true);
                        }}
                      />
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      ) : (
        // KANBAN RUNWAY VIEW
        <div className="flex gap-4 overflow-x-auto pb-6 scrollbar-thin pt-1">
          {STAGES.map((stage) => {
            const stageLeads = filteredLeads.filter((l) => l.stage === stage.id);
            const stageTotal = stageLeads.reduce((sum, l) => sum + (l.budget || 0), 0);

            return (
              <div
                key={stage.id}
                onDragOver={(e) => e.preventDefault()}
                onDrop={() => handleDropOnStage(stage.id)}
                className="w-80 shrink-0 flex flex-col rounded-card border border-border bg-surface-subtle/50 p-3.5 max-h-[75vh]"
              >
                {/* Column Header */}
                <div className="flex items-center justify-between pb-3 border-b border-border/80 mb-3">
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0 shadow-sm"
                      style={{ backgroundColor: stage.color }}
                    />
                    <h3 className="text-xs font-bold font-serif text-ink truncate">
                      {stage.name}
                    </h3>
                  </div>

                  <div className="flex items-center gap-2 text-[10px]">
                    <span className="px-2 py-0.5 rounded-full bg-surface border border-gold/30 font-mono font-bold text-gold">
                      {stageLeads.length}
                    </span>
                    <span className="font-serif font-bold text-ink tabular-nums">
                      {formatCurrency(stageTotal, true, currency)}
                    </span>
                  </div>
                </div>

                {/* Column Cards List */}
                <div className="flex-1 overflow-y-auto space-y-3 pr-1">
                  {stageLeads.length === 0 ? (
                    <div className="py-8 text-center text-muted-text/50 border border-dashed border-border/80 rounded-card text-[11px] font-mono">
                      Drop mandate here
                    </div>
                  ) : (
                    stageLeads.map((lead) => {
                      const daysInactive = daysSince(lead.lastActivityAt);
                      const isStale = daysInactive >= 3 && stage.phase !== 'special';
                      const assignee = users.find((u) => u.id === lead.assignedTo);
                      const cardScore = calculateLeadScore(lead);
                      const slaInfo = getLeadSlaInfo(lead);
                      const rottingInfo = getLeadRottingInfo(lead);

                      return (
                        <div
                          key={lead.id}
                          draggable
                          onDragStart={() => handleDragStart(lead.id)}
                          onClick={() => navigate(`/leads/${lead.id}`)}
                          className={cn(
                            'card-luxe p-3.5 space-y-2.5 cursor-grab active:cursor-grabbing hover:border-gold/60 transition-all shadow-subtle group relative overflow-hidden',
                            draggedLeadId === lead.id && 'opacity-40'
                          )}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex items-center gap-2 min-w-0">
                              <MonogramAvatar name={lead.name} stageId={lead.stage} size="sm" />
                              <div className="min-w-0">
                                <h4 className="text-xs font-bold font-serif text-ink truncate group-hover:text-gold transition-colors">
                                  {lead.name}
                                </h4>
                                <span className="text-[10px] text-muted-text font-mono">
                                  {lead.leadCode}
                                </span>
                              </div>
                            </div>
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setWhatsAppLead(lead);
                                  setIsWhatsAppOpen(true);
                                }}
                                title="Open WhatsApp Quick-Action"
                                className="p-1 rounded text-emerald-500 hover:bg-emerald-500/10 transition-colors"
                              >
                                <MessageSquare className="w-3.5 h-3.5 text-[#25D366]" />
                              </button>
                              <span
                                className="text-[9px] font-mono px-1.5 py-0.2 rounded font-bold border"
                                style={{
                                  backgroundColor: `${cardScore.badgeColor}15`,
                                  color: cardScore.badgeColor,
                                  borderColor: `${cardScore.badgeColor}35`,
                                }}
                                title={`Lead Score: ${cardScore.totalScore}/100`}
                              >
                                ★ {cardScore.totalScore}
                              </span>
                              <TemperatureBadge temperature={lead.temperature} showIcon={false} />
                            </div>
                          </div>

                          <div className="flex items-center justify-between text-xs pt-1.5 border-t border-border/60">
                            <span className="text-[11px] text-muted-text truncate">
                              {lead.propertyType} • {lead.locality.split(',')[0]}
                            </span>
                            <span className="font-serif font-bold text-gold-gradient tabular-nums">
                              {formatCurrency(lead.budget, true, currency)}
                            </span>
                          </div>

                          {/* SLA & Rotting Alert Badges in Kanban */}
                          <div className="flex flex-wrap items-center gap-1.5">
                            {slaInfo.status !== 'contacted' && (
                              <span className={cn('text-[8.5px] font-mono px-1.5 py-0.2 rounded border', slaInfo.badgeClass)}>
                                {slaInfo.label}
                              </span>
                            )}
                            {rottingInfo.isRotting && (
                              <span className={cn('text-[8.5px] font-mono px-1.5 py-0.2 rounded border', rottingInfo.badgeClass)}>
                                {rottingInfo.label}
                              </span>
                            )}
                          </div>

                          {lead.latestRemarkSummary && (
                            <p className="text-[10px] text-muted-text/80 truncate italic bg-surface px-2 py-1 rounded border border-border/50">
                              "{lead.latestRemarkSummary}"
                            </p>
                          )}

                          <PipelineRibbon currentStageId={lead.stage} size="compact" />

                          <div className="flex items-center justify-between pt-1 text-[10px] text-muted-text">
                            <div className="flex items-center gap-1.5">
                              <img
                                src={assignee?.avatar}
                                alt={assignee?.name}
                                className="w-4 h-4 rounded-full object-cover border border-border"
                              />
                              <span className="truncate max-w-[80px] font-medium">{assignee?.name.split(' ')[0]}</span>
                            </div>

                            <div className="flex items-center gap-1 font-mono">
                              <Clock className="w-3 h-3" />
                              <span className={cn(isStale && 'text-status-clay font-bold')}>
                                {daysInactive === 0 ? 'Today' : `${daysInactive}d`}
                              </span>
                            </div>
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
      )}

      {/* Stage Transition Modal */}
      <StageTransitionModal
        lead={stageModalLead}
        targetStageId={stageModalTarget}
        isOpen={!!stageModalLead && !!stageModalTarget}
        onClose={() => {
          setStageModalLead(null);
          setStageModalTarget(null);
        }}
      />

      {/* CSV / Excel Import Modal */}
      <CsvImportModal
        isOpen={isCsvImportOpen}
        onClose={() => setIsCsvImportOpen(false)}
      />

      {/* WhatsApp Modal with High-Conversion Templates */}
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
