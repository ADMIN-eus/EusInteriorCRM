import React from 'react';
import { useAuthStore } from '@/store/useAuthStore';
import { UserRole } from '@/types';
import { Shield, Users, UserCheck, Crown } from 'lucide-react';
import { cn } from '@/lib/utils';

export function RoleSwitcher() {
  const { currentUser } = useAuthStore();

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
