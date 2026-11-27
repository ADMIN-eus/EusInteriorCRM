import React from 'react';
import { StageId } from '@/types';
import { STAGES, getStageConfig } from '@/lib/pipeline';
import { cn } from '@/lib/utils';

interface PipelineRibbonProps {
  currentStageId: StageId;
  size?: 'compact' | 'regular' | 'detailed';
  interactive?: boolean;
  onSelectStage?: (stageId: StageId) => void;
  className?: string;
}

export const PipelineRibbon = React.memo(function PipelineRibbon({
  currentStageId,
  size = 'compact',
  interactive = false,
  onSelectStage,
  className,
}: PipelineRibbonProps) {
  const currentStage = getStageConfig(currentStageId);
  const isSpecial = currentStage.phase === 'special';
  const currentOrder = currentStage.order;

  // We show the 14 standard sequential pipeline stages
  const standardStages = STAGES.filter((s) => s.phase !== 'special');

  const heights = {
    compact: 'h-1 gap-[2px]',
    regular: 'h-1.5 gap-1',
    detailed: 'h-2 gap-1.5',
  };

  if (isSpecial) {
    return (
      <div className={cn('flex items-center gap-1.5 w-full', className)}>
        <div
          className={cn(
            'w-full rounded-full transition-all',
            size === 'compact' ? 'h-1' : 'h-1.5',
            currentStageId === 'lost' ? 'bg-status-clay/80' : 'bg-muted-text/40'
          )}
        />
        <span className="text-[10px] uppercase font-mono tracking-wider shrink-0 text-muted-text font-medium">
          {currentStage.name}
        </span>
      </div>
    );
  }

  return (
    <div className={cn('flex flex-col gap-1 w-full', className)}>
      <div className={cn('flex items-center w-full', heights[size])}>
        {standardStages.map((stage) => {
          const isCompleted = stage.order < currentOrder;
          const isCurrent = stage.order === currentOrder;
          const isUpcoming = stage.order > currentOrder;

          return (
            <div
              key={stage.id}
              onClick={() => interactive && onSelectStage?.(stage.id)}
              className={cn(
                'flex-1 rounded-full transition-all duration-300',
                interactive && 'cursor-pointer hover:opacity-90 hover:scale-y-125',
                isCompleted && 'bg-bronze/70',
                isCurrent && 'bg-bronze shadow-[0_0_8px_rgba(164,117,81,0.5)] ring-1 ring-bronze',
                isUpcoming && 'bg-border/60 dark:bg-border/40'
              )}
              title={`${stage.order}. ${stage.name}`}
            />
          );
        })}
      </div>

      {size === 'detailed' && (
        <div className="flex justify-between items-center text-[10px] text-muted-text font-medium uppercase tracking-wider pt-0.5">
          <span>Enquiry</span>
          <span>Design</span>
          <span>Sales</span>
          <span>Delivery</span>
        </div>
      )}
    </div>
  );
});
