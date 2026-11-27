import React from 'react';
import { cn, getInitials } from '@/lib/utils';
import { StageId } from '@/types';
import { getStageConfig } from '@/lib/pipeline';

interface MonogramAvatarProps {
  name: string;
  stageId?: StageId;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}

export const MonogramAvatar = React.memo(function MonogramAvatar({ name, stageId, size = 'md', className }: MonogramAvatarProps) {
  const initials = getInitials(name);
  const stageConfig = stageId ? getStageConfig(stageId) : null;

  const sizeClasses = {
    sm: 'w-7 h-7 text-[10px] rounded-[9px]',
    md: 'w-9 h-9 text-xs rounded-[11px]',
    lg: 'w-12 h-12 text-sm rounded-[14px]',
    xl: 'w-16 h-16 text-lg rounded-[16px]',
  };

  const stageColor = stageConfig ? stageConfig.color : '#D4AF37';

  return (
    <div
      className={cn(
        'relative inline-flex items-center justify-center font-serif font-bold tracking-wider transition-all duration-300 border select-none shrink-0 shadow-sm group-hover:scale-105',
        sizeClasses[size],
        className
      )}
      style={{
        backgroundColor: `${stageColor}18`,
        color: stageColor,
        borderColor: `${stageColor}40`,
        boxShadow: `0 2px 8px -2px ${stageColor}30`,
      }}
      title={`${name} • ${stageConfig?.name || ''}`}
    >
      <span className="relative z-10">{initials}</span>
      {/* Specular inner highlight */}
      <span className="absolute inset-0 rounded-[inherit] pointer-events-none shadow-[inset_0_1px_0_0_rgba(255,255,255,0.2)]" />
    </div>
  );
});
