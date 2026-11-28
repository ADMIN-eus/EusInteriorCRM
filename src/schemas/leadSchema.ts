import { z } from 'zod';

export const stageIdEnum = z.enum([
  'new_lead',
  'contacted',
  'requirement_discussion',
  'site_visit_scheduled',
  'site_visit_done',
  'design_concept',
  'quotation_sent',
  'negotiation',
  'booking_token',
  'design_contract',
  'production_execution',
  'installation_finishing',
  'handover',
  'post_handover',
  'on_hold',
  'lost',
]);

export const leadTemperatureEnum = z.enum(['hot', 'warm', 'cold']);

export const leadSourceEnum = z.enum([
  'Meta Ads',
  'Google Ads',
  'Reference',
  'Personal reference',
  'BuyOut/Third-Party',
  'Google',
  'Instagram',
  'Facebook Ads',
  'Referral',
  'Architect Partner',
  'Walk-in',
  'Website',
  'Direct Call',
  'Housing Portal',
  'Excel / Import',
  'Google Sheets',
  'Other',
]);

export const propertyTypeEnum = z.enum([
  '1 BHK',
  '2 BHK',
  '3 BHK',
  '4 BHK',
  '4.5 BHK',
  '5+ BHK Penthouse',
  'Luxury Villa',
  'Commercial / Office',
  'Bespoke Bungalow',
]);

export const leadSchema = z.object({
  name: z.string().min(2, 'Client name must be at least 2 characters').max(100),
  phone: z.string().min(10, 'Valid phone number is required (at least 10 digits)').max(20),
  email: z.string().email('Valid email address is required').or(z.literal('')),
  city: z.string().default('Pune'),
  locality: z.string().min(2, 'Locality / Area is required'),
  puneZone: z.string().optional(),
  builderSocietyName: z.string().optional(),
  propertyType: propertyTypeEnum.default('2 BHK'),
  carpetArea: z.number().nonnegative().default(1000),
  projectType: z.enum(['Full Home', 'Kitchen & Living', 'Renovation', 'Commercial Fit-Out']).default('Full Home'),
  budget: z.number().positive('Budget must be greater than zero'),
  expectedPossessionDate: z.string().optional(),
  temperature: leadTemperatureEnum.default('warm'),
  stage: stageIdEnum.default('new_lead'),
  source: leadSourceEnum.default('Google'),
  assignedTo: z.string().default('user-0'),
  requirementsNotes: z.string().optional(),
  tags: z.array(z.string()).default([]),
});

export type LeadInput = z.infer<typeof leadSchema>;

