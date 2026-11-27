import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useUiStore } from '@/store/useUiStore';
import { useLeadStore } from '@/store/useLeadStore';
import { usePermission } from '@/hooks/usePermission';
import { formatINR } from '@/lib/utils';
import {
  Search,
  Plus,
  LayoutDashboard,
  Kanban,
  CalendarCheck,
  Calendar,
  FileText,
  Briefcase,
  Users,
  BarChart3,
  Settings,
  ArrowRight,
  Flame,
} from 'lucide-react';
import { MonogramAvatar } from '../leads/MonogramAvatar';

export function CommandPalette() {
  const { commandPaletteOpen, setCommandPaletteOpen, setQuickAddModalOpen } = useUiStore();
  const leads = useLeadStore((s) => s.leads);
  const {
    isAdmin,
    canAccessDashboard,
    canAccessProjects,
    canAccessCalendar,
    canAccessFollowups,
    canViewReports,
  } = usePermission();
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);

  // Global keyboard shortcut listeners (⌘K, Ctrl+K, /, N)
  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandPaletteOpen(!commandPaletteOpen);
      } else if (e.key === 'Escape' && commandPaletteOpen) {
        setCommandPaletteOpen(false);
      } else if (e.key === '/' && !commandPaletteOpen && document.activeElement?.tagName !== 'INPUT' && document.activeElement?.tagName !== 'TEXTAREA') {
        e.preventDefault();
        setCommandPaletteOpen(true);
      } else if ((e.key === 'n' || e.key === 'N') && !commandPaletteOpen && document.activeElement?.tagName !== 'INPUT' && document.activeElement?.tagName !== 'TEXTAREA') {
        e.preventDefault();
        setQuickAddModalOpen(true);
      }
    }

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [commandPaletteOpen, setCommandPaletteOpen, setQuickAddModalOpen]);

  if (!commandPaletteOpen) return null;

  const quickNav = [
    ...(canAccessDashboard ? [{ label: 'Go to Dashboard', icon: LayoutDashboard, path: '/' }] : []),
    { label: 'View Pipeline & Leads', icon: Kanban, path: '/leads' },
    ...(canAccessFollowups ? [{ label: 'View Follow-ups', icon: CalendarCheck, path: '/followups' }] : []),
    ...(canAccessCalendar ? [{ label: 'Site Visits Calendar', icon: Calendar, path: '/calendar' }] : []),
    { label: 'Quotations Builder', icon: FileText, path: '/quotations' },
    ...(canAccessProjects ? [{ label: 'Project Pipeline', icon: Briefcase, path: '/projects' }] : []),
    ...(canViewReports ? [{ label: 'Studio Reports', icon: BarChart3, path: '/reports' }] : []),
    ...(isAdmin ? [{ label: 'Team & User Access', icon: Users, path: '/team' }] : []),
    ...(isAdmin ? [{ label: 'Studio Settings', icon: Settings, path: '/settings' }] : []),
  ];

  const filteredLeads = query.trim()
    ? leads
        .filter(
          (l) =>
            l.name.toLowerCase().includes(query.toLowerCase()) ||
            l.phone.includes(query) ||
            l.locality.toLowerCase().includes(query.toLowerCase()) ||
            l.leadCode.toLowerCase().includes(query.toLowerCase())
        )
        .slice(0, 5)
    : [];

  const handleSelectNav = (path: string) => {
    setCommandPaletteOpen(false);
    navigate(path);
  };

  const handleSelectLead = (id: string) => {
    setCommandPaletteOpen(false);
    navigate(`/leads/${id}`);
  };

  const handleOpenAddLead = () => {
    setCommandPaletteOpen(false);
    setQuickAddModalOpen(true);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center pt-16 sm:pt-24 px-4">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/40 backdrop-blur-sm animate-in fade-in"
        onClick={() => setCommandPaletteOpen(false)}
      />

      {/* Palette Modal */}
      <div className="relative w-full max-w-lg bg-surface border border-border rounded-card shadow-elevated overflow-hidden animate-in zoom-in-95 duration-150">
        <div className="flex items-center px-4 py-3 border-b border-border/80">
          <Search className="w-4 h-4 text-muted-text mr-3 shrink-0" />
          <input
            type="text"
            placeholder="Type a lead name, locality, or command..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            autoFocus
            className="w-full bg-transparent text-ink placeholder:text-muted-text/60 text-sm focus:outline-none"
          />
          <kbd className="px-1.5 py-0.5 rounded bg-surface-subtle border border-border text-[10px] font-mono text-muted-text">
            ESC
          </kbd>
        </div>

        <div className="max-h-[60vh] overflow-y-auto p-2 space-y-4">
          {/* Quick Action */}
          <div>
            <div className="px-2 pb-1 text-[10px] uppercase font-semibold tracking-wider text-muted-text">
              Quick Actions
            </div>
            <button
              onClick={handleOpenAddLead}
              className="w-full flex items-center justify-between px-3 py-2 rounded-input text-xs font-medium hover:bg-surface-subtle text-ink transition-colors group"
            >
              <div className="flex items-center gap-2.5">
                <div className="p-1.5 rounded-md bg-bronze/10 text-bronze">
                  <Plus className="w-3.5 h-3.5" />
                </div>
                <span>Create New Lead</span>
              </div>
              <span className="text-[10px] font-mono text-muted-text">N</span>
            </button>
          </div>

          {/* Lead Matches */}
          {filteredLeads.length > 0 && (
            <div>
              <div className="px-2 pb-1 text-[10px] uppercase font-semibold tracking-wider text-muted-text">
                Matched Leads
              </div>
              <div className="space-y-0.5">
                {filteredLeads.map((lead) => (
                  <button
                    key={lead.id}
                    onClick={() => handleSelectLead(lead.id)}
                    className="w-full flex items-center justify-between px-3 py-2 rounded-input text-xs hover:bg-surface-subtle text-ink transition-colors"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <MonogramAvatar name={lead.name} stageId={lead.stage} size="sm" />
                      <div className="text-left truncate">
                        <div className="flex items-center gap-1.5">
                          <span className="font-medium truncate">{lead.name}</span>
                          <span className="text-[10px] text-muted-text font-mono">
                            {lead.leadCode}
                          </span>
                        </div>
                        <p className="text-[10px] text-muted-text truncate">
                          {lead.locality} • {formatINR(lead.budget, true)}
                        </p>
                      </div>
                    </div>
                    <ArrowRight className="w-3.5 h-3.5 text-muted-text shrink-0" />
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Navigation Links */}
          <div>
            <div className="px-2 pb-1 text-[10px] uppercase font-semibold tracking-wider text-muted-text">
              Navigation
            </div>
            <div className="grid grid-cols-2 gap-1">
              {quickNav.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.path}
                    onClick={() => handleSelectNav(item.path)}
                    className="flex items-center gap-2 px-3 py-2 rounded-input text-xs text-left hover:bg-surface-subtle text-ink transition-colors"
                  >
                    <Icon className="w-3.5 h-3.5 text-bronze shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <div className="px-4 py-2 bg-surface-subtle/50 border-t border-border/80 text-[10px] text-muted-text flex items-center justify-between">
          <span>Tip: Press <strong>N</strong> anywhere to add a lead</span>
          <span>EUS Interior Pipeline CRM</span>
        </div>
      </div>
    </div>
  );
}
