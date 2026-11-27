import React, { useState, useMemo } from 'react';
import { useBoqRateStore } from '@/store/useBoqRateStore';
import { useUiStore } from '@/store/useUiStore';
import { BoqRateItem, BoqUnit, BoqTechnicalSpec } from '@/types/boqRateCard';
import { formatCurrency } from '@/lib/utils';
import {
  Plus,
  Search,
  Filter,
  Edit2,
  Trash2,
  Download,
  RotateCcw,
  Sparkles,
  Layers,
  Save,
  X,
  Check,
  CheckCircle2,
  Tag,
  Calculator,
  Building2,
  ShieldCheck,
  Info,
  Wrench,
  Hammer,
  Eye,
  FileSpreadsheet,
  ArrowUpDown,
  BookOpen,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { toast } from 'sonner';

export function BoqRateCardManager() {
  const {
    items,
    rooms,
    categories,
    technicalSpecs,
    selectedCategory,
    selectedRoom,
    searchQuery,
    setSelectedCategory,
    setSelectedRoom,
    setSearchQuery,
    addItem,
    updateItem,
    deleteItem,
    resetToDefaults,
    getFilteredItems,
    getTechnicalSpec,
  } = useBoqRateStore();

  const currency = useUiStore((s) => s.currency);

  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [editingItemId, setEditingItemId] = useState<string | null>(null);
  const [inspectingSpec, setInspectingSpec] = useState<BoqTechnicalSpec | null>(null);

  // Form state for Add/Edit
  const [formItemCode, setFormItemCode] = useState('');
  const [formRoom, setFormRoom] = useState(rooms[0]?.name || 'Living Room');
  const [formCategory, setFormCategory] = useState(categories[0]?.name || 'Storage');
  const [formItem, setFormItem] = useState('');
  const [formSpec, setFormSpec] = useState('');
  const [formSpecCode, setFormSpecCode] = useState('SP-CARP-01');
  const [formUnit, setFormUnit] = useState<BoqUnit>('SQFT');
  const [formStandardRate, setFormStandardRate] = useState<number>(1250);
  const [formReferenceRate, setFormReferenceRate] = useState<number>(1250);

  // Filtered items
  const displayItems = getFilteredItems();

  // Room item counts
  const roomCounts = useMemo(() => {
    const counts: Record<string, number> = { all: items.length };
    rooms.forEach((r) => {
      counts[r.name] = items.filter((i) => i.room === r.name).length;
    });
    return counts;
  }, [items, rooms]);

  const handleOpenAdd = () => {
    setEditingItemId(null);
    setFormItemCode(`ITM-${Date.now().toString().slice(-4)}`);
    setFormRoom(selectedRoom !== 'all' ? selectedRoom : rooms[0]?.name || 'Living Room');
    setFormCategory(selectedCategory !== 'all' ? selectedCategory : categories[0]?.name || 'Storage');
    setFormItem('');
    setFormSpec('');
    setFormSpecCode('SP-CARP-01');
    setFormUnit('SQFT');
    setFormStandardRate(1250);
    setFormReferenceRate(1250);
    setIsAddModalOpen(true);
  };

  const handleOpenEdit = (item: BoqRateItem) => {
    setEditingItemId(item.id);
    setFormItemCode(item.itemCode || '');
    setFormRoom(item.room || rooms[0]?.name || 'Living Room');
    setFormCategory(item.category);
    setFormItem(item.item);
    setFormSpec(item.specification);
    setFormSpecCode(item.specCode || 'SP-CARP-01');
    setFormUnit(item.unit);
    setFormStandardRate(item.standardRate || item.ratePremium || 0);
    setFormReferenceRate(item.referenceRate || item.rateBasic || 0);
    setIsAddModalOpen(true);
  };

  const handleSaveItem = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formItem.trim()) {
      toast.error('Item description is required');
      return;
    }

    const techSpec = technicalSpecs[formSpecCode];

    if (editingItemId) {
      updateItem(editingItemId, {
        itemCode: formItemCode.trim().toUpperCase(),
        room: formRoom,
        category: formCategory,
        item: formItem.trim(),
        specification: formSpec.trim() || techSpec?.application || formItem.trim(),
        specCode: formSpecCode,
        technicalSpec: techSpec,
        unit: formUnit,
        standardRate: Number(formStandardRate) || 0,
        referenceRate: Number(formReferenceRate) || 0,
        rateBasic: Number(formReferenceRate) || Number(formStandardRate) * 0.85,
        ratePremium: Number(formStandardRate) || 0,
        rateLuxury: Math.round(Number(formStandardRate) * 1.35),
      });
      toast.success('BOQ item updated successfully!');
    } else {
      addItem({
        itemCode: formItemCode.trim().toUpperCase(),
        room: formRoom,
        category: formCategory,
        item: formItem.trim(),
        specification: formSpec.trim() || techSpec?.application || formItem.trim(),
        specCode: formSpecCode,
        technicalSpec: techSpec,
        unit: formUnit,
        measurementType: formUnit,
        defaultQuantity: 1,
        standardRate: Number(formStandardRate) || 0,
        referenceRate: Number(formReferenceRate) || 0,
        rateBasic: Number(formReferenceRate) || Number(formStandardRate) * 0.85,
        ratePremium: Number(formStandardRate) || 0,
        rateLuxury: Math.round(Number(formStandardRate) * 1.35),
        isActive: true,
        status: 'Active',
      });
      toast.success('New BOQ item added to Master Catalog!');
    }

    setIsAddModalOpen(false);
  };

  const handleDeleteItem = (id: string, name: string) => {
    if (confirm(`Remove "${name}" from master BOQ catalog?`)) {
      deleteItem(id);
      toast.info('Item removed from BOQ catalog');
    }
  };

  const handleExportCsv = () => {
    const headers = [
      'Item Code',
      'Room',
      'Category',
      'Client Description',
      'Unit',
      'Measurement Type',
      'Standard Rate (INR)',
      'Reference Rate (INR)',
      'Spec Code',
      'Grade / Standard',
      'Suggested Brands',
      'Status',
    ];

    const rows = items.map((i) => [
      `"${i.itemCode || ''}"`,
      `"${i.room || ''}"`,
      `"${i.category}"`,
      `"${i.item.replace(/"/g, '""')}"`,
      `"${i.unit}"`,
      `"${i.measurementType || i.unit}"`,
      i.standardRate || i.ratePremium,
      i.referenceRate || i.rateBasic,
      `"${i.specCode || ''}"`,
      `"${(i.technicalSpec?.gradeStandard || '').replace(/"/g, '""')}"`,
      `"${(i.technicalSpec?.suggestedBrands || '').replace(/"/g, '""')}"`,
      `"${i.status || (i.isActive ? 'Active' : 'Inactive')}"`,
    ]);

    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `EUS_Interiors_Master_BOQ_V2_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast.success('Master BOQ V2 Exported as CSV!');
  };

  return (
    <div className="space-y-6">
      {/* 1. Header Banner */}
      <div className="card-luxe p-6 border-gold/30 bg-gradient-to-r from-surface via-surface to-surface-subtle">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2.5 mb-1.5">
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-mono uppercase tracking-wider bg-gold/15 text-gold border border-gold/30 font-semibold">
                EUS INTERIORS • MASTER BOQ V2
              </span>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-mono bg-emerald-500/10 text-emerald-400 border border-emerald-500/30">
                {items.length} Standard Items
              </span>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-mono bg-sky-500/10 text-sky-400 border border-sky-500/30">
                37 Technical Specs (SP Code)
              </span>
            </div>
            <h2 className="font-serif text-2xl font-bold text-ink flex items-center gap-2">
              Bespoke BOQ Rate Card & Construction Specification Matrix
            </h2>
            <p className="text-xs text-muted-text mt-1 max-w-3xl leading-relaxed">
              Standardized engineering catalog for turnkey interior projects. Built according to Livspace, D'Decor, and premier architectural standards featuring BWP Marine Grade (IS:710), Hettich/Hafele hardware standards, 1.0mm decorative laminates, and machine-finished 2mm PVC edge treatments.
            </p>
          </div>

          <div className="flex items-center gap-2.5 flex-wrap">
            <Button
              variant="outline"
              size="sm"
              onClick={handleExportCsv}
              className="border-gold/30 hover:border-gold hover:bg-gold/10 text-gold text-xs"
            >
              <Download className="w-3.5 h-3.5 mr-1.5" />
              Export CSV
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                if (confirm('Reset Master BOQ catalog to factory default V2 rates and specifications?')) {
                  resetToDefaults();
                  toast.success('Master BOQ reset to factory V2 baseline!');
                }
              }}
              className="border-border hover:border-gold/30 text-xs text-muted-text hover:text-ink"
            >
              <RotateCcw className="w-3.5 h-3.5 mr-1.5" />
              Reset V2
            </Button>
            <Button
              variant="bronze-glow"
              size="sm"
              onClick={handleOpenAdd}
              className="shadow-gold-sm text-xs"
            >
              <Plus className="w-4 h-4 mr-1.5" />
              Add BOQ Item
            </Button>
          </div>
        </div>
      </div>

      {/* 2. Room Navigation Pills */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none border-b border-border/80 text-xs">
        <button
          onClick={() => setSelectedRoom('all')}
          className={`px-3.5 py-1.5 rounded-lg whitespace-nowrap transition-all font-medium flex items-center gap-1.5 ${
            selectedRoom === 'all'
              ? 'bg-gold text-charcoal font-bold shadow-sm'
              : 'bg-surface-subtle text-muted-text hover:text-ink hover:bg-surface border border-border'
          }`}
        >
          <span>All Rooms</span>
          <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-black/20 font-mono">
            {roomCounts['all'] || 0}
          </span>
        </button>

        {rooms.map((room) => {
          const count = roomCounts[room.name] || 0;
          return (
            <button
              key={room.id}
              onClick={() => setSelectedRoom(room.name)}
              className={`px-3.5 py-1.5 rounded-lg whitespace-nowrap transition-all font-medium flex items-center gap-1.5 ${
                selectedRoom === room.name
                  ? 'bg-gold text-charcoal font-bold shadow-sm'
                  : 'bg-surface-subtle text-muted-text hover:text-ink hover:bg-surface border border-border'
              }`}
            >
              <span>{room.name}</span>
              <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-black/20 font-mono">
                {count}
              </span>
            </button>
          );
        })}
      </div>

      {/* 3. Search & Category Filters */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 bg-surface p-3 rounded-card border border-border">
        <div className="relative flex-1">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-text" />
          <input
            type="text"
            placeholder="Search by code (e.g. KIT-OH-01, MBR-WD-01), item name, spec, or brand (Hettich, Greenply, Asian Paints)..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-9 pr-4 py-2 bg-surface-subtle rounded-md border border-border text-xs text-ink placeholder:text-muted-text focus:outline-none focus:border-gold"
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery('')}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-text hover:text-ink text-xs"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <div className="flex items-center gap-2">
          <Filter className="w-4 h-4 text-gold shrink-0" />
          <select
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
            className="px-3 py-2 bg-surface-subtle border border-border rounded-md text-xs text-ink focus:outline-none focus:border-gold"
          >
            <option value="all">All Categories ({categories.length})</option>
            {categories.map((c) => (
              <option key={c.id} value={c.name}>
                {c.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* 4. Master BOQ Table */}
      <div className="card-luxe p-0 overflow-hidden border-border/80">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-surface-subtle border-b border-border/80 text-[11px] font-mono uppercase text-muted-text tracking-wider">
                <th className="py-3 px-4">Item Code</th>
                <th className="py-3 px-4">Room & Category</th>
                <th className="py-3 px-4">Client Description & Standards</th>
                <th className="py-3 px-4 text-center">Unit</th>
                <th className="py-3 px-4 text-right">Standard Rate (INR)</th>
                <th className="py-3 px-4 text-right">Benchmark Rate</th>
                <th className="py-3 px-4 text-center">Technical Spec</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/60">
              {displayItems.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-muted-text">
                    <p className="font-serif text-base text-ink mb-1">No matching BOQ items found</p>
                    <p className="text-xs">Try adjusting your search query, room, or category filter.</p>
                  </td>
                </tr>
              ) : (
                displayItems.map((item) => {
                  const spec = item.technicalSpec || (item.specCode ? technicalSpecs[item.specCode] : undefined);
                  const isDiscrepancy = item.standardRate && item.referenceRate && item.standardRate !== item.referenceRate;

                  return (
                    <tr
                      key={item.id}
                      className="hover:bg-surface-subtle/70 transition-colors group"
                    >
                      {/* 1. Item Code */}
                      <td className="py-3 px-4 whitespace-nowrap">
                        <div className="flex items-center gap-1.5">
                          <span className="font-mono font-bold text-xs text-gold px-2 py-0.5 rounded bg-gold/10 border border-gold/30">
                            {item.itemCode || 'CUSTOM'}
                          </span>
                          <span
                            className={`w-2 h-2 rounded-full ${
                              item.isActive ? 'bg-emerald-400' : 'bg-status-rust'
                            }`}
                            title={item.isActive ? 'Active in BOQ' : 'Inactive'}
                          />
                        </div>
                      </td>

                      {/* 2. Room & Category */}
                      <td className="py-3 px-4 whitespace-nowrap">
                        <div className="font-semibold text-ink text-xs">{item.room || 'General'}</div>
                        <span className="text-[10px] text-muted-text font-mono inline-block">
                          {item.category}
                        </span>
                      </td>

                      {/* 3. Description & Details */}
                      <td className="py-3 px-4 max-w-md">
                        <p className="font-medium text-ink text-xs line-clamp-1">{item.item}</p>
                        <p className="text-[11px] text-muted-text line-clamp-1 mt-0.5">
                          {item.specification}
                        </p>
                        {spec?.suggestedBrands && (
                          <div className="flex items-center gap-1 mt-1 text-[10px] text-gold/80 font-mono">
                            <ShieldCheck className="w-3 h-3 text-gold shrink-0" />
                            <span className="truncate">{spec.suggestedBrands}</span>
                          </div>
                        )}
                      </td>

                      {/* 4. Unit */}
                      <td className="py-3 px-4 text-center whitespace-nowrap">
                        <span className="px-2 py-0.5 rounded bg-surface border border-border font-mono text-[11px] font-bold text-ink">
                          {item.unit}
                        </span>
                      </td>

                      {/* 5. Standard Selling Rate */}
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="font-serif font-bold text-sm text-gold tabular-nums">
                          {formatCurrency(item.standardRate || item.ratePremium || 0, false, currency)}
                        </div>
                        <span className="text-[10px] text-muted-text font-mono">
                          per {item.unit}
                        </span>
                      </td>

                      {/* 6. Reference Benchmark Rate */}
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="font-mono text-xs text-muted-text tabular-nums">
                          {formatCurrency(item.referenceRate || item.rateBasic || 0, false, currency)}
                        </div>
                        {isDiscrepancy && (
                          <span className="text-[9px] text-amber-400/90 font-mono">
                            Ref Market Rate
                          </span>
                        )}
                      </td>

                      {/* 7. Technical Spec Code & Inspector Trigger */}
                      <td className="py-3 px-4 text-center whitespace-nowrap">
                        {item.specCode ? (
                          <button
                            type="button"
                            onClick={() => setInspectingSpec(spec || null)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-surface-subtle hover:bg-gold/15 border border-border hover:border-gold/50 text-[11px] font-mono text-gold transition-colors"
                            title="Inspect Technical Construction Specifications"
                          >
                            <BookOpen className="w-3 h-3" />
                            <span>{item.specCode}</span>
                          </button>
                        ) : (
                          <span className="text-[10px] text-muted-text font-mono">—</span>
                        )}
                      </td>

                      {/* 8. Actions */}
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="flex items-center justify-end gap-1.5 opacity-80 group-hover:opacity-100 transition-opacity">
                          {spec && (
                            <button
                              onClick={() => setInspectingSpec(spec)}
                              className="p-1.5 rounded hover:bg-surface text-muted-text hover:text-gold"
                              title="View Construction Standards"
                            >
                              <Eye className="w-3.5 h-3.5" />
                            </button>
                          )}
                          <button
                            onClick={() => handleOpenEdit(item)}
                            className="p-1.5 rounded hover:bg-surface text-muted-text hover:text-ink"
                            title="Edit Item Rates & Specs"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => handleDeleteItem(item.id, item.item)}
                            className="p-1.5 rounded hover:bg-surface text-muted-text hover:text-status-rust"
                            title="Delete Item"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Table Footer Summary */}
        <div className="p-3 bg-surface-subtle border-t border-border flex flex-col sm:flex-row items-center justify-between text-xs text-muted-text gap-2">
          <div className="flex items-center gap-3">
            <span>
              Showing <strong className="text-ink">{displayItems.length}</strong> of{' '}
              <strong className="text-ink">{items.length}</strong> Master BOQ Items
            </span>
            {selectedRoom !== 'all' && (
              <span className="text-gold font-medium">Room: {selectedRoom}</span>
            )}
            {selectedCategory !== 'all' && (
              <span className="text-gold font-medium">Category: {selectedCategory}</span>
            )}
          </div>
          <div className="flex items-center gap-3 font-mono text-[11px]">
            <span>100% Quality Checked</span>
            <span>•</span>
            <span>IS:710 Marine Compliant</span>
            <span>•</span>
            <span>Soft-Close Ready</span>
          </div>
        </div>
      </div>

      {/* 5. TECHNICAL SPECIFICATION INSPECTOR MODAL */}
      {inspectingSpec && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in">
          <div className="fixed inset-0" onClick={() => setInspectingSpec(null)} />
          <div className="relative w-full max-w-2xl bg-surface border border-gold/40 rounded-card p-6 shadow-2xl z-10 space-y-5 max-h-[90vh] overflow-y-auto">
            {/* Header */}
            <div className="flex items-start justify-between border-b border-border/80 pb-3">
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <span className="px-2.5 py-0.5 rounded font-mono font-bold text-xs bg-gold/15 text-gold border border-gold/30">
                    {inspectingSpec.specCode}
                  </span>
                  <span className="text-xs text-muted-text font-mono">
                    Category: {inspectingSpec.category}
                  </span>
                </div>
                <h3 className="font-serif font-bold text-lg text-ink">
                  {inspectingSpec.application}
                </h3>
              </div>
              <button
                onClick={() => setInspectingSpec(null)}
                className="text-muted-text hover:text-ink p-1 rounded-md"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Technical Detail Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div className="p-3 rounded-lg bg-surface-subtle border border-border space-y-1">
                <span className="text-[10px] uppercase font-mono tracking-wider text-muted-text block">
                  Base Core / Build-Up
                </span>
                <p className="font-semibold text-ink">{inspectingSpec.baseBuildUp || 'N/A'}</p>
              </div>

              <div className="p-3 rounded-lg bg-surface-subtle border border-border space-y-1">
                <span className="text-[10px] uppercase font-mono tracking-wider text-muted-text block">
                  Grade / Technical Standard
                </span>
                <p className="font-semibold text-gold">{inspectingSpec.gradeStandard || 'N/A'}</p>
              </div>

              <div className="p-3 rounded-lg bg-surface-subtle border border-border space-y-1">
                <span className="text-[10px] uppercase font-mono tracking-wider text-muted-text block">
                  External Finish
                </span>
                <p className="font-semibold text-ink">{inspectingSpec.externalFinish || 'N/A'}</p>
              </div>

              <div className="p-3 rounded-lg bg-surface-subtle border border-border space-y-1">
                <span className="text-[10px] uppercase font-mono tracking-wider text-muted-text block">
                  Internal Finish
                </span>
                <p className="font-semibold text-ink">{inspectingSpec.internalFinish || 'N/A'}</p>
              </div>

              <div className="p-3 rounded-lg bg-surface-subtle border border-border space-y-1">
                <span className="text-[10px] uppercase font-mono tracking-wider text-muted-text block">
                  Edge Treatment
                </span>
                <p className="font-semibold text-ink">{inspectingSpec.edgeTreatment || 'N/A'}</p>
              </div>

              <div className="p-3 rounded-lg bg-surface-subtle border border-border space-y-1">
                <span className="text-[10px] uppercase font-mono tracking-wider text-muted-text block">
                  Hardware & Fittings
                </span>
                <p className="font-semibold text-ink">{inspectingSpec.hardwareFittings || 'N/A'}</p>
              </div>

              <div className="p-3 rounded-lg bg-surface-subtle border border-border space-y-1 sm:col-span-2">
                <span className="text-[10px] uppercase font-mono tracking-wider text-muted-text block">
                  Suggested Brands & Approved Makes
                </span>
                <p className="font-semibold text-gold flex items-center gap-1.5 mt-0.5">
                  <ShieldCheck className="w-4 h-4 text-gold shrink-0" />
                  <span>{inspectingSpec.suggestedBrands || 'Approved studio equivalent'}</span>
                </p>
              </div>

              <div className="p-3 rounded-lg bg-surface-subtle border border-border space-y-1 sm:col-span-2">
                <span className="text-[10px] uppercase font-mono tracking-wider text-muted-text block">
                  Consumables & Adhesives
                </span>
                <p className="text-ink">{inspectingSpec.consumables || 'N/A'}</p>
              </div>

              {inspectingSpec.executionNotes && (
                <div className="p-3.5 rounded-lg bg-amber-500/10 border border-amber-500/30 space-y-1 sm:col-span-2 text-amber-200">
                  <span className="text-[10px] uppercase font-mono tracking-wider text-amber-400 block font-bold flex items-center gap-1">
                    <Info className="w-3.5 h-3.5" />
                    Site Execution & Quality Guidelines
                  </span>
                  <p className="text-xs leading-relaxed">{inspectingSpec.executionNotes}</p>
                </div>
              )}
            </div>

            <div className="flex justify-end pt-3 border-t border-border">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setInspectingSpec(null)}
                className="text-xs border-gold/40 text-gold"
              >
                Close Specification
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* 6. ADD / EDIT BOQ ITEM MODAL */}
      {isAddModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in">
          <div className="fixed inset-0" onClick={() => setIsAddModalOpen(false)} />
          <div className="relative w-full max-w-xl bg-surface border border-gold/50 rounded-card p-6 shadow-2xl z-10 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-start justify-between border-b border-border/80 pb-3">
              <div>
                <h3 className="font-serif font-bold text-lg text-ink">
                  {editingItemId ? 'Edit BOQ Master Item' : 'Add New BOQ Master Item'}
                </h3>
                <p className="text-xs text-muted-text">
                  Configure room allocation, pricing and technical construction code.
                </p>
              </div>
              <button
                onClick={() => setIsAddModalOpen(false)}
                className="text-muted-text hover:text-ink p-1 rounded-md"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveItem} className="space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <Input
                  label="Item Code *"
                  placeholder="e.g. KIT-BASE-03"
                  value={formItemCode}
                  onChange={(e) => setFormItemCode(e.target.value)}
                  required
                />

                <div className="space-y-1">
                  <label className="font-medium text-ink">Room Allocation *</label>
                  <select
                    value={formRoom}
                    onChange={(e) => setFormRoom(e.target.value)}
                    className="w-full px-3 py-2 bg-surface-subtle border border-border rounded-md text-xs text-ink focus:outline-none focus:border-gold"
                  >
                    {rooms.map((r) => (
                      <option key={r.id} value={r.name}>
                        {r.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="font-medium text-ink">Category *</label>
                  <select
                    value={formCategory}
                    onChange={(e) => setFormCategory(e.target.value)}
                    className="w-full px-3 py-2 bg-surface-subtle border border-border rounded-md text-xs text-ink focus:outline-none focus:border-gold"
                  >
                    {categories.map((c) => (
                      <option key={c.id} value={c.name}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <Input
                  label="Client Description *"
                  placeholder="e.g. Base cabinet with acrylic shutters & soft-close"
                  value={formItem}
                  onChange={(e) => setFormItem(e.target.value)}
                  required
                />
              </div>

              <div>
                <label className="font-medium text-ink block mb-1">
                  Technical Specification Summary
                </label>
                <textarea
                  rows={2}
                  value={formSpec}
                  onChange={(e) => setFormSpec(e.target.value)}
                  placeholder="e.g. 18mm BWP Marine ply (IS:710), high-gloss acrylic facia, 2mm PVC edgeband..."
                  className="w-full px-3 py-2 bg-surface-subtle border border-border rounded-md text-xs text-ink focus:outline-none focus:border-gold resize-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="space-y-1">
                  <label className="font-medium text-ink">Construction Spec Code</label>
                  <select
                    value={formSpecCode}
                    onChange={(e) => setFormSpecCode(e.target.value)}
                    className="w-full px-3 py-2 bg-surface-subtle border border-border rounded-md text-xs text-ink focus:outline-none focus:border-gold font-mono"
                  >
                    {Object.keys(technicalSpecs).map((code) => (
                      <option key={code} value={code}>
                        {code} ({technicalSpecs[code].category})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="font-medium text-ink">Measurement Unit *</label>
                  <select
                    value={formUnit}
                    onChange={(e) => setFormUnit(e.target.value as BoqUnit)}
                    className="w-full px-3 py-2 bg-surface-subtle border border-border rounded-md text-xs text-ink focus:outline-none focus:border-gold font-mono"
                  >
                    <option value="SQFT">SQFT (Square Feet)</option>
                    <option value="RFT">RFT (Running Feet)</option>
                    <option value="NOS">NOS (Per Unit / Piece)</option>
                    <option value="SET">SET (Complete Set)</option>
                    <option value="LS">LS (Lump Sum)</option>
                    <option value="point">point (Electrical Point)</option>
                  </select>
                </div>

                <Input
                  label="Standard Rate (INR) *"
                  type="number"
                  value={formStandardRate}
                  onChange={(e) => setFormStandardRate(Number(e.target.value))}
                  required
                />
              </div>

              <div className="p-3 bg-surface-subtle rounded-lg border border-border flex items-center justify-between">
                <div>
                  <span className="font-semibold text-ink block">Reference Market / Baseline Rate</span>
                  <span className="text-[11px] text-muted-text">
                    For cost comparison and internal margin analysis.
                  </span>
                </div>
                <div className="w-32">
                  <Input
                    type="number"
                    value={formReferenceRate}
                    onChange={(e) => setFormReferenceRate(Number(e.target.value))}
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-border">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setIsAddModalOpen(false)}
                >
                  Cancel
                </Button>
                <Button type="submit" variant="bronze-glow" size="sm" className="shadow-gold-sm">
                  <Check className="w-4 h-4 mr-1.5" />
                  Save BOQ Item
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
