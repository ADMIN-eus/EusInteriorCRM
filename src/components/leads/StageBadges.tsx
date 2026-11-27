import React from 'react';
import { LeadTemperature, StageId } from '@/types';
import { getStageConfig } from '@/lib/pipeline';
import { cn } from '@/lib/utils';
import { Flame, Sun, Snowflake, Sparkles } from 'lucide-react';

interface TemperatureBadgeProps {
  temperature: LeadTemperature;
  showIcon?: boolean;
  className?: string;
}

export const TemperatureBadge = React.memo(function TemperatureBadge({ temperature, showIcon = true, className }: TemperatureBadgeProps) {
  const configs = {
    hot: {
      label: 'VIP Hot',
      icon: Flame,
      style: 'bg-status-clay/15 text-status-clay border-status-clay/30 shadow-[0_0_10px_-2px_rgba(244,63,94,0.3)] font-semibold',
      dotStyle: 'bg-status-clay animate-pulse',
    },
    warm: {
      label: 'Active Warm',
      icon: Sun,
      style: 'bg-status-ochre/15 text-status-ochre border-status-ochre/30',
      dotStyle: 'bg-status-ochre',
    },
    cold: {
      label: 'Nurture Cold',
      icon: Snowflake,
      style: 'bg-status-slate/15 text-status-slate border-status-slate/30',
      dotStyle: 'bg-status-slate',
    },
  };

  const config = configs[temperature] || configs.warm;
  const Icon = config.icon;

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-chip text-[11px] font-mono border tracking-wide select-none',
        config.style,
        className
      )}
    >
      <span className={cn('w-1.5 h-1.5 rounded-full', config.dotStyle)} />
      {showIcon && <Icon className="w-3 h-3 stroke-[2]" />}
      <span>{config.label}</span>
    </span>
  );
});

interface StageBadgeProps {
  stageId: StageId;
  size?: 'sm' | 'md';
  className?: string;
}

export const StageBadge = React.memo(function StageBadge({ stageId, size = 'sm', className }: StageBadgeProps) {
  const stage = getStageConfig(stageId);
  const color = stage.color;

  return (
    <span
      className={cn(
        'inline-flex items-center rounded-chip border font-medium select-none truncate transition-colors font-mono',
        size === 'sm' ? 'px-2 py-0.5 text-[10px]' : 'px-3 py-1 text-xs font-semibold',
        className
      )}
      style={{
        backgroundColor: `${color}18`,
        color: color,
        borderColor: `${color}40`,
      }}
    >
      <span className="w-1.5 h-1.5 rounded-full mr-1.5 shrink-0 shadow-sm" style={{ backgroundColor: color }} />
      <span className="truncate">{stage.name}</span>
    </span>
  );
});
