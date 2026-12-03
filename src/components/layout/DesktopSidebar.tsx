import React from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Kanban,
  CalendarCheck,
  Calendar,
  FileText,
  Briefcase,
  Users,
  BarChart3,
  PieChart,
  Settings,
  ShieldAlert,
  Plus,
  Moon,
  Sun,
  ChevronLeft,
  ChevronRight,
  Search,
  Sparkles,
  LogOut,
} from 'lucide-react';
import { useAuthStore } from '@/store/useAuthStore';
import { useUiStore } from '@/store/useUiStore';
import { usePermission } from '@/hooks/usePermission';
import { useLeadStore } from '@/store/useLeadStore';
import { useFollowUpStore } from '@/store/useFollowUpStore';
import { RoleSwitcher } from './RoleSwitcher';
import { cn } from '@/lib/utils';
import { isPast, parseISO } from 'date-fns';
import { toast } from 'sonner';

export function DesktopSidebar() {
  const navigate = useNavigate();
  const { currentUser, logout } = useAuthStore();
  const {
    sidebarCollapsed,
    toggleSidebar,
    theme,
    setTheme,
    currency,
    setQuickAddModalOpen,
    setCommandPaletteOpen,
  } = useUiStore();
  const {
    isAdmin,
    canViewReports,
    canManageTeam,
    canAccessDashboard,
    canAccessFollowups,
    canAccessCalendar,
    canAccessProjects,
    canAccessSettings,
    isSalesOnly,
  } = usePermission();
  const leads = useLeadStore((s) => s.leads);
  const followUps = useFollowUpStore((s) => s.followUps);

  const activeLeadsCount = leads.filter((l) => l.stage !== 'lost' && l.stage !== 'post_handover').length;
  const overdueFollowupsCount = followUps.filter(
    (f) => f.status === 'pending' && isPast(parseISO(`${f.dueDate}T${f.time || '23:59'}`))
  ).length;

  const handleLogout = () => {
    logout();
    toast.success('Signed out successfully', {
      description: 'You have exited the EUS Interior portal.',
    });
    navigate('/login');
  };

  // Sales persons are strictly restricted to Leads and BOQ Quotations only
  const navItems = isSalesOnly
    ? [
        {
          to: '/leads',
          label: 'Bespoke Pipeline',
          icon: Kanban,
          badge: activeLeadsCount,
          badgeVariant: 'gold',
        },
        {
          to: '/quotations',
          label: 'Estimates & BOQ',
          icon: FileText,
          badge: null,
        },
      ]
    : [
        ...(canAccessDashboard
          ? [
              {
                to: '/',
                label: 'Executive Command',
                icon: LayoutDashboard,
                badge: null,
              },
            ]
          : []),
        {
          to: '/leads',
          label: 'Bespoke Pipeline',
          icon: Kanban,
          badge: activeLeadsCount,
          badgeVariant: 'gold',
        },
        ...(canAccessFollowups
          ? [
              {
                to: '/followups',
                label: 'VIP Follow-ups',
                icon: CalendarCheck,
                badge: overdueFollowupsCount > 0 ? `${overdueFollowupsCount} Due` : null,
                badgeVariant: overdueFollowupsCount > 0 ? 'clay' : 'secondary',
              },
            ]
          : []),
        ...(canAccessCalendar
          ? [
              {
                to: '/calendar',
                label: 'Site & Studio Agenda',
                icon: Calendar,
                badge: null,
              },
            ]
          : []),
        {
          to: '/quotations',
          label: 'Estimates & BOQ',
          icon: FileText,
          badge: null,
        },
        ...(canAccessProjects
          ? [
              {
                to: '/projects',
                label: 'Project Execution',
                icon: Briefcase,
                badge: null,
              },
            ]
          : []),
        ...(canManageTeam
          ? [
              {
                to: '/team',
                label: 'Architects & Targets',
                icon: Users,
                badge: null,
              },
            ]
          : []),
        ...(canViewReports
          ? [
              {
                to: '/reports',
                label: 'Capital & Funnel',
                icon: BarChart3,
                badge: null,
              },
            ]
          : []),
        ...(isAdmin
          ? [
              {
                to: '/lead-analytics',
                label: 'Lead Performance',
                icon: PieChart,
                badge: 'Admin',
                badgeVariant: 'gold',
              },
            ]
          : []),
        ...(canAccessSettings
          ? [
              {
                to: '/settings',
                label: 'CRM Settings',
                icon: Settings,
                badge: null,
              },
            ]
          : []),
        ...(isAdmin
          ? [
              {
                to: '/audit-logs',
                label: 'System Audit Logs',
                icon: ShieldAlert,
                badge: 'Admin',
                badgeVariant: 'gold',
              },
            ]
          : []),
      ];

  return (
    <aside
      className={cn(
        'hidden md:flex flex-col border-r border-border bg-surface h-screen sticky top-0 transition-all duration-300 z-40 select-none shadow-[2px_0_24px_rgba(0,0,0,0.04)] print:hidden',
        sidebarCollapsed ? 'w-20' : 'w-64'
      )}
    >
      {/* Brand Header with EUS Interior Official Monogram Logo */}
      <div className="h-20 flex items-center justify-between px-4 border-b border-border/80 relative">
        {!sidebarCollapsed ? (
          <div className="flex items-center gap-3 overflow-hidden">
            <div className="w-10 h-10 rounded-xl bg-ink/5 dark:bg-ink border border-gold/30 flex items-center justify-center shadow-gold-sm shrink-0 relative overflow-hidden group p-1">
              <img
                src="/logo.png"
                alt="EUS Interior Logo"
                className="w-full h-full object-contain"
              />
            </div>
            <div className="flex flex-col">
              <span className="font-serif font-bold text-base tracking-tight text-ink uppercase flex items-center gap-1.5">
                <span>EUS Interior</span>
              </span>
              <span className="text-[9px] tracking-[0.2em] uppercase text-gold font-mono font-semibold">
                Interior Design CRM
              </span>
            </div>
          </div>
        ) : (
          <div className="w-10 h-10 mx-auto rounded-xl bg-ink/5 dark:bg-ink border border-gold/30 flex items-center justify-center shadow-gold-sm p-1">
            <img
              src="/logo.png"
              alt="EUS Interior Logo"
              className="w-full h-full object-contain"
            />
          </div>
        )}

        <button
          onClick={toggleSidebar}
          className={cn(
            'p-1.5 rounded-input text-muted-text hover:text-ink hover:bg-surface-subtle border border-transparent hover:border-border transition-colors',
            sidebarCollapsed && 'hidden'
          )}
          title="Toggle Sidebar"
          aria-label="Toggle Sidebar"
        >
          <ChevronLeft className="w-4 h-4" />
        </button>
      </div>

      {/* Primary Action Button: Add Lead */}
      <div className="p-3">
        <button
          onClick={() => setQuickAddModalOpen(true)}
          className={cn(
            'btn-gold-luxe w-full flex items-center justify-center gap-2 py-2.5 px-3 rounded-input text-xs font-semibold tracking-wide shadow-gold-sm transition-all active:scale-[0.98]',
            sidebarCollapsed && 'px-0'
          )}
          title="Add New VIP Lead"
        >
          <Plus className="w-4 h-4 text-ink stroke-[2.5]" />
          {!sidebarCollapsed && <span>New VIP Lead</span>}
        </button>
      </div>

      {/* Navigation List */}
      <nav className="flex-1 px-3 py-2 space-y-1 overflow-y-auto">
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                cn(
                  'flex items-center justify-between px-3 py-2.5 rounded-input text-xs font-medium transition-all group relative',
                  isActive
                    ? 'bg-surface-subtle text-ink font-semibold border border-gold/40 shadow-sm'
                    : 'text-muted-text hover:text-ink hover:bg-surface-subtle/70'
                )
              }
              title={sidebarCollapsed ? item.label : undefined}
            >
              {({ isActive }) => (
                <>
                  {isActive && (
                    <span className="absolute left-0 top-1.5 bottom-1.5 w-1 rounded-r-full bg-gold shadow-gold-sm" />
                  )}
                  <div className="flex items-center gap-3 min-w-0">
                    <Icon
                      className={cn(
                        'w-4 h-4 shrink-0 transition-transform group-hover:scale-110',
                        isActive ? 'text-gold' : 'text-muted-text group-hover:text-ink'
                      )}
                    />
                    {!sidebarCollapsed && <span className="truncate">{item.label}</span>}
                  </div>

                  {!sidebarCollapsed && item.badge && (
                    <span
                      className={cn(
                        'text-[10px] px-2 py-0.5 rounded-full font-mono font-medium',
                        item.badgeVariant === 'clay'
                          ? 'bg-status-clay/15 text-status-clay border border-status-clay/30'
                          : 'bg-gold/10 text-gold border border-gold/30'
                      )}
                    >
                      {item.badge}
                    </span>
                  )}
                </>
              )}
            </NavLink>
          );
        })}
      </nav>

      {/* Footer User & Role Controls */}
      <div className="p-3 border-t border-border/80 flex flex-col gap-2 bg-surface">
        {!sidebarCollapsed && (
          <div className="flex items-center justify-between px-1">
            <span className="text-[9px] uppercase tracking-widest text-muted-text font-mono font-semibold">
              Principal Persona
            </span>
            <button
              onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
              className="p-1 rounded text-muted-text hover:text-ink transition-colors"
              title="Toggle Theme"
              aria-label="Toggle Theme"
            >
              {theme === 'dark' ? <Sun className="w-3.5 h-3.5 text-gold" /> : <Moon className="w-3.5 h-3.5" />}
            </button>
          </div>
        )}

        <div className={cn('flex items-center gap-2', sidebarCollapsed ? 'justify-center' : 'justify-between')}>
          {!sidebarCollapsed ? (
            <RoleSwitcher />
          ) : (
            <button
              onClick={toggleSidebar}
              className="p-2 rounded-input border border-border bg-surface hover:bg-surface-subtle text-muted-text hover:text-ink"
              title="Expand Sidebar"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          )}
        </div>

        {!sidebarCollapsed && (
          <button
            onClick={handleLogout}
            className="flex items-center justify-center gap-2 w-full px-2.5 py-1.5 rounded-input text-[11px] font-medium text-muted-text hover:text-status-clay hover:bg-status-clay/10 transition-colors border border-border/60 hover:border-status-clay/20 mt-1"
            title="Sign out of EUS Interior Studio"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign Out</span>
          </button>
        )}
      </div>
    </aside>
  );
}
