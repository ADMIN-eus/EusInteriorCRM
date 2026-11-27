import { z } from 'zod';

export const materialGradeEnum = z.enum(['basic', 'premium', 'luxury']);

export const quoteItemSchema = z.object({
  id: z.string(),
  room: z.string().min(1, 'Room name is required'),
  item: z.string().min(1, 'Item name is required'),
  specification: z.string().default(''),
  materialGrade: materialGradeEnum.default('premium'),
  quantity: z.number().positive().default(1),
  unit: z.string().default('sq ft'),
  unitRate: z.number().nonnegative().default(0),
  totalAmount: z.number().nonnegative().default(0),
});

export const quotationSchema = z.object({
  leadId: z.string().min(1),
  leadName: z.string().min(1),
  leadPhone: z.string().default(''),
  version: z.number().int().positive().default(1),
  title: z.string().min(1, 'Quotation title is required'),
  items: z.array(quoteItemSchema).default([]),
  subtotal: z.number().nonnegative(),
  discountPercent: z.number().min(0).max(100).default(0),
  discountAmount: z.number().nonnegative().default(0),
  gstPercent: z.number().min(0).max(28).default(18),
  gstAmount: z.number().nonnegative().default(0),
  grandTotal: z.number().nonnegative(),
  status: z.enum(['draft', 'pending_approval', 'approved', 'sent_to_client', 'accepted', 'rejected']).default('draft'),
  validUntil: z.string(),
  notes: z.string().optional(),
});

export type QuotationInput = z.infer<typeof quotationSchema>;
export type QuoteItemInput = z.infer<typeof quoteItemSchema>;

