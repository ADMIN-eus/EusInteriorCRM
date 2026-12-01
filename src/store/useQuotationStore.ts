import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { Quotation, QuotationStatus } from '@/types';
import { SEED_QUOTATIONS } from '@/data/seed';
import { formatISO } from 'date-fns';
import { pushQuotationToSupabase } from '@/services/supabaseService';
import { pushQuotationToMongo } from '@/services/mongoService';
import { saveQuotationToDb } from '@/services/db';
import { auditLog } from '@/store/useAuditStore';

interface QuotationState {
  quotations: Quotation[];
  addQuotation: (data: Omit<Quotation, 'id' | 'createdAt'>) => Quotation;
  updateQuotation: (id: string, updates: Partial<Quotation>) => void;
  updateQuotationStatus: (id: string, status: QuotationStatus) => void;
  approveDiscount: (id: string, approverName: string) => void;
  rejectDiscount: (id: string) => void;
  getQuotationsForLead: (leadId: string) => Quotation[];
  getPendingApprovals: () => Quotation[];
  resetData: () => void;
}

export const useQuotationStore = create<QuotationState>()(
  persist(
    (set, get) => ({
      quotations: SEED_QUOTATIONS,

      addQuotation: (data) => {
        const newQuote: Quotation = {
          ...data,
          id: `quote-${Date.now()}`,
          createdAt: formatISO(new Date()),
        };
        set((state) => ({
          quotations: [newQuote, ...state.quotations],
        }));
        saveQuotationToDb(newQuote).catch(() => {});
        pushQuotationToSupabase(newQuote).catch(() => {});
        pushQuotationToMongo(newQuote).catch(() => {});

        auditLog({
          action: 'create',
          category: 'quotation',
          severity: 'info',
          title: `Quotation Generated: ${newQuote.title || 'Estimate'} (v${newQuote.version})`,
          description: `Generated BOQ estimate for ${newQuote.leadName} for ₹${(newQuote.total || 0).toLocaleString('en-IN')} (Discount: ${newQuote.discountPercent}%).`,
          targetId: newQuote.leadId,
          metadata: { title: newQuote.title, total: newQuote.total, leadId: newQuote.leadId },
        });

        return newQuote;
      },

      updateQuotation: (id, updates) => {
        set((state) => ({
          quotations: state.quotations.map((q) => (q.id === id ? { ...q, ...updates } : q)),
        }));
        const updated = get().quotations.find((q) => q.id === id);
        if (updated) {
          saveQuotationToDb(updated).catch(() => {});
          pushQuotationToSupabase(updated).catch(() => {});
          pushQuotationToMongo(updated).catch(() => {});
        }
      },

      updateQuotationStatus: (id, status) => {
        set((state) => ({
          quotations: state.quotations.map((q) => (q.id === id ? { ...q, status } : q)),
        }));
        const updated = get().quotations.find((q) => q.id === id);
        if (updated) {
          saveQuotationToDb(updated).catch(() => {});
          pushQuotationToSupabase(updated).catch(() => {});
          pushQuotationToMongo(updated).catch(() => {});
        }
      },

      approveDiscount: (id, approverName) => {
        set((state) => ({
          quotations: state.quotations.map((q) =>
            q.id === id
              ? {
                  ...q,
                  discountApprovalStatus: 'approved',
                  discountApprovedBy: approverName,
                  status: 'approved',
                }
              : q
          ),
        }));
        const updated = get().quotations.find((q) => q.id === id);
        if (updated) {
          saveQuotationToDb(updated).catch(() => {});
          pushQuotationToSupabase(updated).catch(() => {});
          pushQuotationToMongo(updated).catch(() => {});
        }
      },

      rejectDiscount: (id) => {
        set((state) => ({
          quotations: state.quotations.map((q) =>
            q.id === id
              ? {
                  ...q,
                  discountApprovalStatus: 'rejected',
                  status: 'rejected',
                }
              : q
          ),
        }));
        const updated = get().quotations.find((q) => q.id === id);
        if (updated) {
          saveQuotationToDb(updated).catch(() => {});
          pushQuotationToSupabase(updated).catch(() => {});
          pushQuotationToMongo(updated).catch(() => {});
        }
      },

      getQuotationsForLead: (leadId) => {
        return get().quotations.filter((q) => q.leadId === leadId);
      },

      getPendingApprovals: () => {
        return get().quotations.filter((q) => q.discountApprovalStatus === 'pending');
      },

      resetData: () => set({ quotations: [] }),
    }),
    {
      name: 'eus_quotation_storage',
      version: 6,
      migrate: (persistedState: any, version: number) => {
        if (!persistedState || version < 6) {
          return {
            ...persistedState,
            quotations: [],
          };
        }
        // Ensure all line items in existing quotations have length, width, and quantity
        const updatedQuotations = (persistedState.quotations || []).map((q: any) => ({
          ...q,
          lineItems: (q.lineItems || []).map((item: any) => {
            const qty = Number(item.quantity) || 1;
            let l = Number(item.length) || 0;
            let w = Number(item.width) || 0;
            if (l <= 0 || w <= 0) {
              if (qty >= 40) {
                w = 8.0;
                l = Math.round((qty / w) * 10) / 10;
              } else if (qty >= 15) {
                w = 5.0;
                l = Math.round((qty / w) * 10) / 10;
              } else {
                l = Math.round(Math.sqrt(qty) * 10) / 10;
                w = Math.round((qty / (l || 1)) * 10) / 10;
              }
            }
            return {
              ...item,
              length: l,
              width: w,
              quantity: qty,
              unit: item.unit || 'SQFT',
              dimension: item.dimension || `${l} ft × ${w} ft (${qty} SQFT)`,
            };
          }),
        }));
        return {
          ...persistedState,
          quotations: updatedQuotations,
        };
      },
    }
  )
);
