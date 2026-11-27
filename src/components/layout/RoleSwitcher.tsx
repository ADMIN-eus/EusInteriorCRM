import React from 'react';
import { useAuthStore } from '@/store/useAuthStore';
import { UserRole } from '@/types';
import { Shield, Users, UserCheck, ChevronDown, Check, Crown } from 'lucide-react';
import { cn } from '@/lib/utils';

export function RoleSwitcher() {
  const { currentUser, users, setCurrentUser } = useAuthStore();
  const [isOpen, setIsOpen] = React.useState(false);
  const dropdownRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const roleColors: Record<UserRole, { bg: string; text: string; label: string; icon: any }> = {
    owner: {
      bg: 'bg-amber-500/20 border-amber-400/50',
      text: 'text-amber-300 font-semibold',
      label: 'Owner',
      icon: Crown,
    },
    admin: {
      bg: 'bg-gold/15 border-gold/40',
      text: 'text-gold font-medium',
      label: 'Admin',
      icon: Shield,
    },
    manager: {
      bg: 'bg-status-slate/15 border-status-slate/30',
      text: 'text-status-slate font-medium',
      label: 'Manager',
      icon: Users,
    },
    sales_executive: {
      bg: 'bg-status-sage/15 border-status-sage/30',
      text: 'text-status-sage font-medium',
      label: 'Business Dev',
      icon: UserCheck,
    },
    designer: {
      bg: 'bg-indigo-500/15 border-indigo-500/30',
      text: 'text-indigo-400 font-medium',
      label: 'Designer',
      icon: UserCheck,
    },
  };

  const currentRoleConfig = roleColors[currentUser.role] || roleColors.sales_executive;
  const RoleIcon = currentRoleConfig.icon;
  const isAdmin = currentUser.role === 'admin' || currentUser.role === 'owner';

  // Non-admin members see only their static profile badge; they cannot see or access the switcher
  if (!isAdmin) {
    return (
      <div className="flex items-center gap-2 px-2.5 py-1.5 rounded-input border border-border bg-surface/80 text-xs shadow-xs">
        <span
          className={cn(
            'inline-flex items-center gap-1 px-1.5 py-0.5 rounded-chip text-[10px] border',
            currentRoleConfig.bg,
            currentRoleConfig.text
          )}
        >
          <RoleIcon className="w-2.5 h-2.5" />
          <span>{currentRoleConfig.label}</span>
        </span>
        <span className="font-medium text-ink truncate max-w-[120px] text-xs">
          {currentUser.name}
        </span>
      </div>
    );
  }

  return (
    <div className="relative inline-block text-left" ref={dropdownRef}>
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center gap-2 px-2.5 py-1.5 rounded-input border border-border bg-surface hover:bg-surface-subtle transition-luxury text-xs shadow-sm focus:outline-none focus:ring-1 focus:ring-bronze"
        title="Switch Demo Role"
        aria-label="Switch User Role"
      >
        <span
          className={cn(
            'inline-flex items-center gap-1 px-1.5 py-0.5 rounded-chip text-[10px] border',
            currentRoleConfig.bg,
            currentRoleConfig.text
          )}
        >
          <RoleIcon className="w-2.5 h-2.5" />
          <span>{currentRoleConfig.label}</span>
        </span>
        <span className="font-medium text-ink truncate max-w-[110px] hidden sm:inline">
          {currentUser.name}
        </span>
        <ChevronDown className={cn('w-3.5 h-3.5 text-muted-text transition-transform', isOpen && 'rotate-180')} />
      </button>

      {isOpen && (
        <div className="absolute right-0 mt-1.5 w-64 rounded-card border border-border bg-surface p-1.5 shadow-elevated z-50 animate-in fade-in-50 zoom-in-95">
          <div className="px-2.5 py-1.5 border-b border-border/60 mb-1">
            <p className="text-[10px] uppercase font-semibold tracking-wider text-muted-text">
              Demo Role Persona
            </p>
            <p className="text-xs text-muted-text mt-0.5">
              Switching updates UI permissions instantly.
            </p>
          </div>

          <div className="space-y-0.5">
            {users.map((user) => {
              const isSelected = user.id === currentUser.id;
              const rConfig = roleColors[user.role] || roleColors.sales_executive;
              const ItemIcon = rConfig.icon;
              const isInactive = user.status === 'inactive';

              return (
                <button
                  key={user.id}
                  onClick={() => {
                    setCurrentUser(user);
                    setIsOpen(false);
                  }}
                  className={cn(
                    'w-full flex items-center justify-between px-2.5 py-2 rounded-input text-left text-xs transition-colors hover:bg-surface-subtle',
                    isSelected && 'bg-bronze/10 font-medium text-ink',
                    isInactive && 'opacity-60'
                  )}
                >
                  <div className="flex items-center gap-2.5">
                    <img
                      src={user.avatar}
                      alt={user.name}
                      className="w-7 h-7 rounded-full object-cover border border-border/80"
                    />
                    <div>
                      <div className="flex items-center gap-1.5">
                        <span className="font-medium">{user.name}</span>
                        <span
                          className={cn(
                            'text-[9px] px-1.5 py-0.2 rounded border font-sans',
                            rConfig.bg,
                            rConfig.text
                          )}
                        >
                          {rConfig.label}
                        </span>
                        {isInactive && (
                          <span className="text-[8px] px-1 py-0.2 rounded bg-status-rust/10 text-status-rust border border-status-rust/20">
                            Suspended
                          </span>
                        )}
                      </div>
                      <p className="text-[10px] text-muted-text truncate">{user.title}</p>
                    </div>
                  </div>
                  {isSelected && <Check className="w-3.5 h-3.5 text-bronze shrink-0" />}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
