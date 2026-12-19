import React, { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useQuotationStore } from '@/store/useQuotationStore';
import { useLeadStore } from '@/store/useLeadStore';
import { useAuthStore } from '@/store/useAuthStore';
import { usePermission } from '@/hooks/usePermission';
import { QuoteRoomItem, Quotation } from '@/types';
import { formatINR } from '@/lib/utils';
import { SATYAM_SIGNATURE_DATA_URI } from '@/assets/satyamSignature';
import { useUiStore } from '@/store/useUiStore';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  FileText,
  Plus,
  Trash2,
  Printer,
  CheckCircle2,
  AlertTriangle,
  Send,
  Building,
  ShieldCheck,
  ChevronDown,
  Calculator,
  Eye,
  Edit3,
  Layers,
  Sparkles,
  Download,
  Home,
  Check,
} from 'lucide-react';
import { toast } from 'sonner';
import { addDays, formatISO } from 'date-fns';
import { BoqBuilderModal } from '@/components/quotations/BoqBuilderModal';
import { BoqRateCardManager } from '@/components/quotations/BoqRateCardManager';
import { BoqPrintDossier } from '@/components/quotations/BoqPrintDossier';
import {
  TEMPLATE_1BHK,
  TEMPLATE_2BHK,
  TEMPLATE_3BHK,
  buildBoqRowsFromTemplate,
  updateRowsTier,
} from '@/data/boqTemplates';

const ROOM_TEMPLATES = [
  'Entrance/Foyer',
  'Living Room',
  'Modular Kitchen',
  'Master Bedroom',
  'Kids Bedroom',
  'Guest Bedroom',
  'Common Area',
  'Civil & MEP Infrastructure',
  'Painting & Textures',
];

