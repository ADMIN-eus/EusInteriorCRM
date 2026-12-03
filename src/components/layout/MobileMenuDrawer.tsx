import React from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import {
  Calendar,
  FileText,
  Briefcase,
  Users,
  BarChart3,
  PieChart,
  Settings,
  X,
  Moon,
  Sun,
  RotateCcw,
  Shield,
  ShieldAlert,
  LogOut,
  Kanban,
} from 'lucide-react';
import { useUiStore } from '@/store/useUiStore';
import { useAuthStore } from '@/store/useAuthStore';
import { usePermission } from '@/hooks/usePermission';
import { useLeadStore } from '@/store/useLeadStore';
import { useFollowUpStore } from '@/store/useFollowUpStore';
import { useQuotationStore } from '@/store/useQuotationStore';
import { useProjectStore } from '@/store/useProjectStore';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';

export function MobileMenuDrawer() {
  const navigate = useNavigate();
  const { mobileMenuOpen, setMobileMenuOpen, theme, setTheme } = useUiStore();
  const { currentUser, logout } = useAuthStore();
  const { isAdmin, canAccessProjects, canAccessCalendar, canViewReports, isSalesOnly } = usePermission();

  if (!mobileMenuOpen) return null;

  const handleLogout = () => {
    logout();
    setMobileMenuOpen(false);
    toast.success('Signed out successfully');
    navigate('/login');
  };

  const handleResetData = () => {
    useLeadStore.getState().resetData();
    useFollowUpStore.getState().resetData();
    useQuotationStore.getState().resetData();
    useProjectStore.getState().resetData();
    useAuthStore.getState().resetUsers();
    setMobileMenuOpen(false);
    toast.success('Demo data restored to original seed state');
  };

  const menuItems = isSalesOnly
    ? [
        { to: '/leads', label: 'Bespoke Leads Pipeline', icon: Kanban },
        { to: '/quotations', label: 'Estimates & Master BOQ', icon: FileText },
      ]
    : [
        ...(canAccessCalendar ? [{ to: '/calendar', label: 'Calendar & Visits', icon: Calendar }] : []),
        { to: '/quotations', label: 'Quotations & Estimates', icon: FileText },
        ...(canAccessProjects ? [{ to: '/projects', label: 'Active Projects', icon: Briefcase }] : []),
        ...(canViewReports ? [{ to: '/reports', label: 'Reports & Analytics', icon: BarChart3 }] : []),
        ...(isAdmin ? [{ to: '/lead-analytics', label: 'Lead Performance (Admin)', icon: PieChart }] : []),
        ...(isAdmin ? [{ to: '/team', label: 'Team & User Access', icon: Users }] : []),
        ...(isAdmin ? [{ to: '/settings', label: 'CRM Settings', icon: Settings }] : []),
        ...(isAdmin ? [{ to: '/audit-logs', label: 'System Audit Logs', icon: ShieldAlert }] : []),
      ];

  return (
    <div className="md:hidden fixed inset-0 z-50 flex flex-col justify-end">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/40 backdrop-blur-sm animate-in fade-in"
        onClick={() => setMobileMenuOpen(false)}
      />

      {/* Drawer Content */}
      <div className="relative w-full bg-surface border-t border-border rounded-t-card p-5 max-h-[85vh] overflow-y-auto animate-in slide-in-from-bottom duration-200 shadow-elevated">
        <div className="w-10 h-1 bg-border rounded-full mx-auto mb-4" />

        <div className="flex items-center justify-between pb-3 border-b border-border/80 mb-3">
          <div className="flex items-center gap-2.5">
            <img
              src={currentUser.avatar}
              alt={currentUser.name}
              className="w-9 h-9 rounded-full object-cover border border-border"
            />
            <div>
              <p className="text-sm font-semibold text-ink">{currentUser.name}</p>
              <div className="flex items-center gap-1.5">
                <span className="text-[10px] text-muted-text">{currentUser.title}</span>
                <span className="text-[9px] uppercase tracking-wider px-1.5 rounded bg-bronze/10 text-bronze font-mono">
                  {currentUser.role}
                </span>
              </div>
            </div>
          </div>

          <button
            onClick={() => setMobileMenuOpen(false)}
            className="p-2 rounded-input text-muted-text hover:text-ink"
            aria-label="Close Menu"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="space-y-1 mb-4">
          {menuItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                onClick={() => setMobileMenuOpen(false)}
                className={({ isActive }) =>
                  cn(
                    'flex items-center gap-3 px-3.5 py-2.5 rounded-input text-sm font-medium transition-colors',
                    isActive ? 'bg-surface-subtle text-ink font-semibold' : 'text-muted-text hover:text-ink'
                  )
                }
              >
                <Icon className="w-4 h-4 text-bronze" />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </div>

        {/* Mobile Sign Out Button */}
        <div className="pt-2 pb-3">
          <button
            onClick={handleLogout}
            className="w-full flex items-center justify-center gap-2 py-2.5 px-3 rounded-input border border-status-clay/30 bg-status-clay/10 text-status-clay text-xs font-semibold hover:bg-status-clay/20 transition-colors"
          >
            <LogOut className="w-4 h-4" />
            <span>Sign Out of Portal</span>
          </button>
        </div>

        <div className="pt-3 border-t border-border/80 flex items-center justify-between">
          <button
            onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
            className="flex items-center gap-2 px-3 py-2 rounded-input border border-border text-xs text-ink hover:bg-surface-subtle"
          >
            {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            <span>{theme === 'dark' ? 'Light Theme' : 'Dark Theme'}</span>
          </button>

          {isAdmin && (
            <button
              onClick={handleResetData}
              className="flex items-center gap-1.5 px-3 py-2 rounded-input text-xs text-status-clay hover:bg-status-clay/10"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset Demo Data</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
