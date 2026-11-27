export type BoqUnit =
  | 'sq ft'
  | 'run ft'
  | 'set'
  | 'lump sum'
  | 'nos'
  | 'point'
  | 'rft'
  | 'SQFT'
  | 'RFT'
  | 'NOS'
  | 'SET'
  | 'LS'
  | 'SQM'
  | 'CFT';

export type MaterialTier = 'basic' | 'premium' | 'luxury';

export interface BoqTechnicalSpec {
  specCode: string;
  category: string;
  application: string;
  baseBuildUp: string;
  gradeStandard: string;
  externalFinish: string;
  internalFinish: string;
  edgeTreatment: string;
  hardwareFittings: string;
  consumables: string;
  suggestedBrands: string;
  executionNotes: string;
}

export interface BoqRateItem {
  id: string;
  itemCode?: string; // Standard code e.g. 'ENT-SR-01', 'KIT-OH-01', 'MBR-WD-01'
  room?: string; // e.g. 'Entrance/Foyer', 'Living Room', 'Kitchen', 'Master Bedroom', 'Kids Bedroom', 'Guest Bedroom', 'Common Area'
  category: string; // e.g., 'Modular Kitchen', 'Living & Dining', 'Wardrobes', 'Storage', etc.
  item: string; // Client Description e.g., 'Shoe rack - laminate finish with internal shelves'
  specification: string; // Summary technical specification
  specCode?: string; // Reference to technical construction standard e.g. 'SP-CARP-01'
  technicalSpec?: BoqTechnicalSpec;
  unit: BoqUnit;
  measurementType?: string; // 'SQFT' | 'RFT' | 'NOS' | 'SET' | 'LS'
  defaultQuantity: number;
  standardRate?: number; // EUS Standard Selling Rate (INR)
  referenceRate?: number; // Benchmark / Reference Market Rate (INR)
  materialCost?: number;
  labourCost?: number;
  overheadPercent?: number;
  targetMarginPercent?: number;
  rateBasic: number; // Rate in INR per unit for Basic (Commercial Ply + Laminate)
  ratePremium: number; // Rate in INR per unit for Premium (BWP Marine + Hettich)
  rateLuxury: number; // Rate in INR per unit for Luxury (Hafele + PU/Veneer/Fluted Glass)
  hsnCode?: string;
  status?: 'Active' | 'Inactive';
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface BoqCategory {
  id: string;
  name: string;
  iconName?: string;
  description?: string;
}

export interface BoqRoom {
  id: string;
  name: string;
  icon?: string;
  description?: string;
}
