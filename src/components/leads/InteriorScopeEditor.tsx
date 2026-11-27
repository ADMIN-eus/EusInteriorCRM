import React, { useState } from 'react';
import { RoomScopeItem, DEFAULT_ROOM_SCOPE_TEMPLATES } from '@/types/interiorScope';
import { formatCurrency } from '@/lib/utils';
import { useUiStore } from '@/store/useUiStore';
import {
  CheckSquare,
  Square,
  Sparkles,
  Plus,
  Trash2,
  Sliders,
  DollarSign,
  Save,
  Palette,
  Home,
  CheckCircle2,
} from 'lucide-react';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';

interface InteriorScopeEditorProps {
  initialItems?: RoomScopeItem[];
  leadName?: string;
  onSave?: (items: RoomScopeItem[], total: number) => void;
}

export function InteriorScopeEditor({
  initialItems = DEFAULT_ROOM_SCOPE_TEMPLATES,
  leadName,
  onSave,
}: InteriorScopeEditorProps) {
  const { currency } = useUiStore();
  const [items, setItems] = useState<RoomScopeItem[]>(initialItems);
  const [selectedCategory, setSelectedCategory] = useState<string>('All');

  const categories = [
    'All',
    'Living & Dining',
    'Modular Kitchen',
    'Master Suite',
    'Guest / Kids Room',
    'Bathrooms',
    'Civil & Automation',
  ];

  const filteredItems = items.filter(
    (item) => selectedCategory === 'All' || item.category === selectedCategory
  );

  const totalEstimate = items
    .filter((i) => i.included)
    .reduce((sum, i) => sum + (i.estimatedCost || 0), 0);

  const includedCount = items.filter((i) => i.included).length;

  const toggleInclude = (id: string) => {
    setItems((prev) =>
      prev.map((item) => (item.id === id ? { ...item, included: !item.included } : item))
    );
  };

  const updateCost = (id: string, cost: number) => {
    setItems((prev) =>
      prev.map((item) => (item.id === id ? { ...item, estimatedCost: Math.max(0, cost) } : item))
    );
  };

  const updateFinish = (id: string, finish: string) => {
    setItems((prev) =>
      prev.map((item) => (item.id === id ? { ...item, finishPreference: finish } : item))
    );
  };

  const handleSave = () => {
    if (onSave) {
      onSave(items, totalEstimate);
    }
    toast.success(`Interior Scope saved! Total: ${formatCurrency(totalEstimate, true, currency)}`);
  };

  return (
    <div className="space-y-4">
      {/* Scope Header Card */}
      <div className="card-luxe p-4 bg-gradient-to-r from-surface via-surface-subtle to-surface border border-gold/30">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-gold" />
              <h3 className="font-serif font-bold text-base text-ink">
                Architectural Room-by-Room Scope Intake
              </h3>
              <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-gold/10 text-gold border border-gold/30 font-bold">
                {includedCount} of {items.length} Elements Selected
              </span>
            </div>
            <p className="text-xs text-muted-text mt-0.5">
              Select room deliverables, materials, and hardware specifications for {leadName || 'this mandate'}.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <div className="text-right">
              <span className="text-[10px] uppercase font-mono text-muted-text block">
                Estimated Scope Total
              </span>
              <span className="font-serif font-bold text-lg text-gold-gradient tabular-nums">
                {formatCurrency(totalEstimate, false, currency)}
              </span>
            </div>

            <button
              onClick={handleSave}
              className="btn-gold-luxe px-3.5 py-2 rounded-input text-xs font-bold shadow-gold-sm flex items-center gap-1.5"
            >
              <Save className="w-3.5 h-3.5" />
              <span>Save Scope</span>
            </button>
          </div>
        </div>

        {/* Category Pills */}
        <div className="flex items-center gap-1.5 overflow-x-auto pt-3 mt-3 border-t border-border/60 scrollbar-none text-xs">
          {categories.map((cat) => (
            <button
              key={cat}
              onClick={() => setSelectedCategory(cat)}
              className={cn(
                'px-3 py-1 rounded-chip text-[11px] font-medium whitespace-nowrap transition-all border',
                selectedCategory === cat
                  ? 'bg-ink text-gold border-gold/50 shadow-gold-sm font-semibold'
                  : 'bg-surface border-border text-muted-text hover:text-ink'
              )}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* Scope Items List */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {filteredItems.map((item) => (
          <div
            key={item.id}
            onClick={() => toggleInclude(item.id)}
            className={cn(
              'p-3.5 rounded-card border transition-all cursor-pointer relative overflow-hidden flex flex-col justify-between gap-2.5',
              item.included
                ? 'bg-surface border-gold/40 shadow-subtle'
                : 'bg-surface-subtle/40 border-border/60 opacity-60 hover:opacity-100'
            )}
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-start gap-2.5 min-w-0">
                <button
                  type="button"
                  className="mt-0.5 text-muted-text hover:text-gold transition-colors shrink-0"
                  onClick={(e) => {
                    e.stopPropagation();
                    toggleInclude(item.id);
                  }}
                >
                  {item.included ? (
                    <CheckSquare className="w-4 h-4 text-gold" />
                  ) : (
                    <Square className="w-4 h-4" />
                  )}
                </button>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <h4 className="text-xs font-bold font-serif text-ink truncate">
                      {item.name}
                    </h4>
                    {item.hardwareBrand && (
                      <span className="text-[9px] font-mono px-1.5 py-0.2 rounded bg-surface-subtle border border-border text-muted-text">
                        {item.hardwareBrand}
                      </span>
                    )}
                  </div>
                  <span className="text-[10px] font-mono text-gold/80 block mt-0.5">
                    {item.category}
                  </span>
                </div>
              </div>

              <div className="text-right shrink-0">
                <span className="font-serif font-bold text-xs text-ink tabular-nums block">
                  {formatCurrency(item.estimatedCost, true, currency)}
                </span>
              </div>
            </div>

            {/* Editable Finish Spec */}
            {item.included && (
              <div
                className="pt-2 border-t border-border/60 flex items-center justify-between gap-2 text-[11px]"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="flex items-center gap-1.5 flex-1 min-w-0 text-muted-text">
                  <Palette className="w-3 h-3 text-gold shrink-0" />
                  <input
                    type="text"
                    value={item.finishPreference || ''}
                    onChange={(e) => updateFinish(item.id, e.target.value)}
                    placeholder="Finish / Material specification..."
                    className="w-full bg-transparent border-b border-border/80 focus:border-gold outline-none text-[11px] text-ink py-0.5 placeholder:text-muted-text/50"
                  />
                </div>

                <div className="flex items-center gap-1 w-24 shrink-0">
                  <span className="text-muted-text text-[10px]">₹</span>
                  <input
                    type="number"
                    value={item.estimatedCost}
                    onChange={(e) => updateCost(item.id, Number(e.target.value))}
                    step={5000}
                    className="w-full bg-surface border border-border/80 rounded px-1.5 py-0.5 text-right text-xs font-mono font-bold text-ink focus:border-gold outline-none"
                  />
                </div>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

