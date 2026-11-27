import React from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { LayoutDashboard, Kanban, Plus, CalendarCheck, Menu, FileText, LogOut } from 'lucide-react';
import { useUiStore } from '@/store/useUiStore';
import { useLeadStore } from '@/store/useLeadStore';
import { useFollowUpStore } from '@/store/useFollowUpStore';
import { usePermission } from '@/hooks/usePermission';
import { useAuthStore } from '@/store/useAuthStore';
import { cn } from '@/lib/utils';
import { isPast, parseISO } from 'date-fns';
import { toast } from 'sonner';

export function MobileBottomNav() {
  const navigate = useNavigate();
  const { setQuickAddModalOpen, setMobileMenuOpen } = useUiStore();
  const { isSalesOnly } = usePermission();
  const { logout } = useAuthStore();
  const leads = useLeadStore((s) => s.leads);
  const followUps = useFollowUpStore((s) => s.followUps);

  const activeLeadsCount = leads.filter((l) => l.stage !== 'lost' && l.stage !== 'post_handover').length;
  const overdueCount = followUps.filter(
    (f) => f.status === 'pending' && isPast(parseISO(`${f.dueDate}T${f.time || '23:59'}`))
  ).length;

  const handleLogout = () => {
    logout();
    toast.success('Signed out successfully');
    navigate('/login');
  };

  if (isSalesOnly) {
    return (
      <nav className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-surface/95 backdrop-blur-lg border-t border-border/80 select-none safe-area-bottom shadow-[0_-4px_16px_rgba(28,27,25,0.04)] print:hidden">
        <div className="flex items-center justify-around h-14 max-w-md mx-auto px-4">
          {/* 1. Leads */}
          <NavLink
            to="/leads"
            className={({ isActive }) =>
              cn(
                'flex flex-col items-center justify-center flex-1 h-full py-1 text-[10px] font-medium transition-all relative min-h-[44px]',
                isActive ? 'text-ink font-semibold' : 'text-muted-text hover:text-ink'
              )
            }
          >
            {({ isActive }) => (
              <>
                <div className="relative">
                  <Kanban className={cn('w-4 h-4 mb-0.5', isActive && 'text-bronze')} />
                  {activeLeadsCount > 0 && (
                    <span className="absolute -top-1 -right-2 text-[8px] px-1 rounded-full bg-surface border border-border text-muted-text">
                      {activeLeadsCount}
                    </span>
                  )}
                </div>
                <span>Leads</span>
                {isActive && <span className="w-1 h-1 rounded-full bg-bronze mt-0.5" />}
              </>
            )}
          </NavLink>

          {/* 2. Center FAB (Add Lead) */}
          <div className="flex items-center justify-center flex-1 h-full">
            <button
              onClick={() => setQuickAddModalOpen(true)}
              className="btn-gold-luxe flex items-center justify-center w-11 h-11 rounded-full shadow-gold-sm active:scale-95 transition-transform"
              title="Add VIP Lead"
              aria-label="Add New VIP Lead"
            >
              <Plus className="w-5 h-5 text-ink stroke-[2.5]" />
            </button>
          </div>

          {/* 3. BOQ & Quotations */}
          <NavLink
            to="/quotations"
            className={({ isActive }) =>
              cn(
                'flex flex-col items-center justify-center flex-1 h-full py-1 text-[10px] font-medium transition-all relative min-h-[44px]',
                isActive ? 'text-ink font-semibold' : 'text-muted-text hover:text-ink'
              )
            }
          >
            {({ isActive }) => (
              <>
                <FileText className={cn('w-4 h-4 mb-0.5', isActive && 'text-bronze')} />
                <span>BOQ Rates</span>
                {isActive && <span className="w-1 h-1 rounded-full bg-bronze mt-0.5" />}
              </>
            )}
          </NavLink>

          {/* 4. Sign Out */}
          <button
            onClick={handleLogout}
            className="flex flex-col items-center justify-center flex-1 h-full py-1 text-[10px] font-medium text-muted-text hover:text-status-clay transition-all min-h-[44px]"
            title="Sign Out"
          >
            <LogOut className="w-4 h-4 mb-0.5" />
            <span>Sign Out</span>
          </button>
        </div>
      </nav>
    );
  }

  return (
    <nav className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-surface/95 backdrop-blur-lg border-t border-border/80 select-none safe-area-bottom shadow-[0_-4px_16px_rgba(28,27,25,0.04)] print:hidden">
      <div className="flex items-center justify-around h-14 max-w-md mx-auto px-2">
        {/* 1. Home */}
        <NavLink
          to="/"
          className={({ isActive }) =>
            cn(
              'flex flex-col items-center justify-center flex-1 h-full py-1 text-[10px] font-medium transition-all min-h-[44px]',
              isActive ? 'text-ink font-semibold' : 'text-muted-text hover:text-ink'
            )
          }
        >
          {({ isActive }) => (
            <>
              <LayoutDashboard className={cn('w-4 h-4 mb-0.5', isActive && 'text-bronze')} />
              <span>Home</span>
              {isActive && <span className="w-1 h-1 rounded-full bg-bronze mt-0.5" />}
            </>
          )}
        </NavLink>

        {/* 2. Leads */}
        <NavLink
          to="/leads"
          className={({ isActive }) =>
            cn(
              'flex flex-col items-center justify-center flex-1 h-full py-1 text-[10px] font-medium transition-all relative min-h-[44px]',
              isActive ? 'text-ink font-semibold' : 'text-muted-text hover:text-ink'
            )
          }
        >
          {({ isActive }) => (
            <>
              <div className="relative">
                <Kanban className={cn('w-4 h-4 mb-0.5', isActive && 'text-bronze')} />
                {activeLeadsCount > 0 && (
                  <span className="absolute -top-1 -right-2 text-[8px] px-1 rounded-full bg-surface border border-border text-muted-text">
                    {activeLeadsCount}
                  </span>
                )}
              </div>
              <span>Leads</span>
              {isActive && <span className="w-1 h-1 rounded-full bg-bronze mt-0.5" />}
            </>
          )}
        </NavLink>

        {/* 3. Center FAB (Add Lead) */}
        <div className="flex items-center justify-center flex-1 h-full">
          <button
            onClick={() => setQuickAddModalOpen(true)}
            className="btn-gold-luxe flex items-center justify-center w-11 h-11 rounded-full shadow-gold-sm active:scale-95 transition-transform"
            title="Add VIP Lead"
            aria-label="Add New VIP Lead"
          >
            <Plus className="w-5 h-5 text-ink stroke-[2.5]" />
          </button>
        </div>

        {/* 4. Follow-ups */}
        <NavLink
          to="/followups"
          className={({ isActive }) =>
            cn(
              'flex flex-col items-center justify-center flex-1 h-full py-1 text-[10px] font-medium transition-all relative min-h-[44px]',
              isActive ? 'text-ink font-semibold' : 'text-muted-text hover:text-ink'
            )
          }
        >
          {({ isActive }) => (
            <>
              <div className="relative">
                <CalendarCheck className={cn('w-4 h-4 mb-0.5', isActive && 'text-bronze')} />
                {overdueCount > 0 && (
                  <span className="absolute -top-1 -right-2 w-2 h-2 rounded-full bg-status-clay" />
                )}
              </div>
              <span>Follow-ups</span>
              {isActive && <span className="w-1 h-1 rounded-full bg-bronze mt-0.5" />}
            </>
          )}
        </NavLink>

        {/* 5. Menu */}
        <button
          onClick={() => setMobileMenuOpen(true)}
          className="flex flex-col items-center justify-center flex-1 h-full py-1 text-[10px] font-medium text-muted-text hover:text-ink transition-all min-h-[44px]"
          aria-label="Open Navigation Menu"
        >
          <Menu className="w-4 h-4 mb-0.5" />
          <span>Menu</span>
        </button>
      </div>
    </nav>
  );
}