export function Quotations() {
  const { quotations, addQuotation, approveDiscount, rejectDiscount } = useQuotationStore();
  const { leads } = useLeadStore();
  const { currentUser } = useAuthStore();
  const { maxDiscountPercent, canApproveDiscounts, isOwner, isManager } = usePermission();
  const currency = useUiStore((s) => s.currency);

  const [searchParams] = useSearchParams();
  const urlQuoteId = searchParams.get('quoteId');
  const [selectedQuoteId, setSelectedQuoteId] = useState<string>(urlQuoteId || quotations[0]?.id || '');
  const [selectedLeadId, setSelectedLeadId] = useState<string>(leads[0]?.id || '');
  const [isBoqModalOpen, setIsBoqModalOpen] = useState(false);
  const [activeView, setActiveView] = useState<'estimates' | 'rate_card'>('estimates');
  const [dossierMode, setDossierMode] = useState<'dossier' | 'editor'>('dossier');

  useEffect(() => {
    if (urlQuoteId && quotations.some((q) => q.id === urlQuoteId)) {
      setSelectedQuoteId(urlQuoteId);
      setDossierMode('dossier');
    } else if (!selectedQuoteId && quotations[0]?.id) {
      setSelectedQuoteId(quotations[0].id);
    }
  }, [urlQuoteId, quotations, selectedQuoteId]);

  // Active or Draft Quotation state
  const activeQuote = quotations.find((q) => q.id === selectedQuoteId);

  // Line Items state for creating/editing
  const [items, setItems] = useState<QuoteRoomItem[]>(
    activeQuote?.lineItems || [
      {
        id: '1',
        room: 'Entrance/Foyer',
        item: '[ENT-SR-01] Shoe rack - laminate finish with internal shelves',
        specification: '18 mm BWP Plywood carcass, 1.0 mm decorative laminate with 0.8 mm balancing liner',
        length: 4.5,
        width: 4.0,
        dimension: '4.5 ft × 4.0 ft (18 SQFT)',
        quantity: 18,
        unit: 'SQFT',
        rate: 1250,
        amount: 22500,
      },
      {
        id: '2',
        room: 'Modular Kitchen',
        item: '[KIT-BASE-01] Base cabinet with laminate shutters',
        specification: '18mm BWP Marine Ply (IS:710) with 1.0mm laminate, 2mm PVC edgeband and PVC water-stop skirting',
        length: 15.0,
        width: 3.0,
        dimension: '15.0 ft × 3.0 ft (45 SQFT)',
        quantity: 45,
        unit: 'SQFT',
        rate: 1400,
        amount: 63000,
      },
      {
        id: '3',
        room: 'Modular Kitchen',
        item: '[KIT-OH-01] Overhead cabinet with laminate shutter',
        specification: '18mm BWP Marine ply (IS:710) with 1.0mm anti-fingerprint laminate and Hettich soft-close hinges',
        length: 15.0,
        width: 2.4,
        dimension: '15.0 ft × 2.4 ft (36 SQFT)',
        quantity: 36,
        unit: 'SQFT',
        rate: 1600,
        amount: 57600,
      },
      {
        id: '4',
        room: 'Master Bedroom',
        item: '[MBR-WD-01] Hinged wardrobe - laminate finish',
        specification: '18mm BWP/MR Plywood carcass and shutters with 1.0mm laminate, Hettich soft-close hinges',
        length: 7.0,
        width: 7.0,
        dimension: '7.0 ft × 7.0 ft (49 SQFT)',
        quantity: 49,
        unit: 'SQFT',
        rate: 1650,
        amount: 80850,
      },
      {
        id: '5',
        room: 'Living Room',
        item: '[LIV-CEIL-01] Gypsum/POP false ceiling',
        specification: 'Saint-Gobain Gyproc 12.5mm boards on galvanised steel framework with cove profile and paint',
        length: 20.0,
        width: 11.0,
        dimension: '20.0 ft × 11.0 ft (220 SQFT)',
        quantity: 220,
        unit: 'SQFT',
        rate: 85,
        amount: 18700,
      },
    ]
  );

  const [discountPercent, setDiscountPercent] = useState<number>(activeQuote?.discountPercent || 4);
  const [discountReason, setDiscountReason] = useState<string>('');

  // Computations
  const subtotal = items.reduce((sum, item) => sum + item.quantity * item.rate, 0);
  const discountAmount = Math.round(subtotal * (discountPercent / 100));
  const postDiscountSubtotal = subtotal - discountAmount;
  const cgstAmount = Math.round(postDiscountSubtotal * 0.09);
  const sgstAmount = Math.round(postDiscountSubtotal * 0.09);
  const gstAmount = cgstAmount + sgstAmount;
  const total = postDiscountSubtotal + gstAmount;

  const requiresApproval = discountPercent > maxDiscountPercent;

  const currentWorkingQuote: Quotation = {
    id: activeQuote?.id || 'quote-current',
    leadId: activeQuote?.leadId || selectedLeadId,
    leadName: activeQuote?.leadName || leads.find((l) => l.id === selectedLeadId)?.name || 'Private Client',
    version: activeQuote?.version || 1,
    title: activeQuote?.title || 'EUS Interior Turnkey Master BOQ v2.0',
    subtotal,
    discountPercent,
    discountAmount,
    discountApprovalStatus: requiresApproval ? 'pending' : 'not_needed',
    discountRequestedNote: discountReason,
    gstPercent: 18,
    gstAmount,
    total,
    status: activeQuote?.status || 'approved',
    lineItems: items,
    validUntil: activeQuote?.validUntil || new Date(Date.now() + 15 * 86400000).toISOString().split('T')[0],
    createdAt: activeQuote?.createdAt || new Date().toISOString(),
    createdBy: currentUser.id,
    authorizedSignatoryName: activeQuote?.authorizedSignatoryName || 'Satyam Raj',
    authorizedSignatureUrl: activeQuote?.authorizedSignatureUrl || SATYAM_SIGNATURE_DATA_URI,
    includeSignature: activeQuote?.includeSignature ?? true,
  };

  const handleAddItem = (room = 'Living Room') => {
    const newItem: QuoteRoomItem = {
      id: `item-${Date.now()}`,
      room,
      item: 'Custom Millwork Deliverable',
      specification: '18mm BWP Marine Plywood with 1.0mm decorative laminate',
      length: 6.0,
      width: 6.0,
      dimension: '6.0 ft × 6.0 ft (36 SQFT)',
      quantity: 36,
      unit: 'SQFT',
      rate: 1450,
      amount: 52200,
    };
    setItems([...items, newItem]);
  };

  const handleUpdateItem = (id: string, updates: Partial<QuoteRoomItem>) => {
    setItems((prev) =>
      prev.map((it) => {
        if (it.id !== id) return it;
        const updated = { ...it, ...updates };
        if ('length' in updates || 'width' in updates) {
          const l = Number(updated.length) || 0;
          const w = Number(updated.width) || 0;
          if (l > 0 && w > 0) {
            updated.quantity = Number((l * w).toFixed(2));
            updated.dimension = `${l} ft × ${w} ft (${updated.quantity} SQFT)`;
          }
        }
        updated.amount = updated.quantity * updated.rate;
        return updated;
      })
    );
  };

  const handleDeleteItem = (id: string) => {
    setItems((prev) => prev.filter((it) => it.id !== id));
  };

  const [activeEditorTier, setActiveEditorTier] = useState<'basic' | 'premium' | 'luxury'>('premium');
  const [activeEditorBhk, setActiveEditorBhk] = useState<'1bhk' | '2bhk' | '3bhk'>('2bhk');

  const handleLoadTemplate = (bhk: '1bhk' | '2bhk' | '3bhk', tier: 'basic' | 'premium' | 'luxury' = activeEditorTier) => {
    setActiveEditorBhk(bhk);
    const tpl = bhk === '1bhk' ? TEMPLATE_1BHK : bhk === '2bhk' ? TEMPLATE_2BHK : TEMPLATE_3BHK;
    const templateRows = buildBoqRowsFromTemplate(tpl, tier);
    const convertedItems: QuoteRoomItem[] = templateRows.map((r) => ({
      id: r.id,
      room: r.room,
      item: r.item,
      specification: r.specification,
      length: r.length,
      width: r.width,
      dimension: `${r.length} ft × ${r.width} ft (${r.quantity} SQFT)`,
      quantity: r.quantity,
      unit: r.unit || 'SQFT',
      rate: r.unitRate,
      amount: r.quantity * r.unitRate,
    }));
    setItems(convertedItems);
    toast.success(`Loaded ${tpl.title} (${tier.toUpperCase()}) with ${convertedItems.length} items.`);
  };

  const handleSwitchTier = (tier: 'basic' | 'premium' | 'luxury') => {
    setActiveEditorTier(tier);
    const tpl = activeEditorBhk === '1bhk' ? TEMPLATE_1BHK : activeEditorBhk === '2bhk' ? TEMPLATE_2BHK : TEMPLATE_3BHK;
    const rows = items.map((it) => ({
      id: it.id,
      room: it.room,
      item: it.item,
      specification: it.specification,
      length: it.length,
      width: it.width,
      quantity: it.quantity,
      unit: it.unit || 'SQFT',
      unitRate: it.rate,
      materialGrade: tier,
    }));
    const updated = updateRowsTier(rows as any, tier, tpl);
    const newItems: QuoteRoomItem[] = updated.map((r) => ({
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
    }));
    setItems(newItems);
    toast.success(`Updated all line items to ${tier.toUpperCase()} price list.`);
  };

  const handleSaveQuotation = () => {
    const lead = leads.find((l) => l.id === selectedLeadId) || leads[0];
    const newQuote = addQuotation({
      leadId: lead.id,
      leadName: lead.name,
      version: (activeQuote?.version || 1) + 1,
      title: `${lead.name} — EUS Master BOQ v2.0`,
      lineItems: items,
      discountPercent,
      discountAmount,
      discountApprovalStatus: requiresApproval ? 'pending' : 'not_needed',
      discountRequestedNote: discountReason,
      gstPercent: 18,
      gstAmount,
      subtotal,
      total,
      status: requiresApproval ? 'pending_approval' : 'draft',
      validUntil: formatISO(addDays(new Date(), 15)),
      createdBy: currentUser.id,
      authorizedSignatoryName: 'Satyam Raj',
      authorizedSignatureUrl: SATYAM_SIGNATURE_DATA_URI,
      includeSignature: true,
    });

    setSelectedQuoteId(newQuote.id);
    toast.success('Quotation proposal saved successfully!', {
      description: `Reference: ${newQuote.title} (${newQuote.status.replace('_', ' ')})`,
    });
  };

  const handlePrint = () => {
    const originalTitle = document.title;
    document.title = ' ';
    window.print();
    setTimeout(() => {
      document.title = originalTitle;
    }, 1000);
  };

  return (
    <div className="p-4 sm:p-6 md:p-8 space-y-6 max-w-7xl mx-auto select-none print:p-0 print:m-0">
      {/* 1. Header (hidden in print) */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-border/80 pb-4 print:hidden">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-mono uppercase tracking-wider bg-gold/15 text-gold border border-gold/30 font-semibold">
              EUS INTERIOR • ESTIMATION & BOQ SUITE
            </span>
            <span className="text-[10px] font-mono text-muted-text">
              www.eusinterior.in
            </span>
          </div>
          <h1 className="font-serif text-2xl sm:text-3xl font-semibold text-ink tracking-tight">
            Client Quotations & Master BOQ Dossier
          </h1>
          <p className="text-xs sm:text-sm text-muted-text mt-0.5">
            Turnkey architectural estimates, high-res branded printouts, and Master BOQ rate configurations.
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <select
            value={selectedQuoteId}
            onChange={(e) => {
              setSelectedQuoteId(e.target.value);
              const q = quotations.find((it) => it.id === e.target.value);
              if (q) {
                setItems(q.lineItems);
                setDiscountPercent(q.discountPercent);
              }
            }}
            className="h-9 rounded-input border border-border bg-surface px-2.5 text-xs text-ink focus:border-bronze"
          >
            {quotations.map((q) => (
              <option key={q.id} value={q.id}>
                {q.leadName} (v{q.version}) • {q.status}
              </option>
            ))}
          </select>

          <button
            onClick={() => setIsBoqModalOpen(true)}
            className="btn-gold-luxe px-3 py-2 rounded-input text-xs font-bold shadow-gold-sm flex items-center gap-1.5"
          >
            <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
            <span>New BOQ Proposal</span>
          </button>

          <Button variant="outline" size="sm" onClick={handlePrint} className="text-xs border-gold/40 text-gold hover:bg-gold/10">
            <Printer className="w-3.5 h-3.5 mr-1.5" />
            Print / Save PDF
          </Button>

          <Button variant="bronze-glow" size="sm" onClick={handleSaveQuotation} className="text-xs">
            <FileText className="w-3.5 h-3.5 mr-1.5" />
            Save Quote
          </Button>
        </div>
      </div>

      {/* View Switcher Tabs (hidden in print) */}
      <div className="flex items-center justify-between border-b border-border/80 pb-2 print:hidden flex-wrap gap-2">
        <div className="flex items-center gap-2">
          <button
            onClick={() => setActiveView('estimates')}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold transition-all ${
              activeView === 'estimates'
                ? 'bg-ink text-gold border border-gold/40 shadow-gold-sm'
                : 'text-muted-text hover:text-ink hover:bg-surface-subtle'
            }`}
          >
            <FileText className="w-4 h-4" />
            <span>Client BOQ Proposal ({quotations.length})</span>
          </button>

          <button
            onClick={() => setActiveView('rate_card')}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold transition-all ${
              activeView === 'rate_card'
                ? 'bg-ink text-gold border border-gold/40 shadow-gold-sm'
                : 'text-muted-text hover:text-ink hover:bg-surface-subtle'
            }`}
          >
            <Calculator className="w-4 h-4" />
            <span>Master BOQ Catalog & SQ FT Rates</span>
          </button>
        </div>

        {/* Sub-view toggle when in Estimates View */}
        {activeView === 'estimates' && (
          <div className="flex items-center gap-1.5 bg-surface-subtle p-1 rounded-lg border border-border text-xs">
            <button
              onClick={() => setDossierMode('dossier')}
              className={`flex items-center gap-1.5 px-3 py-1 rounded font-medium transition-all ${
                dossierMode === 'dossier'
                  ? 'bg-gold text-charcoal font-bold shadow-xs'
                  : 'text-muted-text hover:text-ink'
              }`}
            >
              <Eye className="w-3.5 h-3.5" />
              <span>Official Printout Dossier</span>
            </button>
            <button
              onClick={() => setDossierMode('editor')}
              className={`flex items-center gap-1.5 px-3 py-1 rounded font-medium transition-all ${
                dossierMode === 'editor'
                  ? 'bg-gold text-charcoal font-bold shadow-xs'
                  : 'text-muted-text hover:text-ink'
              }`}
            >
              <Edit3 className="w-3.5 h-3.5" />
              <span>Interactive Line Editor</span>
            </button>
          </div>
        )}
      </div>

      {activeView === 'rate_card' ? (
        <BoqRateCardManager />
      ) : dossierMode === 'dossier' ? (
        /* Top-Notch Official Letterhead Dossier View */
        <div className="space-y-4">
          <div className="flex items-center justify-between p-3 rounded-card bg-amber-500/10 border border-amber-500/30 text-amber-200 text-xs print:hidden">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-gold shrink-0" />
              <span>
                <strong>Official Printout Preview:</strong> Attached EUS Interior gold insignia logo, room summaries, BWP IS:710 construction standards, and warranty certificates.
              </span>
            </div>
            <Button
              variant="bronze-glow"
              size="sm"
              onClick={handlePrint}
              className="text-xs shadow-gold-sm"
            >
              <Printer className="w-3.5 h-3.5 mr-1" />
              Print / Save as PDF
            </Button>
          </div>

          <BoqPrintDossier
            quote={currentWorkingQuote}
            consultant={currentUser}
          />
        </div>
      ) : (
        /* Interactive Editor Mode */
        <div className="card-studio p-6 sm:p-8 space-y-6 bg-surface shadow-elevated border border-border/80">
          <div className="flex items-center justify-between border-b border-border/80 pb-4">
            <div>
              <h2 className="font-serif font-bold text-lg text-ink">
                Interactive Line Item Editor: {currentWorkingQuote.title}
              </h2>
              <p className="text-xs text-muted-text">
                Add, modify or adjust line items, specifications, quantities and rates.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <select
                onChange={(e) => {
                  if (e.target.value) handleAddItem(e.target.value);
                }}
                className="h-8 rounded-input border border-border bg-surface px-2.5 text-xs text-ink font-medium"
                defaultValue=""
              >
                <option value="" disabled>
                  + Add Room Scope...
                </option>
                {ROOM_TEMPLATES.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Saved End-to-End Turnkey Templates & Price Lists */}
          <div className="p-4 rounded-xl bg-gradient-to-r from-amber-950/20 via-surface to-amber-950/20 border border-gold/40 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Home className="w-4 h-4 text-gold shrink-0" />
                <span className="font-serif font-bold text-xs text-ink">
                  End-to-End Turnkey Interior Templates:
                </span>
                <span className="text-[10px] uppercase font-mono px-2 py-0.5 rounded-full bg-gold/15 text-gold border border-gold/30 font-bold">
                  Editable 1BHK / 2BHK / 3BHK
                </span>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2 border-t border-border/60">
              {/* BHK Selector */}
              <div>
                <span className="text-[10px] uppercase font-mono text-muted-text block mb-1 font-bold">
                  Load Saved Template:
                </span>
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => handleLoadTemplate('1bhk')}
                    className={`px-3 py-1.5 rounded-lg border text-xs font-serif font-bold transition-all ${
                      activeEditorBhk === '1bhk'
                        ? 'border-gold bg-gold/15 text-gold ring-1 ring-gold shadow-gold-sm'
                        : 'border-border bg-surface hover:bg-surface-subtle text-ink'
                    }`}
                  >
                    1 BHK (~500 SQFT)
                  </button>
                  <button
                    type="button"
                    onClick={() => handleLoadTemplate('2bhk')}
                    className={`px-3 py-1.5 rounded-lg border text-xs font-serif font-bold transition-all ${
                      activeEditorBhk === '2bhk'
                        ? 'border-gold bg-gold/15 text-gold ring-1 ring-gold shadow-gold-sm'
                        : 'border-border bg-surface hover:bg-surface-subtle text-ink'
                    }`}
                  >
                    2 BHK (~780 SQFT)
                  </button>
                  <button
                    type="button"
                    onClick={() => handleLoadTemplate('3bhk')}
                    className={`px-3 py-1.5 rounded-lg border text-xs font-serif font-bold transition-all ${
                      activeEditorBhk === '3bhk'
                        ? 'border-gold bg-gold/15 text-gold ring-1 ring-gold shadow-gold-sm'
                        : 'border-border bg-surface hover:bg-surface-subtle text-ink'
                    }`}
                  >
                    3 BHK (~1,250 SQFT)
                  </button>
                </div>
              </div>

              {/* Price Tier Selector */}
              <div>
                <span className="text-[10px] uppercase font-mono text-muted-text block mb-1 font-bold">
                  Price List / Specification:
                </span>
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => handleSwitchTier('basic')}
                    className={`px-3 py-1.5 rounded-lg border text-xs font-serif font-bold transition-all ${
                      activeEditorTier === 'basic'
                        ? 'border-emerald-500 bg-emerald-500/15 text-emerald-300 ring-1 ring-emerald-500'
                        : 'border-border bg-surface hover:bg-surface-subtle text-ink'
                    }`}
                  >
                    Basic (MR Ply)
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSwitchTier('premium')}
                    className={`px-3 py-1.5 rounded-lg border text-xs font-serif font-bold transition-all ${
                      activeEditorTier === 'premium'
                        ? 'border-gold bg-gold/15 text-gold ring-1 ring-gold shadow-gold-sm'
                        : 'border-border bg-surface hover:bg-surface-subtle text-ink'
                    }`}
                  >
                    Premium (Marine BWP)
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSwitchTier('luxury')}
                    className={`px-3 py-1.5 rounded-lg border text-xs font-serif font-bold transition-all ${
                      activeEditorTier === 'luxury'
                        ? 'border-amber-400 bg-amber-400/20 text-amber-200 ring-1 ring-amber-400 shadow-gold-sm'
                        : 'border-border bg-surface hover:bg-surface-subtle text-ink'
                    }`}
                  >
                    Luxury (Club Prime)
                  </button>
                </div>
              </div>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-border bg-surface-subtle/50 text-[10px] uppercase tracking-wider text-muted-text font-semibold">
                  <th className="py-2.5 px-3">Room / Category</th>
                  <th className="py-2.5 px-3">Item & Detailed Specification</th>
                  <th className="py-2.5 px-3 text-center">Length × Width (ft)</th>
                  <th className="py-2.5 px-3 text-right">Area (SQFT)</th>
                  <th className="py-2.5 px-3 text-right">Rate (₹/Sqft)</th>
                  <th className="py-2.5 px-3 text-right">Amount (₹)</th>
                  <th className="py-2.5 px-3 w-10 text-center"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60">
                {items.map((it) => (
                  <tr key={it.id} className="hover:bg-surface-subtle/40">
                    <td className="py-3 px-3">
                      <input
                        type="text"
                        value={it.room}
                        onChange={(e) => handleUpdateItem(it.id, { room: e.target.value })}
                        className="w-32 bg-transparent border-b border-border/60 focus:border-gold outline-none text-xs font-semibold text-ink"
                      />
                    </td>
                    <td className="py-3 px-3">
                      <input
                        type="text"
                        value={it.item}
                        onChange={(e) => handleUpdateItem(it.id, { item: e.target.value })}
                        className="w-full bg-transparent border-b border-border/60 focus:border-gold outline-none text-xs font-serif font-bold text-ink"
                      />
                      <input
                        type="text"
                        value={it.specification}
                        onChange={(e) => handleUpdateItem(it.id, { specification: e.target.value })}
                        className="w-full bg-transparent border-b border-border/40 focus:border-gold outline-none text-[11px] text-muted-text mt-1"
                      />
                    </td>
                    <td className="py-3 px-3 text-center">
                      <div className="flex items-center justify-center gap-1 font-mono text-xs">
                        <input
                          type="number"
                          step={0.1}
                          min={0.1}
                          placeholder="L"
                          title="Length (ft)"
                          value={it.length ?? ''}
                          onChange={(e) => handleUpdateItem(it.id, { length: Number(e.target.value) || 0 })}
                          className="w-14 bg-surface border border-border rounded px-1.5 py-0.5 text-center text-ink focus:border-gold outline-none"
                        />
                        <span className="text-muted-text font-serif">×</span>
                        <input
                          type="number"
                          step={0.1}
                          min={0.1}
                          placeholder="W"
                          title="Width (ft)"
                          value={it.width ?? ''}
                          onChange={(e) => handleUpdateItem(it.id, { width: Number(e.target.value) || 0 })}
                          className="w-14 bg-surface border border-border rounded px-1.5 py-0.5 text-center text-ink focus:border-gold outline-none"
                        />
                        <span className="text-[10px] text-muted-text">ft</span>
                      </div>
                    </td>
                    <td className="py-3 px-3 text-right">
                      <div className="font-mono text-xs font-semibold text-ink">
                        {it.quantity} <span className="text-[10px] text-muted-text font-normal">SQFT</span>
                      </div>
                    </td>
                    <td className="py-3 px-3 text-right">
                      <input
                        type="number"
                        step={50}
                        value={it.rate}
                        onChange={(e) => handleUpdateItem(it.id, { rate: Number(e.target.value) })}
                        className="w-24 bg-surface border border-border rounded px-1.5 py-0.5 text-right font-mono text-xs text-ink focus:border-gold outline-none"
                      />
                    </td>
                    <td className="py-3 px-3 text-right font-serif font-bold text-ink tabular-nums">
                      {formatINR(it.amount, false, currency)}
                    </td>
                    <td className="py-3 px-3 text-center">
                      <button
                        onClick={() => handleDeleteItem(it.id)}
                        className="text-muted-text hover:text-status-clay p-1"
                        title="Delete Item"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="pt-4 border-t border-border flex flex-col md:flex-row justify-between gap-6">
            <div className="w-full md:w-80 space-y-3">
              <div className="p-3.5 rounded-card border border-border bg-surface-subtle/40 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-ink">Discount Concession</span>
                  <span className="text-[10px] text-muted-text font-mono">
                    Approval Cap: {maxDiscountPercent}%
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min="0"
                    max="25"
                    step="0.5"
                    value={discountPercent}
                    onChange={(e) => setDiscountPercent(Number(e.target.value))}
                    className="w-20 h-8 rounded-input border border-border bg-surface px-2 text-xs font-bold text-ink text-right"
                  />
                  <span className="text-xs font-semibold text-ink">% concession</span>
                </div>
              </div>
            </div>

            <div className="w-full md:w-80 space-y-2 text-xs">
              <div className="flex justify-between py-1 border-b border-border/60">
                <span className="text-muted-text">Gross Subtotal:</span>
                <span className="font-mono font-medium text-ink tabular-nums">
                  {formatINR(subtotal, false, currency)}
                </span>
              </div>

              {discountPercent > 0 && (
                <div className="flex justify-between py-1 border-b border-border/60 text-status-clay font-medium">
                  <span>Concession ({discountPercent}%):</span>
                  <span className="font-mono tabular-nums">-{formatINR(discountAmount, false, currency)}</span>
                </div>
              )}

              <div className="flex justify-between py-1 border-b border-border/60">
                <span className="text-muted-text">Taxable Base:</span>
                <span className="font-mono text-ink tabular-nums">
                  {formatINR(postDiscountSubtotal, false, currency)}
                </span>
              </div>

              <div className="flex justify-between py-1 border-b border-border/60">
                <span className="text-muted-text">Central GST (CGST @ 9%):</span>
                <span className="font-mono text-ink tabular-nums">
                  +{formatINR(cgstAmount, false, currency)}
                </span>
              </div>

              <div className="flex justify-between py-1 border-b border-border/60">
                <span className="text-muted-text">State GST (SGST @ 9%):</span>
                <span className="font-mono text-ink tabular-nums">
                  +{formatINR(sgstAmount, false, currency)}
                </span>
              </div>

              <div className="flex justify-between py-2.5 border-t-2 border-gold/40 text-sm">
                <span className="font-serif font-bold text-ink">Total Investment:</span>
                <span className="font-serif font-bold text-gold-gradient text-lg tabular-nums">
                  {formatINR(total, false, currency)}
                </span>
              </div>
            </div>
          </div>
        </div>
      )}

      <BoqBuilderModal
        isOpen={isBoqModalOpen}
        onClose={() => setIsBoqModalOpen(false)}
        lead={leads.find((l) => l.id === selectedLeadId)}
        onCreated={(created) => {
          setSelectedQuoteId(created.id);
          setItems(created.lineItems);
          setDiscountPercent(created.discountPercent);
          setActiveView('estimates');
          setDossierMode('dossier');
        }}
      />
    </div>
  );
}
