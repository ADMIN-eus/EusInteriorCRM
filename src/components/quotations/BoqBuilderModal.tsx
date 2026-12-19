import React, { useState, useMemo } from 'react';
import { useQuotationStore } from '@/store/useQuotationStore';
import { useAuthStore } from '@/store/useAuthStore';
import { useUiStore } from '@/store/useUiStore';
import { useBoqRateStore } from '@/store/useBoqRateStore';
import { useBoqTemplateStore } from '@/store/useBoqTemplateStore';
import {
  BhkType,
  PriceTier,
  BoqSavedTemplate,
  buildBoqRowsFromTemplate,
  updateRowsTier,
  TEMPLATE_1BHK,
  TEMPLATE_2BHK,
  TEMPLATE_3BHK,
} from '@/data/boqTemplates';
import { BoqItemRow } from '@/types/boq';
import { Lead, Quotation, QuoteRoomItem } from '@/types';
import { formatCurrency } from '@/lib/utils';
import { SATYAM_SIGNATURE_DATA_URI } from '@/assets/satyamSignature';
import { BoqPrintDossier } from '@/components/quotations/BoqPrintDossier';
import {
  X,
  Plus,
  Trash2,
  FileText,
  CheckCircle2,
  Printer,
  Sparkles,
  ShieldCheck,
  Building2,
  Save,
  Layers,
  Percent,
  Search,
  BookOpen,
  Eye,
  Edit3,
  Check,
  Info,
  Sliders,
  Filter,
  Tag,
  ChevronDown,
  Zap,
  Home,
  BookmarkCheck,
  RotateCcw,
} from 'lucide-react';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';

interface BoqBuilderModalProps {
  lead?: Lead;
  isOpen: boolean;
  onClose: () => void;
  onCreated?: (quote: Quotation) => void;
}

