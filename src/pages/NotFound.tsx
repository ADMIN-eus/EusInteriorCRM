import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Compass, ArrowLeft } from 'lucide-react';

export function NotFound() {
  const navigate = useNavigate();

  return (
    <div className="min-h-[70vh] flex flex-col items-center justify-center p-6 text-center select-none">
      <div className="w-16 h-16 rounded-card bg-surface-subtle border border-border flex items-center justify-center text-bronze mb-4 shadow-subtle">
        <Compass className="w-8 h-8 stroke-[1.5]" />
      </div>

      <span className="text-[11px] uppercase tracking-widest font-mono text-bronze font-semibold">
        Error 404
      </span>

      <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-ink mt-2 mb-3">
        Page Outside Studio Scope
      </h1>

      <p className="text-xs sm:text-sm text-muted-text max-w-md leading-relaxed mb-6">
        The architectural blueprint or client record you are seeking does not exist or has been relocated in the pipeline.
      </p>

      <div className="flex items-center gap-3">
        <Button variant="outline" size="sm" onClick={() => navigate(-1)}>
          <ArrowLeft className="w-3.5 h-3.5 mr-1.5" />
          Go Back
        </Button>
        <Button variant="bronze-glow" size="sm" onClick={() => navigate('/')}>
          Studio Dashboard
        </Button>
      </div>
    </div>
  );
}
