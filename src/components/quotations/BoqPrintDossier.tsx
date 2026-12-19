import React from 'react';
import { Quotation, QuoteRoomItem, User } from '@/types';
import { formatCurrency, numberToIndianWords } from '@/lib/utils';
import { useUiStore } from '@/store/useUiStore';
import { useLeadStore } from '@/store/useLeadStore';
import { SATYAM_SIGNATURE_DATA_URI } from '@/assets/satyamSignature';
import {
  ShieldCheck,
  Award,
  Clock,
  CheckCircle2,
  Building2,
  Phone,
  Mail,
  Globe,
  MapPin,
  Sparkles,
  FileCheck,
  UserCheck,
  Layers,
  FileText,
  Calendar,
  Calculator,
} from 'lucide-react';

interface BoqPrintDossierProps {
  quote: Quotation;
  consultant?: User;
  onClose?: () => void;
}

export interface ItemDimensionDetails {
  length: number;
  width: number;
  area: number;
  unit: string;
  calcFormula: string;
}

/**
 * Robust dimension parser guaranteeing Length (L), Width (W), Area, and Formula
 * for every line item without exception.
 */
export function getItemDimensionDetails(item: QuoteRoomItem): ItemDimensionDetails {
  let length = Number(item.length) || 0;
  let width = Number(item.width) || 0;
  let area = Number(item.quantity) || 0;
  const unit = item.unit || 'SQFT';

  // 1. If length and width are explicitly defined and positive
  if (length > 0 && width > 0) {
    if (area <= 0) {
      area = Math.round(length * width * 100) / 100;
    }
  } else if (item.dimension) {
    // 2. Parse from dimension string (e.g. "10 ft × 6 ft", "10.0 x 6.0", "18' x 7.5'")
    const match = item.dimension.match(/([\d.]+)\s*(?:ft|')?\s*[×x*]\s*([\d.]+)/i);
    if (match) {
      length = parseFloat(match[1]);
      width = parseFloat(match[2]);
      if (area <= 0) {
        area = Math.round(length * width * 100) / 100;
      }
    }
  }

  // 3. Fallback when length/width is missing but area/quantity is present
  if ((length <= 0 || width <= 0) && area > 0) {
    if (area >= 40) {
      width = 8.0; // standard 8ft height
      length = Math.round((area / width) * 10) / 10;
    } else if (area >= 15) {
      width = 5.0;
      length = Math.round((area / width) * 10) / 10;
    } else {
      length = Math.round(Math.sqrt(area) * 10) / 10;
      width = Math.round((area / (length || 1)) * 10) / 10;
    }
  }

  // 4. Default baseline fallback if completely missing
  if (length <= 0) length = 6.0;
  if (width <= 0) width = 6.0;
  if (area <= 0) area = Math.round(length * width * 100) / 100;

  const calcFormula = `${length} ft × ${width} ft = ${area} ${unit}`;

  return {
    length,
    width,
    area,
    unit,
    calcFormula,
  };
}

export function BoqPrintDossier({ quote, consultant, onClose }: BoqPrintDossierProps) {
  const currency = useUiStore((s) => s.currency);

  // Suppress browser default page title header during printout
  React.useEffect(() => {
    let originalTitle = document.title;
    const handleBefore = () => {
      originalTitle = document.title;
      document.title = ' ';
    };
    const handleAfter = () => {
      document.title = originalTitle;
    };
    window.addEventListener('beforeprint', handleBefore);
    window.addEventListener('afterprint', handleAfter);
    return () => {
      window.removeEventListener('beforeprint', handleBefore);
      window.removeEventListener('afterprint', handleAfter);
    };
  }, []);

  // Group line items by room
  const itemsByRoom = React.useMemo(() => {
    const grouped: Record<string, QuoteRoomItem[]> = {};
    (quote.lineItems || []).forEach((item) => {
      const room = item.room || 'General Architecture';
      if (!grouped[room]) {
        grouped[room] = [];
      }
      grouped[room].push(item);
    });
    return grouped;
  }, [quote.lineItems]);

  // Compute room totals, room areas, and overall project square footage
  const { roomTotals, roomAreas, totalProjectArea } = React.useMemo(() => {
    const totals: Record<string, number> = {};
    const areas: Record<string, number> = {};
    let totalArea = 0;

    Object.entries(itemsByRoom).forEach(([room, items]) => {
      let rSum = 0;
      let rArea = 0;
      items.forEach((it) => {
        const dims = getItemDimensionDetails(it);
        const itemAmt = it.amount || dims.area * (it.rate || 0);
        rSum += itemAmt;
        rArea += dims.area;
      });
      totals[room] = rSum;
      areas[room] = Math.round(rArea * 100) / 100;
      totalArea += rArea;
    });

    return {
      roomTotals: totals,
      roomAreas: areas,
      totalProjectArea: Math.round(totalArea * 100) / 100,
    };
  }, [itemsByRoom]);

  const totalItemsCount = (quote.lineItems || []).length;
  const subtotal = quote.subtotal || 0;
  const discountAmount = quote.discountAmount || 0;
  const taxableAmount = subtotal - discountAmount;

  // Separate CGST (9%) + SGST (9%)
  const cgstAmount = Math.round(taxableAmount * 0.09);
  const sgstAmount = Math.round(taxableAmount * 0.09);
  const totalGstAmount = cgstAmount + sgstAmount;
  const grandTotal = taxableAmount + totalGstAmount;

  const averageRatePerSqft = totalProjectArea > 0 ? Math.round(subtotal / totalProjectArea) : 0;

  const showSignature = quote.includeSignature !== false;
  const signatoryName = quote.authorizedSignatoryName || 'Satyam Raj';
  const signatoryTitle = 'Founder & Principal Director';
  const signatureSrc =
    quote.authorizedSignatureUrl && quote.authorizedSignatureUrl.startsWith('data:')
      ? quote.authorizedSignatureUrl
      : consultant?.signatureUrl && consultant.signatureUrl.startsWith('data:')
        ? consultant.signatureUrl
        : SATYAM_SIGNATURE_DATA_URI;
  const currentDateFormatted = new Date(quote.createdAt || Date.now()).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });

  // Client Details resolution from Lead Store
  const leads = useLeadStore((s) => s.leads);
  const lead = React.useMemo(() => {
    return leads.find(
      (l) => l.id === quote.leadId || l.name.toLowerCase().trim() === (quote.leadName || '').toLowerCase().trim()
    );
  }, [leads, quote.leadId, quote.leadName]);

  const clientName = quote.leadName || lead?.name || 'Private Mandate Client';
  const clientCompany = lead?.companyName;
  const clientPhone = lead?.phone;
  const clientEmail = lead?.email;
  const clientLocation = lead ? `${lead.locality ? lead.locality + ', ' : ''}${lead.city || 'Pune'}` : undefined;
  const clientProperty = lead ? `${lead.propertyType}${lead.carpetArea ? ` • ${lead.carpetArea} sq ft` : ''}` : undefined;

  return (
    <div className="print-document-container bg-white text-gray-900 font-sans p-6 sm:p-10 max-w-5xl mx-auto shadow-2xl rounded-2xl border border-amber-500/30 print:shadow-none print:border-none print:p-0 print:m-0 relative">
      {/* =========================================================================
          PAGE 1: HAUTE COUTURE ARCHITECTURAL COVER PAGE (FIRST PAGE)
          Centered Company Logo, Company Name, Proposal Title & Contact Details
          ========================================================================= */}
      <section className="print-page-break-after min-h-[920px] print:min-h-[285mm] flex flex-col justify-between items-center text-center p-8 sm:p-12 mb-8 rounded-2xl border-2 border-amber-600/40 bg-gradient-to-b from-white via-amber-50/15 to-white relative shadow-xs">
        {/* Subtle decorative corner framing */}
        <div className="absolute top-4 left-4 w-12 h-12 border-t-2 border-l-2 border-amber-600/60 pointer-events-none" />
        <div className="absolute top-4 right-4 w-12 h-12 border-t-2 border-r-2 border-amber-600/60 pointer-events-none" />
        <div className="absolute bottom-4 left-4 w-12 h-12 border-b-2 border-l-2 border-amber-600/60 pointer-events-none" />
        <div className="absolute bottom-4 right-4 w-12 h-12 border-b-2 border-r-2 border-amber-600/60 pointer-events-none" />

        {/* Top Header Tag */}
        <div className="pt-2">
          <span className="text-[11px] font-mono uppercase tracking-[0.25em] text-amber-900 font-bold px-3 py-1 rounded-full bg-amber-100/80 border border-amber-400/60">
            OFFICIAL ARCHITECTURAL DOSSIER • CONFIDENTIAL
          </span>
        </div>

        {/* Center: Company Logo, Name & Title */}
        <div className="my-auto py-8 space-y-6 max-w-2xl mx-auto">
          {/* Centered Logo */}
          <div className="mx-auto w-32 h-32 sm:w-36 sm:h-36 rounded-3xl bg-white p-3 border-2 border-amber-500/80 shadow-md flex items-center justify-center">
            <img
              src="/logo.png"
              alt="EUS Interior"
              className="w-full h-full object-contain"
              onError={(e) => {
                (e.target as HTMLElement).style.display = 'none';
                const fb = (e.target as HTMLElement).nextElementSibling;
                if (fb) (fb as HTMLElement).style.display = 'flex';
              }}
            />
            <div
              style={{ display: 'none' }}
              className="w-full h-full flex flex-col items-center justify-center text-center p-1 text-amber-900"
            >
              <Sparkles className="w-8 h-8 text-amber-700 mb-1" />
              <span className="font-serif font-black text-lg tracking-wider">EUS</span>
              <span className="text-[9px] font-mono tracking-widest text-amber-800 uppercase">INTERIOR</span>
            </div>
          </div>

          {/* Centered Company Name */}
          <div className="space-y-1.5">
            <h1 className="font-serif text-3xl sm:text-4xl md:text-5xl font-black tracking-widest text-gray-950 uppercase">
              EUS INTERIOR
            </h1>
            <p className="text-xs sm:text-sm font-serif italic text-amber-900 font-semibold tracking-wide">
              Bespoke Interior Architecture, Modular Joinery & Turnkey Execution
            </p>
          </div>

          {/* Ornamental Divider */}
          <div className="flex items-center justify-center gap-3 py-1">
            <div className="w-16 h-[1.5px] bg-gradient-to-r from-transparent to-amber-600" />
            <div className="w-2 h-2 rotate-45 bg-amber-600" />
            <div className="w-16 h-[1.5px] bg-gradient-to-l from-transparent to-amber-600" />
          </div>

          {/* Document Title */}
          <div className="space-y-2">
            <h2 className="font-serif text-xl sm:text-2xl font-bold text-gray-900 uppercase tracking-wide">
              Turnkey Interior Estimate & Bill of Quantities (BOQ)
            </h2>
            <p className="text-xs font-mono text-gray-600">
              Proposal Reference: <strong className="text-gray-900">{quote.id.replace('quote-', 'EUS-BOQ-2026-')}</strong>
            </p>
          </div>

          {/* PROPOSAL FOR: CLIENT NAME & DETAILS CARD */}
          <div className="w-full max-w-lg mx-auto rounded-2xl bg-white border-2 border-amber-500/60 shadow-sm p-6 text-left space-y-3.5">
            <div className="flex items-center justify-between border-b border-amber-200/80 pb-2.5">
              <span className="text-[11px] font-mono font-bold uppercase tracking-widest text-amber-900 flex items-center gap-1.5">
                <UserCheck className="w-4 h-4 text-amber-700" />
                Proposal For:
              </span>
              <span className="text-[10px] font-mono text-gray-500">
                Ref: {quote.id.replace('quote-', 'EUS-BOQ-2026-')}
              </span>
            </div>

            {/* Client Name & Company */}
            <div className="space-y-0.5">
              <h3 className="font-serif font-black text-2xl text-gray-950 tracking-tight">
                {clientName}
              </h3>
              {clientCompany && (
                <p className="text-xs font-semibold text-amber-900 font-serif flex items-center gap-1">
                  <Building2 className="w-3.5 h-3.5 text-amber-700" />
                  {clientCompany}
                </p>
              )}
            </div>

            {/* Client Contact & Location Details */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 text-xs border-t border-gray-100">
              {clientPhone && (
                <div className="space-y-0.5">
                  <span className="text-[10px] font-mono uppercase text-gray-500 block">Contact Phone:</span>
                  <span className="font-mono font-semibold text-gray-900 flex items-center gap-1">
                    <Phone className="w-3 h-3 text-amber-700" />
                    {clientPhone}
                  </span>
                </div>
              )}

              {clientEmail && (
                <div className="space-y-0.5">
                  <span className="text-[10px] font-mono uppercase text-gray-500 block">Email Address:</span>
                  <span className="font-mono text-gray-800 truncate block">
                    {clientEmail}
                  </span>
                </div>
              )}

              {clientLocation && (
                <div className="space-y-0.5">
                  <span className="text-[10px] font-mono uppercase text-gray-500 block">Project Location:</span>
                  <span className="font-medium text-gray-900 flex items-center gap-1">
                    <MapPin className="w-3 h-3 text-amber-700 shrink-0" />
                    {clientLocation}
                  </span>
                </div>
              )}

              {clientProperty && (
                <div className="space-y-0.5">
                  <span className="text-[10px] font-mono uppercase text-gray-500 block">Property & Scope:</span>
                  <span className="font-medium text-gray-900">
                    {clientProperty}
                  </span>
                </div>
              )}
            </div>

            {/* Proposal Dates */}
            <div className="pt-2.5 border-t border-amber-200/80 flex items-center justify-between text-[11px] font-mono text-gray-700 bg-amber-50/60 p-2.5 rounded-xl">
              <span className="flex items-center gap-1">
                <Calendar className="w-3.5 h-3.5 text-amber-700" />
                Issue Date: <strong className="text-gray-950 font-bold">{currentDateFormatted}</strong>
              </span>
              <span>
                Valid Until: <strong className="text-amber-900 font-bold">{quote.validUntil || '30 Days'}</strong>
              </span>
            </div>
          </div>
        </div>

        {/* Bottom: Centered Company Contact Details */}
        <div className="pb-3 border-t border-amber-300/80 pt-4 w-full max-w-2xl mx-auto space-y-1 text-xs">
          <p className="font-serif font-bold text-gray-950 text-sm tracking-wide uppercase">
            EUS Interior Studio
          </p>
          <p className="text-gray-700 text-[11px] leading-tight">
            Office No. 424–427, Vardhaman Moonstone Buzz, Bapu Buwaji Nagar, Tathawade, Pune - 411033, Maharashtra
          </p>
          <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-[11px] font-mono text-gray-700 pt-1">
            <span className="flex items-center gap-1 font-semibold text-gray-950">
              <Phone className="w-3.5 h-3.5 text-amber-700" />
              +91 84211 19083
            </span>
            <span>•</span>
            <span className="flex items-center gap-1">
              <Mail className="w-3.5 h-3.5 text-amber-700" />
              eusinterior@gmail.com
            </span>
            <span>•</span>
            <span className="flex items-center gap-1">
              <Globe className="w-3.5 h-3.5 text-amber-700" />
              www.eusinterior.in
            </span>
          </div>
        </div>
      </section>

      {/* =========================================================================
          PAGE 2+: DETAILED BILL OF QUANTITIES & SPECIFICATIONS
          ========================================================================= */}
      <div className="space-y-6">
        {/* Compact Header for Inner Pages */}
        <header className="relative z-10 border-b-2 border-amber-600/50 pb-4 mb-4">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-xl overflow-hidden bg-white p-1 border border-amber-500/70 shadow-xs flex items-center justify-center">
                <img src="/logo.png" alt="EUS Interior" className="w-full h-full object-contain" />
              </div>
              <div>
                <h2 className="font-serif text-lg font-black tracking-tight text-gray-950 uppercase">
                  EUS INTERIOR
                </h2>
                <p className="text-[10px] font-mono text-gray-600">
                  Tathawade, Pune • +91 84211 19083 • eusinterior@gmail.com
                </p>
              </div>
            </div>

            <div className="text-left sm:text-right text-xs font-mono">
              <span className="font-serif font-bold text-gray-950 block">
                {quote.leadName} • {quote.title}
              </span>
              <span className="text-[10px] text-gray-500">
                Ref: {quote.id.replace('quote-', 'EUS-BOQ-2026-')} • Issue Date: {currentDateFormatted}
              </span>
            </div>
          </div>
        </header>

        {/* PROJECT SCOPE & AREA METRICS SUMMARY KPI BAR */}
        <section className="relative z-10 grid grid-cols-2 sm:grid-cols-4 gap-3 p-3.5 rounded-xl bg-amber-50/70 border border-amber-200/90 text-xs font-mono shadow-xs print-avoid-break">
          <div>
            <span className="text-[10px] uppercase text-gray-500 block font-semibold">Total Deliverables</span>
            <strong className="text-sm font-serif text-gray-950 block mt-0.5">{totalItemsCount} Detailed Items</strong>
          </div>
          <div>
            <span className="text-[10px] uppercase text-gray-500 block font-semibold">Total Built-Up Scope</span>
            <strong className="text-sm font-serif text-amber-950 block mt-0.5">{totalProjectArea} SQFT</strong>
          </div>
          <div>
            <span className="text-[10px] uppercase text-gray-500 block font-semibold">Average Fit-Out Rate</span>
            <strong className="text-sm font-serif text-gray-950 block mt-0.5">₹{averageRatePerSqft.toLocaleString('en-IN')} / SQFT</strong>
          </div>
          <div>
            <span className="text-[10px] uppercase text-gray-500 block font-semibold">Turnkey Timeline</span>
            <strong className="text-sm font-serif text-emerald-950 block mt-0.5">6 - 8 Weeks Site Delivery</strong>
          </div>
        </section>

        {/* SCOPE DELIVERABLES TABLE (BY ROOM) */}
        <section className="relative z-10 space-y-5">
          <div className="flex items-center justify-between pb-1 border-b border-gray-200">
            <h3 className="font-serif font-bold text-xs uppercase tracking-wider text-gray-950 flex items-center gap-1.5">
              <Layers className="w-4 h-4 text-amber-700" />
              Itemized Architectural Deliverables & Scope of Joinery
            </h3>
            <span className="text-[10px] font-mono text-gray-500">
              {totalItemsCount} Total Items Documented • Full Dimension Transparency
            </span>
          </div>

          {Object.entries(itemsByRoom).map(([room, items], roomIdx) => {
            const roomSubtotal = roomTotals[room] || 0;
            const roomArea = roomAreas[room] || 0;
            return (
              <div key={room} className="rounded-xl border border-gray-200 overflow-hidden shadow-xs print-avoid-break">
                {/* Room Section Header */}
                <div className="bg-gradient-to-r from-amber-100/90 via-amber-50/70 to-amber-100/90 px-3.5 py-2.5 border-b border-amber-200/80 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="w-5 h-5 rounded-md bg-amber-600 text-white font-mono font-bold text-[10px] flex items-center justify-center">
                      {String(roomIdx + 1).padStart(2, '0')}
                    </span>
                    <span className="font-serif font-bold text-xs text-amber-950 uppercase tracking-wide">
                      {room}
                    </span>
                    <span className="text-[10px] font-mono text-gray-600">
                      ({items.length} {items.length === 1 ? 'item' : 'items'})
                    </span>
                  </div>
                  <div className="flex items-center gap-4 text-xs font-mono">
                    <span className="text-gray-700">
                      Room Area: <strong className="text-gray-950 font-bold">{roomArea} SQFT</strong>
                    </span>
                    <span className="text-amber-950 font-serif font-bold">
                      Room Total: {formatCurrency(roomSubtotal, false, currency)}
                    </span>
                  </div>
                </div>

                {/* Items Table with Full Detailed Columns */}
                <table className="w-full text-left border-collapse text-[11px]">
                  <thead>
                    <tr className="bg-amber-950 text-white font-mono text-[9px] uppercase tracking-wider print:bg-gray-100 print:text-gray-900 border-b border-gray-200">
                      <th className="py-2 px-2.5 w-7 text-center font-bold">#</th>
                      <th className="py-2 px-3 w-[25%] font-bold">Deliverable & Scope</th>
                      <th className="py-2 px-3 w-[28%] font-bold">Technical Specifications & Material</th>
                      <th className="py-2 px-2.5 w-[15%] text-center font-bold">Dimensions (L × W)</th>
                      <th className="py-2 px-2.5 w-[10%] text-center font-bold">Area (SQFT)</th>
                      <th className="py-2 px-2.5 w-[10%] text-right font-bold">Unit Rate</th>
                      <th className="py-2 px-3 w-[12%] text-right font-bold">Total Price</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {items.map((item, idx) => {
                      const dims = getItemDimensionDetails(item);
                      const itemAmt = item.amount || dims.area * (item.rate || 0);

                      return (
                        <tr key={item.id} className="hover:bg-amber-50/30 transition-colors">
                          {/* # Index */}
                          <td className="py-2 px-2.5 text-center font-mono text-gray-400 text-[10px] font-semibold align-top pt-2.5">
                            {idx + 1}
                          </td>

                          {/* Deliverable & Scope */}
                          <td className="py-2 px-3 align-top pt-2.5">
                            <span className="font-semibold text-gray-900 leading-snug block">
                              {item.item}
                            </span>
                            <span className="text-[9.5px] font-mono text-amber-900/80 font-medium block mt-0.5">
                              {room}
                            </span>
                          </td>

                          {/* Technical Specifications */}
                          <td className="py-2 px-3 text-gray-600 leading-snug text-[10.5px] align-top pt-2.5">
                            {item.specification || '18mm IS 303:2024 (BWP Grade) / IS 710:2024 (Marine Grade) Plywood with 1.0mm decorative laminate & soft-close fittings.'}
                          </td>

                          {/* Dimensions: Length (L) × Width (W) */}
                          <td className="py-2 px-2.5 text-center font-mono align-top pt-2.5">
                            <div className="inline-flex flex-col items-center justify-center bg-gray-50 border border-gray-200 px-2 py-1 rounded text-[10.5px]">
                              <div className="font-bold text-gray-900 whitespace-nowrap">
                                <span className="text-amber-800 font-semibold">L:</span> {dims.length} ft
                                <span className="text-gray-400 mx-1">×</span>
                                <span className="text-amber-800 font-semibold">W:</span> {dims.width} ft
                              </div>
                            </div>
                          </td>

                          {/* Total Area / SQFT */}
                          <td className="py-2 px-2.5 text-center font-mono align-top pt-2.5">
                            <span className="font-bold text-gray-950 text-[11px] block">
                              {dims.area} {dims.unit}
                            </span>
                            <span className="text-[9px] text-gray-400 block mt-0.5">
                              ({dims.length} × {dims.width})
                            </span>
                          </td>

                          {/* Unit Rate */}
                          <td className="py-2 px-2.5 text-right font-mono text-gray-700 tabular-nums whitespace-nowrap align-top pt-2.5">
                            <span className="font-semibold text-gray-900 text-[10.5px]">
                              ₹{item.rate?.toLocaleString('en-IN')}
                            </span>
                            <span className="text-[9px] text-gray-400 block">/{dims.unit}</span>
                          </td>

                          {/* Total Price */}
                          <td className="py-2 px-3 text-right font-mono tabular-nums whitespace-nowrap align-top pt-2.5">
                            <span className="font-bold text-gray-950 text-[11.5px] block">
                              ₹{itemAmt.toLocaleString('en-IN')}
                            </span>
                            <span className="text-[9px] text-gray-400 block mt-0.5">
                              {dims.area} × ₹{item.rate?.toLocaleString('en-IN')}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            );
          })}
        </section>

        {/* FINANCIAL SUMMARY & INVESTMENT AUDIT */}
        <section className="relative z-10 pt-2 border-t-2 border-amber-600/60 print-avoid-break">
          <div className="flex flex-col sm:flex-row items-stretch justify-between gap-5">
            {/* Amount in Indian Words */}
            <div className="flex-1 rounded-xl bg-gray-50 p-4 border border-gray-200 space-y-2 flex flex-col justify-between">
              <div>
                <span className="text-[10px] uppercase font-mono font-bold text-amber-900 tracking-wider flex items-center gap-1">
                  <ShieldCheck className="w-3.5 h-3.5 text-amber-700" />
                  Taxation & Value Endorsement
                </span>
                <p className="text-xs font-serif font-bold text-gray-950 mt-1.5 leading-snug capitalize">
                  {numberToIndianWords(grandTotal)}
                </p>
                <p className="text-[10.5px] text-gray-600 mt-1">
                  Price includes GST, design engineering, factory production, hardware, delivery, and turnkey on-site installation.
                </p>
              </div>

              <div className="pt-2 border-t border-gray-200 text-[10.5px] font-mono text-gray-500">
                <span>HSN/SAC Code: 995476 (Interior Decoration & Joinery Services)</span>
              </div>
            </div>

            {/* Numerical Totals Box */}
            <div className="w-full sm:w-80 print:w-80 shrink-0 rounded-xl border border-amber-300 bg-amber-50/50 p-4 space-y-2 text-xs shadow-xs">
              <div className="flex justify-between py-1 border-b border-amber-200/80 text-gray-700">
                <span>Gross Project Scope:</span>
                <span className="font-mono font-medium text-gray-900 tabular-nums">
                  {formatCurrency(subtotal, false, currency)}
                </span>
              </div>

              {discountAmount > 0 && (
                <div className="flex justify-between py-1 border-b border-amber-200/80 text-red-700 font-medium">
                  <span>Privilege Concession ({quote.discountPercent}%):</span>
                  <span className="font-mono tabular-nums">
                    - {formatCurrency(discountAmount, false, currency)}
                  </span>
                </div>
              )}

              <div className="flex justify-between py-1 border-b border-amber-200/80 text-gray-700">
                <span>Taxable Fit-Out Value:</span>
                <span className="font-mono font-medium text-gray-900 tabular-nums">
                  {formatCurrency(taxableAmount, false, currency)}
                </span>
              </div>

              <div className="flex justify-between py-1 border-b border-amber-200/80 text-gray-700 font-mono">
                <span>Central GST (CGST @ 9%):</span>
                <span className="font-medium text-gray-900 tabular-nums">
                  + {formatCurrency(cgstAmount, false, currency)}
                </span>
              </div>

              <div className="flex justify-between py-1 border-b border-amber-200/80 text-gray-700 font-mono">
                <span>State GST (SGST @ 9%):</span>
                <span className="font-medium text-gray-900 tabular-nums">
                  + {formatCurrency(sgstAmount, false, currency)}
                </span>
              </div>

              <div className="pt-2 border-t-2 border-amber-600/80 flex items-center justify-between">
                <div>
                  <span className="font-serif font-black text-sm text-gray-950 block uppercase">
                    Grand Total
                  </span>
                  <span className="text-[10px] font-mono text-gray-600">All Taxes & Delivery Included</span>
                </div>
                <span className="font-serif font-black text-xl text-amber-950 tabular-nums">
                  {formatCurrency(grandTotal, false, currency)}
                </span>
              </div>

              {showSignature && (
                <div className="pt-2 mt-1 border-t border-amber-200/80 flex items-center justify-between gap-2">
                  <div className="text-[10px] font-mono text-gray-600 leading-tight">
                    <span className="block font-semibold text-gray-900">For EUS Interior Studio</span>
                    <span>Authorized Signatory: {signatoryName}</span>
                  </div>
                  <img
                    src={signatureSrc}
                    alt={`${signatoryName} Signature`}
                    className="h-10 w-auto object-contain select-none pointer-events-none"
                  />
                </div>
              )}
            </div>
          </div>
        </section>

        {/* STRUCTURED PAYMENT MILESTONES (5% - 50% - 40% - 5%) */}
        <section className="relative z-10 p-4 rounded-xl bg-gray-50 border border-gray-200 print-avoid-break">
          <span className="font-serif font-bold text-xs text-gray-950 uppercase tracking-wider block mb-2">
            Structured Payment Phases (Turnkey Execution Schedule):
          </span>
          <div className="grid grid-cols-2 sm:grid-cols-4 print:grid-cols-4 gap-2 text-xs font-mono">
            <div className="p-2.5 rounded-lg bg-amber-50/80 border border-amber-300 text-amber-950 shadow-xs">
              <strong className="text-amber-900 block font-bold text-[11px]">5% Confirmation</strong>
              <span className="text-[10px] text-gray-700 block mt-0.5">Project Execution &amp; 3D Sign-off</span>
              <span className="font-serif font-bold text-xs text-amber-950 block mt-1">₹{Math.round(grandTotal * 0.05).toLocaleString('en-IN')}</span>
            </div>
            <div className="p-2.5 rounded-lg bg-white border border-gray-200 shadow-xs">
              <strong className="text-gray-900 block font-bold text-[11px]">50% Production</strong>
              <span className="text-[10px] text-gray-600 block mt-0.5">Material &amp; Factory Modular</span>
              <span className="font-serif font-bold text-xs text-gray-900 block mt-1">₹{Math.round(grandTotal * 0.50).toLocaleString('en-IN')}</span>
            </div>
            <div className="p-2.5 rounded-lg bg-white border border-gray-200 shadow-xs">
              <strong className="text-gray-900 block font-bold text-[11px]">40% Installation</strong>
              <span className="text-[10px] text-gray-600 block mt-0.5">On-Site Assembly &amp; Fit-Out</span>
              <span className="font-serif font-bold text-xs text-gray-900 block mt-1">₹{Math.round(grandTotal * 0.40).toLocaleString('en-IN')}</span>
            </div>
            <div className="p-2.5 rounded-lg bg-emerald-50/80 border border-emerald-300 text-emerald-950 shadow-xs">
              <strong className="text-emerald-900 block font-bold text-[11px]">5% Handover</strong>
              <span className="text-[10px] text-gray-700 block mt-0.5">Final Snags &amp; Key Handover</span>
              <span className="font-serif font-bold text-xs text-emerald-950 block mt-1">₹{Math.round(grandTotal * 0.05).toLocaleString('en-IN')}</span>
            </div>
          </div>
        </section>
      </div>

      {/* =========================================================================
          PAGE LAST: MATERIAL SPECIFICATIONS, TERMS & CONDITIONS & DUAL SIGNATURES
          Exact specifications & terms from user's uploaded master schedule
          ========================================================================= */}
      <section className="print-page-break pt-6 mt-8 border-t-4 border-amber-600/80 min-h-[920px] print:min-h-[285mm] flex flex-col justify-between space-y-6">
        <div>
          {/* Header of Last Page */}
          <div className="flex items-center justify-between pb-3 border-b-2 border-amber-600/40 mb-4">
            <div className="flex items-center gap-2">
              <img src="/logo.png" alt="EUS" className="w-8 h-8 object-contain" />
              <div>
                <h3 className="font-serif font-bold text-sm text-gray-950 uppercase tracking-wide">
                  EUS INTERIOR • MATERIAL SPECIFICATION & CONTRACT TERMS
                </h3>
                <span className="text-[9.5px] font-mono text-gray-500">
                  Proposal Ref: {quote.id.replace('quote-', 'EUS-BOQ-2026-')} • Mandate: {quote.leadName}
                </span>
              </div>
            </div>
            <span className="text-[10px] font-mono bg-amber-100 text-amber-900 px-2 py-0.5 rounded border border-amber-300 font-bold uppercase">
              Schedule & Signatures
            </span>
          </div>

          {/* TABLE 1: MATERIAL SPECIFICATION */}
          <div className="rounded-xl border border-gray-300 overflow-hidden shadow-xs mb-5">
            <div className="bg-gradient-to-r from-amber-900 via-amber-800 to-amber-900 text-white px-3.5 py-1.5 flex items-center justify-between">
              <span className="font-serif font-bold text-xs uppercase tracking-wider">
                Material Specification:
              </span>
              <span className="text-[10px] font-mono text-amber-200">
                Approved Architect Brands &amp; Standards
              </span>
            </div>
            <table className="w-full text-left border-collapse text-[11px]">
              <thead>
                <tr className="bg-gray-100 text-gray-700 font-mono text-[10px] uppercase border-b border-gray-300">
                  <th className="py-1.5 px-3 w-10 text-center font-bold">#</th>
                  <th className="py-1.5 px-3 w-44 font-bold">Component / Category</th>
                  <th className="py-1.5 px-3 font-bold">Standard Specification &amp; Make</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
                <tr className="hover:bg-amber-50/20">
                  <td className="py-1.5 px-3 text-center font-mono font-bold text-amber-950">1</td>
                  <td className="py-1.5 px-3 font-semibold text-gray-900">Tandems:</td>
                  <td className="py-1.5 px-3 text-gray-700">Hettich, Godrej, Ebco &amp; Asian sleek similar</td>
                </tr>
                <tr className="hover:bg-amber-50/20">
                  <td className="py-1.5 px-3 text-center font-mono font-bold text-amber-950">2</td>
                  <td className="py-1.5 px-3 font-semibold text-gray-900">Decorative Laminate:</td>
                  <td className="py-1.5 px-3 text-gray-700">Marino, Greenlam, Century 1mm</td>
                </tr>
                <tr className="hover:bg-amber-50/20">
                  <td className="py-1.5 px-3 text-center font-mono font-bold text-amber-950">3</td>
                  <td className="py-1.5 px-3 font-semibold text-gray-900">Internal Laminate:</td>
                  <td className="py-1.5 px-3 text-gray-700">0.8mm balancing white, Grey fabric</td>
                </tr>
                <tr className="hover:bg-amber-50/20">
                  <td className="py-1.5 px-3 text-center font-mono font-bold text-amber-950">4</td>
                  <td className="py-1.5 px-3 font-semibold text-gray-900">Bwp Plywood:</td>
                  <td className="py-1.5 px-3 text-gray-700 font-medium">
                    Calibrated ply, bwr grade plywood • <strong className="text-emerald-800">Basic: IS 303:2024 (BWP Grade)</strong> / <strong className="text-amber-900">Luxury: IS 710:2024 (Marine Grade)</strong>
                  </td>
                </tr>
                <tr className="hover:bg-amber-50/20">
                  <td className="py-1.5 px-3 text-center font-mono font-bold text-amber-950">5</td>
                  <td className="py-1.5 px-3 font-semibold text-gray-900">Paint:</td>
                  <td className="py-1.5 px-3 text-gray-700">Asian paint royal luxury emulsion</td>
                </tr>
                <tr className="hover:bg-amber-50/20">
                  <td className="py-1.5 px-3 text-center font-mono font-bold text-amber-950">6</td>
                  <td className="py-1.5 px-3 font-semibold text-gray-900">POP:</td>
                  <td className="py-1.5 px-3 text-gray-700">Gyproc / Gyblock</td>
                </tr>
                <tr className="hover:bg-amber-50/20">
                  <td className="py-1.5 px-3 text-center font-mono font-bold text-amber-950">7</td>
                  <td className="py-1.5 px-3 font-semibold text-gray-900">Wire:</td>
                  <td className="py-1.5 px-3 text-gray-700">Polycab &amp; similar</td>
                </tr>
                <tr className="hover:bg-amber-50/20">
                  <td className="py-1.5 px-3 text-center font-mono font-bold text-amber-950">8</td>
                  <td className="py-1.5 px-3 font-semibold text-gray-900">Hardware:</td>
                  <td className="py-1.5 px-3 text-gray-700">Godrej, Ebco &amp; Asian sleek similar</td>
                </tr>
                <tr className="hover:bg-amber-50/20">
                  <td className="py-1.5 px-3 text-center font-mono font-bold text-amber-950">9</td>
                  <td className="py-1.5 px-3 font-semibold text-gray-900">Light:</td>
                  <td className="py-1.5 px-3 text-gray-700 italic">It's client scope.</td>
                </tr>
              </tbody>
            </table>
          </div>

          {/* TABLE 2: TERMS AND CONDITIONS */}
          <div className="rounded-xl border border-gray-300 overflow-hidden shadow-xs mb-6">
            <div className="bg-gradient-to-r from-gray-900 via-gray-800 to-gray-900 text-white px-3.5 py-1.5 flex items-center justify-between">
              <span className="font-serif font-bold text-xs uppercase tracking-wider">
                TERMS AND CONDITIONS :
              </span>
              <span className="text-[10px] font-mono text-gray-300">
                Contractual Guidelines
              </span>
            </div>
            <table className="w-full text-left border-collapse text-[11px]">
              <tbody className="divide-y divide-gray-200">
                <tr className="hover:bg-gray-50/60">
                  <td className="py-2 px-3 w-10 text-center font-mono font-bold text-gray-900">1</td>
                  <td className="py-2 px-3 text-gray-800">
                    <strong>GST :</strong> 18% GST will be charged at actuals on the above price.
                  </td>
                </tr>
                <tr className="hover:bg-gray-50/60">
                  <td className="py-2 px-3 w-10 text-center font-mono font-bold text-gray-900">3</td>
                  <td className="py-2 px-3 text-gray-800">
                    <strong>Measurement :</strong> Final Billing Quantity will be done on Actual Measurment Basis.
                  </td>
                </tr>
                <tr className="hover:bg-gray-50/60">
                  <td className="py-2 px-3 w-10 text-center font-mono font-bold text-gray-900">4</td>
                  <td className="py-2 px-3 text-gray-800">
                    <strong>Delivery &amp; Installation :</strong> 6-8 weeks after received Purchase Order and after advance.
                  </td>
                </tr>
                <tr className="hover:bg-gray-50/60">
                  <td className="py-2 px-3 w-10 text-center font-mono font-bold text-gray-900">5</td>
                  <td className="py-2 px-3 text-gray-800">
                    <strong>Payment :</strong> @10% Booking, 40% after 2D/3D drawings along with order, 40% before dispatch/delivery, balance on handover (or as per agreed execution milestone schedule).
                  </td>
                </tr>
                <tr className="hover:bg-gray-50/60">
                  <td className="py-2 px-3 w-10 text-center font-mono font-bold text-gray-900">7</td>
                  <td className="py-2 px-3 text-gray-800">
                    <strong>Unions &amp; Mathadi :</strong> Mathadi Charges Or Labour Union Charges if any not in our Scope.
                  </td>
                </tr>
                <tr className="hover:bg-gray-50/60">
                  <td className="py-2 px-3 w-10 text-center font-mono font-bold text-gray-900">8</td>
                  <td className="py-2 px-3 text-gray-800">
                    <strong>Special Hardware :</strong> If client require heavy (fancy) range handles. They will have to pay extra.
                  </td>
                </tr>
                <tr className="hover:bg-gray-50/60">
                  <td className="py-2 px-3 w-10 text-center font-mono font-bold text-gray-900">9</td>
                  <td className="py-2 px-3 text-gray-800">
                    <strong>Clarifications :</strong> If any clarification kindly let us know about the same.
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        {/* DUAL SIGNATURE BLOCKS (FROM OUR SIDE & CUSTOMER SIDE) */}
        <div className="pt-4 border-t-2 border-gray-400 print-avoid-break">
          <div className="grid grid-cols-2 gap-8 text-xs">
            {/* From Our Side */}
            <div className="p-4 rounded-xl border border-amber-300 bg-amber-50/40 space-y-3">
              <div className="flex items-center justify-between border-b border-amber-200 pb-1.5">
                <span className="font-serif font-bold text-amber-950 uppercase text-[11px] flex items-center gap-1.5">
                  <Building2 className="w-3.5 h-3.5 text-amber-700" />
                  From Our Side (EUS Interior Studio)
                </span>
                <span className="text-[9.5px] font-mono text-gray-500">Authorized Seal</span>
              </div>
              <p className="text-[10px] text-gray-600 leading-tight">
                For &amp; on behalf of <strong>EUS Interior Studio</strong>. Approved for site execution as per stated specifications.
              </p>
              <div className="pt-2 flex flex-col justify-end">
                <div className="h-16 flex items-end pb-0.5">
                  {showSignature && (
                    <img
                      src={signatureSrc}
                      alt={`${signatoryName} Signature`}
                      className="h-14 w-auto object-contain select-none pointer-events-none"
                    />
                  )}
                </div>
                <div className="border-b-2 border-dashed border-gray-400 w-48 mb-1" />
                <span className="font-serif font-bold text-gray-950 text-xs">
                  {signatoryName}
                </span>
                <span className="text-[10px] text-gray-600 font-mono">
                  {signatoryTitle} • EUS Interior Studio
                </span>
                <span className="text-[9.5px] text-gray-500 font-mono mt-0.5">
                  Date: {currentDateFormatted}
                </span>
              </div>
            </div>

            {/* Customer Side */}
            <div className="p-4 rounded-xl border border-gray-300 bg-gray-50/60 space-y-3">
              <div className="flex items-center justify-between border-b border-gray-200 pb-1.5">
                <span className="font-serif font-bold text-gray-950 uppercase text-[11px] flex items-center gap-1.5">
                  <UserCheck className="w-3.5 h-3.5 text-amber-700" />
                  Customer Side (Client Acceptance)
                </span>
                <span className="text-[9.5px] font-mono text-gray-500">Signatory</span>
              </div>
              <p className="text-[10px] text-gray-600 leading-tight">
                I / We hereby confirm and accept this BOQ proposal, including all dimensions, specifications, rates, and terms &amp; conditions.
              </p>
              <div className="pt-14 flex flex-col justify-end">
                <div className="border-b-2 border-dashed border-gray-400 w-48 mb-1" />
                <span className="font-serif font-bold text-gray-950 text-xs">
                  {quote.leadName || 'Client / Authorized Signatory'}
                </span>
                <span className="text-[10px] text-gray-600 font-mono">
                  Client Signature &amp; Stamp
                </span>
                <span className="text-[9.5px] text-gray-500 font-mono mt-0.5">
                  Date: ________________________
                </span>
              </div>
            </div>
          </div>

          {/* Bottom Attribution Bar */}
          <div className="pt-4 mt-4 border-t border-gray-200 flex flex-col sm:flex-row items-center justify-between text-[9.5px] font-mono text-gray-500 gap-1">
            <span>EUS Interior Studio • Tathawade, Pune 411033 • Maharashtra</span>
            <span>Customer Care: +91 84211 19083 • www.eusinterior.in</span>
          </div>
        </div>
      </section>
    </div>
  );
}
