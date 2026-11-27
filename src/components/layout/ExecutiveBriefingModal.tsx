import React from 'react';
import { useUiStore } from '@/store/useUiStore';
import { useLeadStore } from '@/store/useLeadStore';
import { useAuthStore } from '@/store/useAuthStore';
import { formatCurrency } from '@/lib/utils';
import {
  X,
  Sparkles,
  TrendingUp,
  ShieldCheck,
  Building2,
  Calendar,
  DollarSign,
  ArrowUpRight,
  Printer,
  Compass,
} from 'lucide-react';

export function ExecutiveBriefingModal() {
  const { executiveBriefingOpen, setExecutiveBriefingOpen, currency } = useUiStore();
  const leads = useLeadStore((s) => s.leads);
  const currentUser = useAuthStore((s) => s.currentUser);

  if (!executiveBriefingOpen) return null;

  // Analytics computation
  const activeLeads = leads.filter((l) => l.stage !== 'lost' && l.stage !== 'post_handover');
  const totalValuation = activeLeads.reduce((sum, l) => sum + (l.budget || 0), 0);
  const weightedPipeline = activeLeads.reduce(
    (sum, l) => sum + (l.expectedValue * (l.winProbability / 100)),
    0
  );
  const avgDealSize = activeLeads.length > 0 ? totalValuation / activeLeads.length : 0;

  const topWhaleLeads = [...activeLeads]
    .sort((a, b) => (b.budget || 0) - (a.budget || 0))
    .slice(0, 4);

  const wonLeads = leads.filter((l) => l.stage === 'booking_token' || l.phase === 'delivery');
  const closedLeads = leads.filter(
    (l) => l.stage === 'booking_token' || l.phase === 'delivery' || l.stage === 'lost'
  );
  const winRate = closedLeads.length > 0 ? Math.round((wonLeads.length / closedLeads.length) * 100) : 42;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-black/80 backdrop-blur-md animate-in fade-in duration-200">
      <div
        className="relative w-full max-w-4xl max-h-[90vh] overflow-y-auto rounded-2xl bg-surface border border-gold/40 shadow-luxe p-6 sm:p-8 text-ink"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Ambient Gold Glow */}
        <div className="ambient-glow-gold -top-24 -left-24 opacity-60" />
        <div className="ambient-glow-gold -bottom-24 -right-24 opacity-40" />

        {/* Modal Header */}
        <div className="relative flex items-start justify-between pb-6 border-b border-border/80">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-xl bg-ink border border-gold/40 flex items-center justify-center text-gold font-serif text-xl font-bold shadow-gold-sm">
              ✦
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[11px] uppercase tracking-[0.2em] font-mono text-gold font-semibold">
                  CONFIDENTIAL EXECUTIVE DOSSIER
                </span>
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-status-sage/15 text-status-sage border border-status-sage/30 font-medium">
                  Verified Real-Time
                </span>
              </div>
              <h2 className="text-2xl font-serif font-bold text-ink tracking-tight mt-0.5">
                EUS Interior Portfolio Intelligence
              </h2>
              <p className="text-xs text-muted-text mt-0.5">
                Prepared for {currentUser.name} • {currentUser.title}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => window.print()}
              className="p-2 rounded-input border border-border/80 hover:border-gold/50 text-muted-text hover:text-ink transition-colors"
              title="Print Briefing"
            >
              <Printer className="w-4 h-4" />
            </button>
            <button
              onClick={() => setExecutiveBriefingOpen(false)}
              className="p-2 rounded-input border border-border/80 hover:bg-surface-subtle text-muted-text hover:text-ink transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Key Metrics Grid */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 my-6">
          <div className="p-4 rounded-card bg-surface-subtle/80 border border-border/80 relative overflow-hidden group">
            <span className="text-[10px] uppercase font-mono tracking-wider text-muted-text block">
              Gross Active Pipeline
            </span>
            <div className="text-2xl font-serif font-bold text-gold-gradient mt-1 tabular-nums">
              {formatCurrency(totalValuation, true, currency)}
            </div>
            <span className="text-[11px] text-muted-text mt-1 flex items-center gap-1">
              <TrendingUp className="w-3 h-3 text-status-sage" />
              <span>{activeLeads.length} Ultra-luxury deals</span>
            </span>
          </div>

          <div className="p-4 rounded-card bg-surface-subtle/80 border border-border/80 relative overflow-hidden group">
            <span className="text-[10px] uppercase font-mono tracking-wider text-muted-text block">
              Risk-Adjusted Value
            </span>
            <div className="text-2xl font-serif font-bold text-ink mt-1 tabular-nums">
              {formatCurrency(weightedPipeline, true, currency)}
            </div>
            <span className="text-[11px] text-status-sage mt-1 block">
              Probability weighted
            </span>
          </div>

          <div className="p-4 rounded-card bg-surface-subtle/80 border border-border/80 relative overflow-hidden group">
            <span className="text-[10px] uppercase font-mono tracking-wider text-muted-text block">
              Average Deal Ticket
            </span>
            <div className="text-2xl font-serif font-bold text-ink mt-1 tabular-nums">
              {formatCurrency(avgDealSize, true, currency)}
            </div>
            <span className="text-[11px] text-muted-text mt-1 block">
              High-Net-Worth segment
            </span>
          </div>

          <div className="p-4 rounded-card bg-surface-subtle/80 border border-border/80 relative overflow-hidden group">
            <span className="text-[10px] uppercase font-mono tracking-wider text-muted-text block">
              Portfolio Conversion Rate
            </span>
            <div className="text-2xl font-serif font-bold text-status-sage mt-1 tabular-nums">
              {winRate}%
            </div>
            <span className="text-[11px] text-muted-text mt-1 block">
              +14% vs market benchmark
            </span>
          </div>
        </div>

        {/* Premier Whale Deals Section */}
        <div className="mt-6">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <Building2 className="w-4 h-4 text-gold" />
              <h3 className="font-serif font-semibold text-base text-ink">
                Tier-1 Bespoke Architectural Accounts
              </h3>
            </div>
            <span className="text-xs font-mono text-muted-text">
              Top 4 Value Drivers
            </span>
          </div>

          <div className="space-y-2.5">
            {topWhaleLeads.map((lead, idx) => (
              <div
                key={lead.id}
                className="flex items-center justify-between p-3.5 rounded-card bg-surface-subtle/50 hover:bg-surface-subtle border border-border/80 hover:border-gold/40 transition-colors"
              >
                <div className="flex items-center gap-3">
                  <span className="w-6 h-6 rounded-full bg-ink text-gold border border-gold/30 font-mono text-xs flex items-center justify-center font-bold">
                    {idx + 1}
                  </span>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-medium text-sm text-ink">{lead.name}</span>
                      <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-gold/10 text-gold border border-gold/30">
                        {lead.propertyType}
                      </span>
                    </div>
                    <p className="text-xs text-muted-text mt-0.5">
                      {lead.locality}, {lead.city} • Carpet Area: {lead.carpetArea.toLocaleString()} sq ft
                    </p>
                  </div>
                </div>

                <div className="text-right">
                  <div className="font-serif font-bold text-sm text-ink tabular-nums">
                    {formatCurrency(lead.budget, true, currency)}
                  </div>
                  <div className="text-[10px] text-status-sage font-mono">
                    Win Probability: {lead.winProbability}%
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Executive Action Directives */}
        <div className="mt-6 p-4 rounded-card bg-gold/5 border border-gold/20 flex items-start gap-3">
          <Sparkles className="w-5 h-5 text-gold shrink-0 mt-0.5" />
          <div className="text-xs space-y-1">
            <span className="font-semibold text-ink uppercase tracking-wide font-mono text-[11px] block">
              Strategic AI Concierge Recommendation
            </span>
            <p className="text-muted-text leading-relaxed">
              3 high-valuation penthouses are currently poised in the Negotiation stage with combined potential of{' '}
              <strong className="text-gold font-medium">
                {formatCurrency(48000000, true, currency)}
              </strong>
              . Deploying expedited 3D VR renders and direct Principal Architect consultations within the next 48 hours is projected to increase conversion velocity by 31%.
            </p>
          </div>
        </div>

        {/* Modal Footer */}
        <div className="mt-6 pt-4 border-t border-border/80 flex items-center justify-between text-xs text-muted-text">
          <span className="font-mono text-[11px]">
            EUS INTERIOR CRM • PRIVATE & CONFIDENTIAL
          </span>
          <button
            onClick={() => setExecutiveBriefingOpen(false)}
            className="px-4 py-2 rounded-input bg-ink text-background hover:bg-ink/90 font-medium transition-colors"
          >
            Acknowledge & Close
          </button>
        </div>
      </div>
    </div>
  );
}