export function BoqBuilderModal({ lead, isOpen, onClose, onCreated }: BoqBuilderModalProps) {
  const { addQuotation } = useQuotationStore();
  const { currentUser } = useAuthStore();
  const { currency } = useUiStore();
  const rateCardItems = useBoqRateStore((s) => s.items);
  const rooms = useBoqRateStore((s) => s.rooms);

  const {
    templates,
    activeTemplateId,
    activeTier,
    setActiveTemplateId,
    setActiveTier,
    saveTemplate,
    resetToDefaults,
  } = useBoqTemplateStore();

  // Auto-detect template based on lead propertyType or fallback to activeTemplateId
  const initialTemplateId = useMemo(() => {
    if (lead?.propertyType === '1 BHK') return 'tpl-1bhk-turnkey';
    if (lead?.propertyType === '3 BHK') return 'tpl-3bhk-turnkey';
    return activeTemplateId || 'tpl-2bhk-turnkey';
  }, [lead, activeTemplateId]);

  const [selectedTemplateId, setSelectedTemplateId] = useState<string>(initialTemplateId);
  const [materialGradeTier, setMaterialGradeTier] = useState<PriceTier>(activeTier);

  // Active template reference
  const activeTemplate = useMemo(() => {
    return templates.find((t) => t.id === selectedTemplateId) || templates[0] || TEMPLATE_2BHK;
  }, [templates, selectedTemplateId]);

  const [title, setTitle] = useState(
    lead ? `${lead.name} — ${activeTemplate.title} (${activeTier.toUpperCase()})` : `${activeTemplate.title} (${activeTier.toUpperCase()})`
  );

  // Rows initialized from active template
  const [rows, setRows] = useState<BoqItemRow[]>(() => {
    const tpl = templates.find((t) => t.id === initialTemplateId) || templates[0] || TEMPLATE_2BHK;
    return buildBoqRowsFromTemplate(tpl, activeTier);
  });

  const [discountPercent, setDiscountPercent] = useState<number>(5);
  const [selectedCatalogItem, setSelectedCatalogItem] = useState('');
  const [roomFilter, setRoomFilter] = useState('all');
  const [isPreviewMode, setIsPreviewMode] = useState(false);
  const [includeSignature, setIncludeSignature] = useState(true);

  // Save Custom Template Modal state
  const [isSaveTemplateModalOpen, setIsSaveTemplateModalOpen] = useState(false);
  const [templateFormTitle, setTemplateFormTitle] = useState('');
  const [templateFormBhk, setTemplateFormBhk] = useState<BhkType>('2bhk');
  const [templateFormDesc, setTemplateFormDesc] = useState('');

  // Master Catalog Transparency Browser
  const [isCatalogBrowserOpen, setIsCatalogBrowserOpen] = useState(false);
  const [catalogSearchQuery, setCatalogSearchQuery] = useState('');
  const [catalogRoomFilter, setCatalogRoomFilter] = useState('all');

  // Sync title when lead changes or modal opens
  React.useEffect(() => {
    if (lead) {
      setTitle(`${lead.name} — EUS Master BOQ v2.0`);
    } else {
      setTitle('Master Turnkey Interior BOQ Proposal');
    }
  }, [lead, isOpen]);

  // Real-time calculations
  const subtotal = rows.reduce((sum, r) => sum + r.quantity * r.unitRate, 0);
  const discountAmount = Math.round((subtotal * discountPercent) / 100);
  const taxableAmount = subtotal - discountAmount;
  const cgstAmount = Math.round(taxableAmount * 0.09);
  const sgstAmount = Math.round(taxableAmount * 0.09);
  const gstAmount = cgstAmount + sgstAmount;
  const grandTotal = taxableAmount + gstAmount;

  // Room totals for Project Summary
  const roomSummaries = useMemo(() => {
    const summary: Record<string, { total: number; count: number }> = {};
    rows.forEach((r) => {
      const room = r.room || 'General';
      if (!summary[room]) {
        summary[room] = { total: 0, count: 0 };
      }
      summary[room].total += r.quantity * r.unitRate;
      summary[room].count += 1;
    });
    return summary;
  }, [rows]);

  // Filtered catalog items for quick dropdown
  const filteredCatalogItems = useMemo(() => {
    if (roomFilter === 'all') return rateCardItems;
    return rateCardItems.filter((i) => i.room === roomFilter);
  }, [rateCardItems, roomFilter]);

  // Filtered catalog items for full visual browser
  const searchedCatalogItems = useMemo(() => {
    let list = rateCardItems;
    if (catalogRoomFilter !== 'all') {
      list = list.filter((i) => i.room === catalogRoomFilter);
    }
    if (catalogSearchQuery.trim()) {
      const q = catalogSearchQuery.toLowerCase();
      list = list.filter(
        (i) =>
          i.item.toLowerCase().includes(q) ||
          i.specification.toLowerCase().includes(q) ||
          (i.category && i.category.toLowerCase().includes(q)) ||
          (i.technicalSpec?.suggestedBrands && i.technicalSpec.suggestedBrands.toLowerCase().includes(q))
      );
    }
    return list;
  }, [rateCardItems, catalogRoomFilter, catalogSearchQuery]);

  const currentPreviewQuote: Quotation = {
    id: `EUS-BOQ-${Math.floor(1000 + Math.random() * 9000)}`,
    leadId: lead?.id || 'lead-custom',
    leadName: lead?.name || 'Private Client',
    version: 1,
    title,
    subtotal,
    discountPercent,
    discountAmount,
    discountApprovalStatus: discountPercent > 10 ? 'pending' : 'not_needed',
    gstPercent: 18,
    gstAmount,
    total: grandTotal,
    status: discountPercent > 10 ? 'pending_approval' : 'approved',
    lineItems: rows.map((r) => ({
      id: r.id,
      room: r.room,
      item: r.item,
      specification: r.specification,
      length: r.length,
      width: r.width,
      dimension: r.length && r.width ? `${r.length} ft × ${r.width} ft (${r.quantity} SQFT)` : undefined,
      quantity: r.quantity,
      unit: r.unit || 'SQFT',
      rate: r.unitRate,
      amount: r.quantity * r.unitRate,
    })),
    validUntil: new Date(Date.now() + 15 * 86400000).toISOString().split('T')[0],
    createdAt: new Date().toISOString(),
    createdBy: currentUser?.id || 'admin',
    authorizedSignatoryName: 'Satyam Raj',
    authorizedSignatureUrl: includeSignature ? SATYAM_SIGNATURE_DATA_URI : undefined,
    includeSignature,
  };

  const handleAddFromRateCard = (rateItemId: string, chosenTier = materialGradeTier, customQty?: number) => {
    if (!rateItemId) return;
    const rateItem = rateCardItems.find((i) => i.id === rateItemId);
    if (!rateItem) return;

    const unitRate =
      chosenTier === 'basic'
        ? rateItem.referenceRate || rateItem.rateBasic || rateItem.standardRate || 1000
        : chosenTier === 'premium'
          ? rateItem.standardRate || rateItem.ratePremium || 1250
          : rateItem.rateLuxury || Math.round((rateItem.standardRate || 1250) * 1.35);

    const defaultQty = customQty || rateItem.defaultQuantity || 36;
    let defL = 6.0;
    let defW = 6.0;
    if (defaultQty > 0) {
      defL = Math.round(Math.sqrt(defaultQty) * 10) / 10;
      defW = Math.round((defaultQty / defL) * 10) / 10;
    }

    const newRow: BoqItemRow = {
      id: `row-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
      catalogItemId: rateItem.id,
      itemCode: rateItem.itemCode,
      room: rateItem.room || 'Living Room',
      item: rateItem.item,
      specification: rateItem.specification,
      specCode: rateItem.specCode,
      materialGrade: chosenTier,
      length: defL,
      width: defW,
      quantity: defaultQty,
      unit: rateItem.unit || 'SQFT',
      unitRate,
      brandMakes: rateItem.technicalSpec?.suggestedBrands || 'Century / Merino / Hettich',
    };
    setRows([...rows, newRow]);
    setSelectedCatalogItem('');
    toast.success(
      `Added ${rateItem.item} at ₹${unitRate.toLocaleString()} (${chosenTier.toUpperCase()})`
    );
  };

  const addRow = () => {
    const newRow: BoqItemRow = {
      id: `row-${Date.now()}`,
      room: 'Living Room',
      item: 'Custom Millwork / Bespoke Joinery',
      specification: '18mm BWP Marine Plywood with 1.0mm decorative laminate',
      specCode: 'SP-CARP-02',
      materialGrade: 'premium',
      length: 6.0,
      width: 6.0,
      quantity: 36,
      unit: 'SQFT',
      unitRate: 1450,
      brandMakes: 'Century / Merino',
    };
    setRows([...rows, newRow]);
  };

  const removeRow = (id: string) => {
    if (rows.length <= 1) {
      toast.error('Quotation must contain at least one line item.');
      return;
    }
    setRows(rows.filter((r) => r.id !== id));
  };

  const updateRow = (id: string, updates: Partial<BoqItemRow>) => {
    setRows(
      rows.map((r) => {
        if (r.id !== id) return r;
        const merged = { ...r, ...updates };
        if ('length' in updates || 'width' in updates) {
          const l = Number(merged.length) || 0;
          const w = Number(merged.width) || 0;
          if (l > 0 && w > 0) {
            merged.quantity = Number((l * w).toFixed(2));
          }
        }
        return merged;
      })
    );
  };

  // Switch tier for an individual line item with transparent rate lookup
  const handleRowTierChange = (rowId: string, newTier: 'basic' | 'premium' | 'luxury') => {
    const row = rows.find((r) => r.id === rowId);
    if (!row) return;

    let newRate = row.unitRate;
    if (row.catalogItemId) {
      const catalogItem = rateCardItems.find((c) => c.id === row.catalogItemId);
      if (catalogItem) {
        newRate =
          newTier === 'basic'
            ? catalogItem.referenceRate || catalogItem.rateBasic || catalogItem.standardRate || 1000
            : newTier === 'premium'
              ? catalogItem.standardRate || catalogItem.ratePremium || 1250
              : catalogItem.rateLuxury || Math.round((catalogItem.standardRate || 1250) * 1.35);
      }
    } else {
      if (newTier === 'basic') newRate = Math.round(row.unitRate * 0.85);
      else if (newTier === 'luxury') newRate = Math.round(row.unitRate * 1.35);
    }

    updateRow(rowId, { materialGrade: newTier, unitRate: newRate });
    toast.info(`Updated "${row.item}" to ${newTier.toUpperCase()} tier: ₹${newRate.toLocaleString()}`);
  };

  // Handle switching template
  const handleSelectTemplate = (templateId: string, tier = materialGradeTier) => {
    const tpl = templates.find((t) => t.id === templateId);
    if (!tpl) return;
    setSelectedTemplateId(templateId);
    setActiveTemplateId(templateId);
    const newRows = buildBoqRowsFromTemplate(tpl, tier);
    setRows(newRows);
    if (lead) {
      setTitle(`${lead.name} — ${tpl.title} (${tier.toUpperCase()})`);
    } else {
      setTitle(`${tpl.title} (${tier.toUpperCase()})`);
    }
    toast.success(`Loaded "${tpl.title}" with ${newRows.length} turnkey items in ${tier.toUpperCase()} tier.`);
  };

  // Sync entire BOQ to chosen tier (Basic, Premium, Luxury)
  const applyTierToAll = (tier: PriceTier) => {
    setMaterialGradeTier(tier);
    setActiveTier(tier);
    const updatedRows = updateRowsTier(rows, tier, activeTemplate);
    setRows(updatedRows);
    toast.success(`Updated all ${updatedRows.length} items to ${tier.toUpperCase()} specification tier.`);
  };

  // Save current rows as custom template
  const handleOpenSaveTemplate = () => {
    setTemplateFormTitle(`${title.replace(/—.*$/, '').trim()} Custom Template`);
    setTemplateFormBhk(activeTemplate.bhkType);
    setTemplateFormDesc(`Custom interior package with ${rows.length} deliverables.`);
    setIsSaveTemplateModalOpen(true);
  };

  const handleSaveAsTemplate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!templateFormTitle.trim()) {
      toast.error('Please enter a template name.');
      return;
    }

    const templateItems = rows.map((r, idx) => ({
      id: `tpl-item-${idx + 1}`,
      catalogItemId: r.catalogItemId,
      itemCode: r.itemCode,
      room: r.room,
      item: r.item,
      length: r.length || 6.0,
      width: r.width || 6.0,
      unit: r.unit || 'SQFT',
      specBasic: r.specification,
      rateBasic: materialGradeTier === 'basic' ? r.unitRate : Math.round(r.unitRate * 0.82),
      brandsBasic: r.brandMakes || 'Century MR / Standard',
      specPremium: r.specification,
      ratePremium: materialGradeTier === 'premium' ? r.unitRate : materialGradeTier === 'basic' ? Math.round(r.unitRate * 1.22) : Math.round(r.unitRate / 1.38),
      brandsPremium: r.brandMakes || 'Century Marine (IS:710) / Hettich',
      specLuxury: r.specification,
      rateLuxury: materialGradeTier === 'luxury' ? r.unitRate : Math.round(r.unitRate * 1.38),
      brandsLuxury: r.brandMakes || 'Century Club Prime / Hafele / PU',
    }));

    const saved = saveTemplate({
      bhkType: templateFormBhk,
      title: templateFormTitle.trim(),
      description: templateFormDesc.trim(),
      estimatedCarpetAreaSqft: templateFormBhk === '1bhk' ? 500 : templateFormBhk === '2bhk' ? 780 : 1250,
      items: templateItems,
    });

    setSelectedTemplateId(saved.id);
    setIsSaveTemplateModalOpen(false);
    toast.success(`Template "${saved.title}" saved successfully!`);
  };

  const handleSaveQuotation = (openPreviewAfter = false) => {
    const quoteNumber = `EUS-BOQ-${Math.floor(1000 + Math.random() * 9000)}`;

    const saved = addQuotation({
      leadId: lead?.id || 'lead-custom',
      leadName: lead?.name || 'Private Client',
      version: 1,
      title: `${title} (${quoteNumber})`,
      subtotal,
      discountPercent,
      discountAmount,
      discountApprovalStatus: discountPercent > 10 ? 'pending' : 'not_needed',
      discountRequestedNote: `Special concession requested by ${currentUser?.name || 'Studio Principal'} for ${materialGradeTier} interior scope.`,
      gstPercent: 18,
      gstAmount,
      total: grandTotal,
      status: discountPercent > 10 ? 'pending_approval' : 'approved',
      lineItems: rows.map((r) => ({
        id: r.id,
        room: r.room,
        item: r.item,
        specification: r.specification,
        length: r.length,
        width: r.width,
        dimension: r.length && r.width ? `${r.length} ft × ${r.width} ft (${r.quantity} SQFT)` : undefined,
        quantity: r.quantity,
        unit: r.unit || 'SQFT',
        rate: r.unitRate,
        amount: r.quantity * r.unitRate,
      })),
      validUntil: new Date(Date.now() + 30 * 86400000).toISOString().split('T')[0],
      createdBy: currentUser?.id || 'admin',
      authorizedSignatoryName: 'Satyam Raj',
      authorizedSignatureUrl: includeSignature ? SATYAM_SIGNATURE_DATA_URI : undefined,
      includeSignature,
    });

    onCreated?.(saved);
    toast.success(
      includeSignature
        ? `Signed BOQ ${quoteNumber} generated (Satyam Raj signature attached)!`
        : `Quotation ${quoteNumber} created successfully! Total: ${formatCurrency(grandTotal, false, currency)}`
    );
    if (openPreviewAfter) {
      setIsPreviewMode(true);
    } else {
      onClose();
    }
  };

  const handlePrint = () => {
    setIsPreviewMode(true);
    setTimeout(() => {
      window.print();
    }, 150);
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/85 backdrop-blur-md animate-in fade-in select-none">
      <div
        className="relative w-full max-w-7xl max-h-[96vh] flex flex-col rounded-2xl bg-surface border border-gold/40 shadow-luxe overflow-hidden text-ink"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Header */}
        <div className="flex items-center justify-between px-6 py-3.5 border-b border-border/80 bg-surface/90 print:hidden">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-white border border-amber-300/60 p-1 flex items-center justify-center shadow-xs overflow-hidden shrink-0">
              <img
                src="/logo.png"
                alt="EUS Interior"
                className="w-full h-full object-contain"
                onError={(e) => {
                  (e.target as HTMLElement).style.display = 'none';
                }}
              />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[10px] uppercase font-mono tracking-widest text-gold font-bold">
                  EUS INTERIOR • MASTER BOQ V2
                </span>
                <span className="text-[10px] bg-emerald-500/15 text-emerald-400 px-2 py-0.2 rounded font-mono border border-emerald-500/30">
                  Full Price & Spec Transparency
                </span>
              </div>
              <h2 className="font-serif font-bold text-base sm:text-lg text-ink">
                Room-Wise Client BOQ Quotation Builder
              </h2>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setIsPreviewMode(!isPreviewMode)}
              className={`p-2 rounded-input text-xs font-semibold flex items-center gap-1.5 border transition-all ${isPreviewMode
                ? 'bg-gold text-charcoal font-bold border-gold shadow-xs'
                : 'border-border hover:border-gold/40 text-muted-text hover:text-ink'
                }`}
            >
              {isPreviewMode ? <Edit3 className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
              <span>{isPreviewMode ? 'Back to Editor' : 'Print Preview'}</span>
            </button>

            <button
              onClick={handlePrint}
              className="p-2 rounded-input border border-border hover:border-gold/40 bg-surface text-xs font-medium text-ink transition-colors flex items-center gap-1.5"
              title="Print / Save as PDF"
            >
              <Printer className="w-3.5 h-3.5 text-gold" />
              <span className="hidden sm:inline">Print / PDF</span>
            </button>

            <button
              onClick={onClose}
              className="p-1.5 rounded-input border border-border/80 hover:bg-surface-subtle text-muted-text hover:text-ink transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Modal Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4 text-xs print:p-0 print:m-0 print:overflow-visible">
          {/* Always render BoqPrintDossier for print output */}
          <div className={cn(isPreviewMode ? 'block' : 'hidden print:block')}>
            {isPreviewMode && (
              <div className="p-3 mb-4 rounded-lg bg-amber-500/10 border border-amber-500/30 text-amber-200 text-xs flex items-center justify-between print:hidden">
                <span>
                  <strong>Official Print Preview:</strong> Displaying the client dossier with attached logo, room breakdown, certifications, and payment milestones.
                </span>
                <button
                  onClick={handlePrint}
                  className="btn-gold-luxe px-3 py-1 rounded text-xs font-bold shadow-xs flex items-center gap-1"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Print Document</span>
                </button>
              </div>
            )}
            <BoqPrintDossier quote={currentPreviewQuote} consultant={currentUser} />
          </div>

          {!isPreviewMode && (
            <div className="space-y-4 print:hidden">
              {/* 1. Saved End-to-End Interior Templates (1BHK, 2BHK, 3BHK) & 3 Price Lists (Basic, Premium, Luxury) */}
              <div className="card-luxe p-4 bg-gradient-to-r from-amber-950/20 via-surface to-amber-950/20 border border-gold/40 rounded-xl space-y-4 shadow-sm">
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <Home className="w-4 h-4 text-gold shrink-0" />
                      <span className="font-serif font-bold text-sm text-ink">
                        Turnkey Interior BOQ Templates
                      </span>
                      <span className="text-[10px] uppercase font-mono px-2 py-0.5 rounded-full bg-gold/15 text-gold border border-gold/30 font-bold">
                        100% Editable End-to-End
                      </span>
                    </div>
                    <p className="text-xs text-muted-text mt-0.5">
                      Select 1 BHK, 2 BHK, or 3 BHK turnkey interior scope with dedicated pricing for Basic, Premium, or Luxury tiers.
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleOpenSaveTemplate}
                      className="px-3 py-1.5 rounded-lg border border-gold/50 bg-gold/10 hover:bg-gold/20 text-gold text-xs font-bold font-mono flex items-center gap-1.5 shadow-xs transition-colors"
                      title="Save current modified items and dimensions as a new reusable template"
                    >
                      <BookmarkCheck className="w-3.5 h-3.5" />
                      <span>Save as Template</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        resetToDefaults();
                        handleSelectTemplate('tpl-2bhk-turnkey', 'premium');
                        toast.info('Reset templates to factory defaults.');
                      }}
                      className="p-1.5 rounded-lg border border-border hover:bg-surface-subtle text-muted-text hover:text-ink transition-colors"
                      title="Reset templates to factory defaults"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-3 border-t border-border/60">
                  {/* BHK Template Selector */}
                  <div className="space-y-1.5">
                    <label className="text-[10px] uppercase font-mono text-muted-text flex items-center justify-between font-bold">
                      <span>1. End-to-End Flat Configuration:</span>
                      <span className="text-gold font-normal">{activeTemplate.items.length} deliverables</span>
                    </label>
                    <div className="grid grid-cols-3 gap-2">
                      {templates.map((tpl) => {
                        const isSelected = selectedTemplateId === tpl.id;
                        return (
                          <button
                            key={tpl.id}
                            type="button"
                            onClick={() => handleSelectTemplate(tpl.id)}
                            className={cn(
                              "p-2.5 rounded-lg border text-left transition-all",
                              isSelected
                                ? "border-gold bg-gold/15 text-gold shadow-gold-sm ring-1 ring-gold"
                                : "border-border bg-surface hover:bg-surface-subtle text-ink"
                            )}
                          >
                            <div className="flex items-center justify-between mb-0.5">
                              <span className="font-serif font-bold text-xs uppercase">
                                {tpl.bhkType.toUpperCase()}
                              </span>
                              {isSelected && <Check className="w-3.5 h-3.5 text-gold" />}
                            </div>
                            <span className="text-[10px] text-muted-text block truncate">
                              ~{tpl.estimatedCarpetAreaSqft} SQFT
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* 3 Price Lists: Basic, Premium, Luxury */}
                  <div className="space-y-1.5">
                    <label className="text-[10px] uppercase font-mono text-muted-text flex items-center justify-between font-bold">
                      <span>2. Price List & Material Tier:</span>
                      <span className="text-gold font-normal">Switch all rates instantly</span>
                    </label>
                    <div className="grid grid-cols-3 gap-2">
                      {/* Basic */}
                      <button
                        type="button"
                        onClick={() => applyTierToAll('basic')}
                        className={cn(
                          "p-2.5 rounded-lg border text-left transition-all",
                          materialGradeTier === 'basic'
                            ? "border-emerald-500 bg-emerald-500/15 text-emerald-300 shadow-xs ring-1 ring-emerald-500"
                            : "border-border bg-surface hover:bg-surface-subtle text-ink"
                        )}
                      >
                        <div className="flex items-center justify-between mb-0.5">
                          <span className="font-serif font-bold text-xs">Basic</span>
                          {materialGradeTier === 'basic' && <Check className="w-3.5 h-3.5 text-emerald-400" />}
                        </div>
                        <span className="text-[10px] text-muted-text block truncate leading-tight">
                          IS 303:2024 (BWP Grade)
                        </span>
                      </button>

                      {/* Premium */}
                      <button
                        type="button"
                        onClick={() => applyTierToAll('premium')}
                        className={cn(
                          "p-2.5 rounded-lg border text-left transition-all",
                          materialGradeTier === 'premium'
                            ? "border-gold bg-gold/15 text-gold shadow-gold-sm ring-1 ring-gold"
                            : "border-border bg-surface hover:bg-surface-subtle text-ink"
                        )}
                      >
                        <div className="flex items-center justify-between mb-0.5">
                          <span className="font-serif font-bold text-xs">Premium</span>
                          {materialGradeTier === 'premium' && <Check className="w-3.5 h-3.5 text-gold" />}
                        </div>
                        <span className="text-[10px] text-muted-text block truncate leading-tight">
                          IS 710:2024 (Marine) • Hettich
                        </span>
                      </button>

                      {/* Luxury */}
                      <button
                        type="button"
                        onClick={() => applyTierToAll('luxury')}
                        className={cn(
                          "p-2.5 rounded-lg border text-left transition-all",
                          materialGradeTier === 'luxury'
                            ? "border-amber-400 bg-amber-400/20 text-amber-200 shadow-gold-sm ring-1 ring-amber-400"
                            : "border-border bg-surface hover:bg-surface-subtle text-ink"
                        )}
                      >
                        <div className="flex items-center justify-between mb-0.5">
                          <span className="font-serif font-bold text-xs">Luxury</span>
                          {materialGradeTier === 'luxury' && <Check className="w-3.5 h-3.5 text-amber-300" />}
                        </div>
                        <span className="text-[10px] text-muted-text block truncate leading-tight">
                          IS 710:2024 (Marine Grade)
                        </span>
                      </button>
                    </div>
                  </div>
                </div>

                {/* Proposal Title & Concession bar */}
                <div className="pt-3 border-t border-border/60 flex flex-col md:flex-row items-start md:items-center justify-between gap-3">
                  <div className="flex-1 w-full md:w-auto">
                    <label className="text-[10px] uppercase font-mono text-muted-text block mb-1">
                      Proposal Title / Client Project
                    </label>
                    <input
                      type="text"
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      className="w-full bg-surface border border-border rounded-input px-3 py-1.5 text-xs font-serif font-bold text-ink focus:border-gold outline-none"
                    />
                  </div>

                  <div className="flex items-center gap-3">
                    <div>
                      <label className="text-[10px] uppercase font-mono text-muted-text block mb-0.5">
                        Concession (%)
                      </label>
                      <div className="flex items-center gap-1 bg-surface border border-border rounded-input px-2.5 py-1.5">
                        <input
                          type="number"
                          min={0}
                          max={25}
                          value={discountPercent}
                          onChange={(e) => setDiscountPercent(Number(e.target.value))}
                          className="w-12 bg-transparent text-right font-mono font-bold text-xs text-ink outline-none"
                        />
                        <Percent className="w-3 h-3 text-muted-text" />
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* 2. Live Metrics Banner */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="p-3 rounded-xl bg-surface border border-border shadow-xs">
                  <span className="text-[10px] uppercase font-mono text-muted-text block">Scope Deliverables</span>
                  <span className="font-serif font-bold text-base text-ink tabular-nums">
                    {rows.length} Custom Items Configured
                  </span>
                </div>
                <div className="p-3 rounded-xl bg-surface border border-border shadow-xs">
                  <span className="text-[10px] uppercase font-mono text-muted-text block">Gross Scope Value</span>
                  <span className="font-serif font-bold text-base text-gold tabular-nums">
                    {formatCurrency(subtotal, false, currency)}
                  </span>
                </div>
                <div className="p-3 rounded-xl bg-surface border border-border shadow-xs">
                  <span className="text-[10px] uppercase font-mono text-muted-text block">Construction Standard</span>
                  <span className="font-serif font-bold text-xs text-emerald-400 truncate block mt-0.5">
                    IS:710 Marine Grade BWP Plywood
                  </span>
                </div>
              </div>

              {/* 3. Master Catalog Transparency Browser Drawer (Toggleable) */}
              <div className="card-luxe p-3.5 bg-surface-subtle/80 border border-gold/40 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <BookOpen className="w-4 h-4 text-gold" />
                    <div>
                      <span className="font-serif font-bold text-xs text-ink block">
                        Master Catalog Transparency Inspector
                      </span>
                      <span className="text-[10px] text-muted-text">
                        Browse all 63 standardized master items with full rate tier breakdown and brand specs.
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setIsCatalogBrowserOpen(!isCatalogBrowserOpen)}
                      className="btn-gold-luxe px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 shadow-gold-sm"
                    >
                      <Layers className="w-3.5 h-3.5" />
                      <span>{isCatalogBrowserOpen ? 'Hide Master Catalog' : 'Browse Catalog (63 Items)'}</span>
                    </button>
                  </div>
                </div>

                {/* Master Catalog Transparency Browser Panel */}
                {isCatalogBrowserOpen && (
                  <div className="pt-3 border-t border-border/80 space-y-3 animate-in fade-in duration-200">
                    <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                      {/* Search */}
                      <div className="relative flex-1">
                        <Search className="w-3.5 h-3.5 text-muted-text absolute left-3 top-2.5" />
                        <input
                          type="text"
                          value={catalogSearchQuery}
                          onChange={(e) => setCatalogSearchQuery(e.target.value)}
                          placeholder="Search items, specifications, materials, hardware (e.g. Wardrobe, Kitchen, TV Unit, Hettich)..."
                          className="w-full bg-surface border border-border rounded-lg pl-9 pr-3 py-1.5 text-xs text-ink focus:border-gold outline-none"
                        />
                      </div>

                      {/* Room filter tabs */}
                      <div className="flex items-center gap-1 overflow-x-auto pb-1 sm:pb-0">
                        <button
                          type="button"
                          onClick={() => setCatalogRoomFilter('all')}
                          className={`px-2.5 py-1 rounded text-[10px] font-mono font-bold whitespace-nowrap transition-colors ${catalogRoomFilter === 'all'
                            ? 'bg-gold text-charcoal'
                            : 'bg-surface border border-border text-muted-text hover:text-ink'
                            }`}
                        >
                          All ({rateCardItems.length})
                        </button>
                        {rooms.map((r) => (
                          <button
                            key={r.id}
                            type="button"
                            onClick={() => setCatalogRoomFilter(r.name)}
                            className={`px-2.5 py-1 rounded text-[10px] font-mono whitespace-nowrap transition-colors ${catalogRoomFilter === r.name
                              ? 'bg-gold text-charcoal font-bold'
                              : 'bg-surface border border-border text-muted-text hover:text-ink'
                              }`}
                          >
                            {r.name}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Catalog Items Grid */}
                    <div className="max-h-72 overflow-y-auto space-y-2 pr-1">
                      {searchedCatalogItems.length === 0 ? (
                        <p className="text-center py-6 text-muted-text font-mono text-xs">
                          No master items match "{catalogSearchQuery}". Try another keyword.
                        </p>
                      ) : (
                        searchedCatalogItems.map((item) => {
                          const basicRate = item.referenceRate || item.rateBasic || item.standardRate || 1000;
                          const standardRate = item.standardRate || item.ratePremium || 1250;
                          const luxuryRate = item.rateLuxury || Math.round((item.standardRate || 1250) * 1.35);

                          return (
                            <div
                              key={item.id}
                              className="p-3 rounded-xl bg-surface border border-border/80 hover:border-gold/50 flex flex-col md:flex-row md:items-center justify-between gap-3 text-xs transition-colors shadow-xs"
                            >
                              <div className="space-y-1 flex-1">
                                <div className="flex items-center gap-2 flex-wrap">
                                  <span className="text-[10px] font-mono text-muted-text px-2 py-0.5 rounded bg-surface-subtle border border-border">
                                    {item.room || 'General'}
                                  </span>
                                  <span className="font-serif font-bold text-xs text-ink">{item.item}</span>
                                </div>
                                <p className="text-[11px] text-muted-text leading-snug">
                                  {item.specification}
                                </p>
                                <p className="text-[10px] font-mono text-gray-500">
                                  Approved Brands: <span className="text-ink font-medium">{item.technicalSpec?.suggestedBrands || 'Century / Merino / Hettich / Hafele'}</span>
                                </p>
                              </div>

                              {/* Rates Comparison Card */}
                              <div className="flex items-center gap-3 shrink-0">
                                <div className="grid grid-cols-3 gap-2 text-center font-mono text-[10px]">
                                  <div className="p-1.5 rounded bg-surface-subtle border border-border">
                                    <span className="text-muted-text block text-[9px]">Basic Tier</span>
                                    <span className="font-bold text-ink">₹{basicRate.toLocaleString()}</span>
                                  </div>
                                  <div className="p-1.5 rounded bg-amber-500/10 border border-amber-500/30">
                                    <span className="text-gold block text-[9px] font-bold">EUS Standard</span>
                                    <span className="font-bold text-gold">₹{standardRate.toLocaleString()}</span>
                                  </div>
                                  <div className="p-1.5 rounded bg-purple-500/10 border border-purple-500/30">
                                    <span className="text-purple-300 block text-[9px] font-bold">Luxury</span>
                                    <span className="font-bold text-purple-300">₹{luxuryRate.toLocaleString()}</span>
                                  </div>
                                </div>

                                <button
                                  type="button"
                                  onClick={() => handleAddFromRateCard(item.id, materialGradeTier)}
                                  className="btn-gold-luxe px-3 py-2 rounded-lg text-xs font-bold flex items-center gap-1 shadow-xs whitespace-nowrap"
                                >
                                  <Plus className="w-3.5 h-3.5" />
                                  <span>Add to BOQ</span>
                                </button>
                              </div>
                            </div>
                          );
                        })
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* 4. Active BOQ Line Items Table with Complete Transparency */}
              <div className="card-luxe overflow-hidden border border-border">
                <div className="p-3 bg-surface-subtle/80 border-b border-border flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
                  <div className="flex items-center gap-2">
                    <Layers className="w-4 h-4 text-gold" />
                    <span className="font-serif font-bold text-xs text-ink">
                      Active BOQ Line Items & Technical Matrix ({rows.length})
                    </span>
                  </div>

                  <div className="flex items-center gap-2 flex-wrap">
                    {/* Quick Add from Dropdown */}
                    <select
                      value={selectedCatalogItem}
                      onChange={(e) => handleAddFromRateCard(e.target.value)}
                      className="bg-surface border border-gold/40 rounded px-2.5 py-1 text-[11px] font-medium text-ink focus:border-gold outline-none max-w-[280px]"
                    >
                      <option value="">+ Quick Add Item...</option>
                      {filteredCatalogItems.map((item) => {
                        const price =
                          materialGradeTier === 'basic'
                            ? item.referenceRate || item.rateBasic || item.standardRate
                            : materialGradeTier === 'premium'
                              ? item.standardRate || item.ratePremium
                              : item.rateLuxury || Math.round((item.standardRate || 1250) * 1.35);
                        return (
                          <option key={item.id} value={item.id}>
                            {item.item} — ₹{(price || 0).toLocaleString()}
                          </option>
                        );
                      })}
                    </select>

                    <button
                      type="button"
                      onClick={addRow}
                      className="btn-gold-luxe px-2.5 py-1 rounded text-[11px] font-bold flex items-center gap-1 shadow-gold-sm"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Custom Item</span>
                    </button>
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-border/80 bg-surface-subtle/60 text-[10px] uppercase font-mono tracking-wider text-muted-text">
                        <th className="py-2.5 px-3 w-10 text-center">#</th>
                        <th className="py-2.5 px-3 w-32">Room Zone</th>
                        <th className="py-2.5 px-3 w-56">Item Deliverable & Tier</th>
                        <th className="py-2.5 px-3 min-w-[200px]">Full Technical Specification</th>
                        <th className="py-2.5 px-2 w-48 text-center bg-amber-500/5 text-gold font-bold">
                          Length × Width & Area (Sqft)
                        </th>
                        <th className="py-2.5 px-3 w-28 text-right bg-amber-500/10 text-gold font-bold">
                          Rate (₹/Sqft)
                        </th>
                        <th className="py-2.5 px-3 w-36 text-right">Calculation & Total</th>
                        <th className="py-2.5 px-2 w-10 text-center"></th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border/60">
                      {rows.map((row, idx) => {
                        const rowTotal = row.quantity * row.unitRate;
                        return (
                          <tr key={row.id} className="hover:bg-surface-subtle/40 transition-colors">
                            <td className="py-2 px-3 text-center text-muted-text font-mono text-[10px]">
                              {idx + 1}
                            </td>

                            {/* Room */}
                            <td className="py-2 px-3">
                              <select
                                value={row.room}
                                onChange={(e) => updateRow(row.id, { room: e.target.value })}
                                className="w-full bg-surface border border-border/70 rounded px-2 py-1 text-[11px] font-semibold text-ink focus:border-gold outline-none"
                              >
                                {rooms.map((r) => (
                                  <option key={r.id} value={r.name}>
                                    {r.name}
                                  </option>
                                ))}
                                <option value="Living Room">Living Room</option>
                                <option value="Kitchen">Kitchen</option>
                                <option value="Master Bedroom">Master Bedroom</option>
                                <option value="Kids Bedroom">Kids Bedroom</option>
                                <option value="Guest Bedroom">Guest Bedroom</option>
                                <option value="Entrance/Foyer">Entrance/Foyer</option>
                                <option value="Bathrooms">Bathrooms</option>
                              </select>
                            </td>

                            {/* Scope Deliverable & Tier Selector */}
                            <td className="py-2 px-3 space-y-1">
                              <input
                                type="text"
                                value={row.item}
                                onChange={(e) => updateRow(row.id, { item: e.target.value })}
                                className="w-full bg-transparent border-b border-border/60 focus:border-gold outline-none text-xs font-serif font-bold text-ink"
                              />
                              <div className="flex items-center gap-1.5">
                                <span className="text-[9px] font-mono text-muted-text">Tier:</span>
                                <select
                                  value={row.materialGrade}
                                  onChange={(e) => handleRowTierChange(row.id, e.target.value as any)}
                                  className="text-[10px] font-mono font-bold bg-surface border border-border rounded px-1.5 py-0.5 text-gold focus:border-gold outline-none"
                                >
                                  <option value="basic">Basic Tier</option>
                                  <option value="premium">EUS Standard</option>
                                  <option value="luxury">Luxury Atelier</option>
                                </select>
                              </div>
                            </td>

                            {/* Technical Specification (Expandable textarea for complete transparency) */}
                            <td className="py-2 px-3">
                              <textarea
                                rows={2}
                                value={row.specification}
                                onChange={(e) => updateRow(row.id, { specification: e.target.value })}
                                className="w-full bg-surface border border-border/60 rounded px-2 py-1 text-[11px] text-muted-text leading-snug focus:border-gold outline-none resize-y"
                              />
                              {row.brandMakes && (
                                <span className="text-[9px] font-mono text-gray-500 block">
                                  Brands: {row.brandMakes}
                                </span>
                              )}
                            </td>

                            {/* Length × Width -> Area (Sqft) */}
                            <td className="py-2 px-2 text-center bg-amber-500/5">
                              <div className="flex items-center justify-center gap-1 font-mono">
                                <div className="flex flex-col items-center">
                                  <span className="text-[8.5px] text-muted-text">Length</span>
                                  <div className="flex items-center gap-0.5">
                                    <input
                                      type="number"
                                      step="0.1"
                                      min="0.1"
                                      value={row.length ?? ''}
                                      placeholder="L"
                                      onChange={(e) => updateRow(row.id, { length: Number(e.target.value) })}
                                      className="w-13 bg-surface border border-border/80 rounded px-1 py-0.5 text-center font-mono font-bold text-xs text-ink focus:border-gold outline-none"
                                    />
                                    <span className="text-[9px] text-muted-text">ft</span>
                                  </div>
                                </div>
                                <span className="text-muted-text mt-3 text-xs font-bold">×</span>
                                <div className="flex flex-col items-center">
                                  <span className="text-[8.5px] text-muted-text">Width</span>
                                  <div className="flex items-center gap-0.5">
                                    <input
                                      type="number"
                                      step="0.1"
                                      min="0.1"
                                      value={row.width ?? ''}
                                      placeholder="W"
                                      onChange={(e) => updateRow(row.id, { width: Number(e.target.value) })}
                                      className="w-13 bg-surface border border-border/80 rounded px-1 py-0.5 text-center font-mono font-bold text-xs text-ink focus:border-gold outline-none"
                                    />
                                    <span className="text-[9px] text-muted-text">ft</span>
                                  </div>
                                </div>
                              </div>
                              <div className="mt-1 flex items-center justify-center gap-1">
                                <span className="text-[9px] text-muted-text font-mono">Area:</span>
                                <input
                                  type="number"
                                  step="0.1"
                                  min="0.1"
                                  value={row.quantity}
                                  onChange={(e) => updateRow(row.id, { quantity: Number(e.target.value) })}
                                  className="w-14 bg-surface border border-amber-500/40 rounded px-1 py-0.5 text-center font-mono font-bold text-[11px] text-gold focus:border-gold outline-none"
                                />
                                <span className="text-[9px] font-mono text-gold font-semibold">SQFT</span>
                              </div>
                            </td>

                            {/* Unit */}
                            {/* Rate (₹) */}
                            <td className="py-2 px-3 text-right bg-amber-500/5">
                              <div className="flex items-center justify-end gap-1">
                                <span className="text-[10px] font-mono text-muted-text">₹</span>
                                <input
                                  type="number"
                                  step={25}
                                  value={row.unitRate}
                                  onChange={(e) => updateRow(row.id, { unitRate: Number(e.target.value) })}
                                  className="w-24 bg-surface border border-gold/50 rounded px-1.5 py-0.5 text-right font-mono font-bold text-xs text-ink focus:border-gold outline-none"
                                />
                              </div>
                            </td>

                            {/* Amount & Formula */}
                            <td className="py-2 px-3 text-right">
                              <span className="font-serif font-bold text-ink tabular-nums text-sm block">
                                ₹{rowTotal.toLocaleString('en-IN')}
                              </span>
                              <span className="text-[9px] font-mono text-muted-text block">
                                {row.quantity} × ₹{row.unitRate.toLocaleString()}
                              </span>
                            </td>

                            {/* Delete */}
                            <td className="py-2 px-2 text-center">
                              <button
                                type="button"
                                onClick={() => removeRow(row.id)}
                                className="p-1 text-muted-text hover:text-status-clay transition-colors"
                                title="Remove line item"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* 5. Financial Calculation Summary Card with Full Transparency & Auto-Signature */}
              <div className="flex flex-col sm:flex-row justify-between items-start gap-4 pt-2">
                <div className="text-xs text-muted-text space-y-2.5">
                  <p className="flex items-center gap-1 font-medium text-ink">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                    <span>Transparent turnkey rate calculation with material grades and brand specifications.</span>
                  </p>
                  <p className="flex items-center gap-1 font-medium text-ink">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                    <span>Statutory GST 18% itemized as 9% Central GST + 9% State GST.</span>
                  </p>

                  {/* Authorized Signatory Card (Auto-Included in BOQ) */}
                  <div className="p-3 rounded-xl border border-gold/40 bg-gold/5 flex items-center justify-between gap-4 max-w-md">
                    <label className="flex items-start gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={includeSignature}
                        onChange={(e) => setIncludeSignature(e.target.checked)}
                        className="mt-0.5 rounded border-border text-gold focus:ring-gold"
                      />
                      <div>
                        <span className="font-semibold text-ink block text-xs">
                          Attach Authorized Signature on BOQ
                        </span>
                        <span className="text-[10.5px] font-mono text-muted-text">
                          Satyam Raj • EUS Interior Studio
                        </span>
                      </div>
                    </label>
                    {includeSignature && (
                      <div className="px-2.5 py-1 rounded-lg bg-white border border-amber-300 shadow-xs shrink-0">
                        <img
                          src={SATYAM_SIGNATURE_DATA_URI}
                          alt="Satyam Raj Signature"
                          className="h-9 w-auto object-contain select-none"
                        />
                      </div>
                    )}
                  </div>
                </div>

                <div className="w-full sm:w-96 card-luxe p-4 space-y-2 bg-gradient-to-br from-surface to-surface-subtle/80 border border-gold/30 shadow-sm">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-muted-text">Gross Project Scope:</span>
                    <span className="font-serif font-semibold text-ink tabular-nums">
                      {formatCurrency(subtotal, false, currency)}
                    </span>
                  </div>

                  {discountAmount > 0 && (
                    <div className="flex items-center justify-between text-xs text-status-clay">
                      <span>Privilege Concession ({discountPercent}%):</span>
                      <span className="font-serif font-semibold tabular-nums">
                        - {formatCurrency(discountAmount, false, currency)}
                      </span>
                    </div>
                  )}

                  <div className="flex items-center justify-between text-xs text-muted-text">
                    <span>Taxable Fit-Out Value:</span>
                    <span className="font-serif font-semibold tabular-nums">
                      {formatCurrency(taxableAmount, false, currency)}
                    </span>
                  </div>

                  <div className="flex items-center justify-between text-xs text-muted-text">
                    <span>Central GST (CGST @ 9%):</span>
                    <span className="font-serif font-semibold tabular-nums">
                      + {formatCurrency(cgstAmount, false, currency)}
                    </span>
                  </div>

                  <div className="flex items-center justify-between text-xs text-muted-text">
                    <span>State GST (SGST @ 9%):</span>
                    <span className="font-serif font-semibold tabular-nums">
                      + {formatCurrency(sgstAmount, false, currency)}
                    </span>
                  </div>

                  <div className="pt-2 border-t border-border/80 flex items-center justify-between">
                    <div>
                      <span className="font-serif font-bold text-sm text-ink block">
                        Total Quoted Investment
                      </span>
                      <span className="text-[10px] font-mono text-muted-text">
                        All-Inclusive EUS Interior Contract
                      </span>
                    </div>
                    <span className="font-serif font-bold text-xl text-gold-gradient tabular-nums">
                      {formatCurrency(grandTotal, false, currency)}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-6 py-3.5 border-t border-border/80 bg-surface/90 print:hidden">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-input border border-border hover:bg-surface-subtle text-muted-text hover:text-ink text-xs font-medium transition-colors"
          >
            Cancel
          </button>

          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={() => handleSaveQuotation(true)}
              className="px-4 py-2.5 rounded-input border border-gold/50 bg-gold/10 hover:bg-gold/20 text-gold text-xs font-bold flex items-center gap-1.5 transition-colors"
            >
              <Eye className="w-4 h-4" />
              <span>Save &amp; Preview Signed BOQ</span>
            </button>

            <button
              type="button"
              onClick={() => handleSaveQuotation(false)}
              className="btn-gold-luxe px-6 py-2.5 rounded-input text-xs font-bold shadow-gold-sm flex items-center gap-2"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>Generate Official Proposal</span>
            </button>
          </div>
        </div>
      </div>

      {/* Save Custom Template Modal Dialog */}
      {isSaveTemplateModalOpen && (
        <div className="fixed inset-0 z-60 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-surface card-studio max-w-md w-full p-6 space-y-4 border border-gold/40 shadow-elevated">
            <div className="flex items-center justify-between border-b border-border/80 pb-3">
              <div className="flex items-center gap-2">
                <BookmarkCheck className="w-5 h-5 text-gold" />
                <h3 className="font-serif font-bold text-base text-ink">Save Custom BOQ Template</h3>
              </div>
              <button
                type="button"
                onClick={() => setIsSaveTemplateModalOpen(false)}
                className="text-muted-text hover:text-ink p-1"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveAsTemplate} className="space-y-4">
              <div className="space-y-1">
                <label className="text-xs font-semibold text-ink">Template Title *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. 2 BHK Modern Turnkey Package"
                  value={templateFormTitle}
                  onChange={(e) => setTemplateFormTitle(e.target.value)}
                  className="w-full bg-surface-subtle border border-border rounded-input px-3 py-2 text-xs text-ink focus:border-gold outline-none"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-ink">Configuration *</label>
                <select
                  value={templateFormBhk}
                  onChange={(e) => setTemplateFormBhk(e.target.value as BhkType)}
                  className="w-full bg-surface-subtle border border-border rounded-input px-3 py-2 text-xs text-ink focus:border-gold outline-none"
                >
                  <option value="1bhk">1 BHK End-to-End</option>
                  <option value="2bhk">2 BHK End-to-End</option>
                  <option value="3bhk">3 BHK End-to-End</option>
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-ink">Description / Scope Notes</label>
                <textarea
                  rows={2}
                  placeholder="Notes about room inclusions, finishes, or target budget..."
                  value={templateFormDesc}
                  onChange={(e) => setTemplateFormDesc(e.target.value)}
                  className="w-full bg-surface-subtle border border-border rounded-input px-3 py-2 text-xs text-ink focus:border-gold outline-none"
                />
              </div>

              <div className="p-2.5 rounded-lg bg-gold/10 border border-gold/30 text-[11px] text-gold font-mono">
                Saving will store all {rows.length} configured items with current dimensions, specs, and rates.
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsSaveTemplateModalOpen(false)}
                  className="px-3 py-1.5 rounded-input border border-border text-xs text-muted-text hover:text-ink"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn-gold-luxe px-4 py-1.5 rounded-input text-xs font-bold shadow-xs flex items-center gap-1.5"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>Save Template</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
