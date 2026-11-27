export interface RoomScopeItem {
  id: string;
  name: string;
  category: 'Living & Dining' | 'Modular Kitchen' | 'Master Suite' | 'Guest / Kids Room' | 'Bathrooms' | 'Civil & Automation';
  included: boolean;
  finishPreference?: string;
  hardwareBrand?: 'Hafele' | 'Hettich' | 'Blum' | 'Standard';
  estimatedCost: number;
  notes?: string;
}

export interface InteriorProjectScope {
  carpetAreaSqFt: number;
  bhkConfiguration: '1 BHK' | '2 BHK' | '3 BHK' | '4 BHK' | '4.5+ BHK Penthouse' | 'Villa / Bungalow';
  designTheme: 'Contemporary Minimal' | 'Modern Luxury' | 'Classical European' | 'Warm Scandinavian' | 'Art Deco / Japandi';
  items: RoomScopeItem[];
  totalScopeEstimate: number;
  lastUpdated: string;
}

export const DEFAULT_ROOM_SCOPE_TEMPLATES: RoomScopeItem[] = [
  // Living & Dining
  {
    id: 'scope-liv-1',
    name: 'Designer TV Unit & Fluted Charcoal Paneling',
    category: 'Living & Dining',
    included: true,
    finishPreference: 'PU Matt + Tinted Bronze Mirror',
    estimatedCost: 180000,
  },
  {
    id: 'scope-liv-2',
    name: 'Cove Lighting & Gyproc False Ceiling Grid',
    category: 'Living & Dining',
    included: true,
    finishPreference: 'Saint Gobain Gypsum + Magnetic Track Lights',
    estimatedCost: 95000,
  },
  {
    id: 'scope-liv-3',
    name: 'Foyer Shoe Console & Accent Partition Screen',
    category: 'Living & Dining',
    included: true,
    finishPreference: 'Veneer with CNC Brass Inlay',
    estimatedCost: 85000,
  },

  // Modular Kitchen
  {
    id: 'scope-kit-1',
    name: 'Acrylic Soft-Close Base & Overhead Carcasses',
    category: 'Modular Kitchen',
    included: true,
    hardwareBrand: 'Hafele',
    finishPreference: 'Anti-Scratch Acrylic with Gola Profile Handles',
    estimatedCost: 380000,
  },
  {
    id: 'scope-kit-2',
    name: 'Quartz Countertop & Full-Height Dado Quartz',
    category: 'Modular Kitchen',
    included: true,
    finishPreference: '18mm Calacatta Gold Quartz Slab',
    estimatedCost: 140000,
  },
  {
    id: 'scope-kit-3',
    name: 'Pantry Tall Unit & Spice Pull-Outs (Hafele Tandem)',
    category: 'Modular Kitchen',
    included: true,
    hardwareBrand: 'Hafele',
    finishPreference: 'Hafele Dispensa Cargo Wire Baskets',
    estimatedCost: 110000,
  },

  // Master Suite
  {
    id: 'scope-mbr-1',
    name: 'Floor-to-Ceiling Wardrobe with Fluted Glass Doors',
    category: 'Master Suite',
    included: true,
    hardwareBrand: 'Hettich',
    finishPreference: 'Bronze Aluminum Profile + Smoked Glass + LED',
    estimatedCost: 320000,
  },
  {
    id: 'scope-mbr-2',
    name: 'Cushioned Velvet Bed with Fluted Acoustic Headboard',
    category: 'Master Suite',
    included: true,
    finishPreference: 'Suede Fabric + Rose Gold PVD Trim',
    estimatedCost: 160000,
  },
  {
    id: 'scope-mbr-3',
    name: 'Floating Dressing Vanity & Touch-Sensor LED Mirror',
    category: 'Master Suite',
    included: true,
    finishPreference: 'PU Finish with Fluted Drawer Facias',
    estimatedCost: 75000,
  },

  // Guest / Kids Room
  {
    id: 'scope-kid-1',
    name: 'Sliding Wardrobe with Lacquered Glass Inlay',
    category: 'Guest / Kids Room',
    included: true,
    hardwareBrand: 'Hettich',
    finishPreference: 'High-Gloss Laminate with Soft-Close Topline',
    estimatedCost: 220000,
  },
  {
    id: 'scope-kid-2',
    name: 'Ergonomic Study Desk & Overhead Bookshelf',
    category: 'Guest / Kids Room',
    included: true,
    finishPreference: 'Natural Oak Veneer + Matte White PU',
    estimatedCost: 85000,
  },

  // Bathrooms
  {
    id: 'scope-bth-1',
    name: 'Vanity Counter with Granite Top & Storage Mirror',
    category: 'Bathrooms',
    included: true,
    finishPreference: 'Marine BWP Plywood with Acrylic Facia',
    estimatedCost: 65000,
  },
  {
    id: 'scope-bth-2',
    name: 'Toughened Glass Shower Enclosure with Brass Hardware',
    category: 'Bathrooms',
    included: true,
    hardwareBrand: 'Standard',
    finishPreference: '10mm Saint-Gobain Toughened Glass',
    estimatedCost: 45000,
  },

  // Civil & Automation
  {
    id: 'scope-aut-1',
    name: 'Smart Home Lighting & Curtain Automation Grid',
    category: 'Civil & Automation',
    included: false,
    finishPreference: 'Schneider / Legrand Smart Touch Switches',
    estimatedCost: 150000,
  },
  {
    id: 'scope-aut-2',
    name: 'Full Home Royal Luxury Emulsion Paint Finish',
    category: 'Civil & Automation',
    included: true,
    finishPreference: 'Asian Paints Royale Aspira with Wall Putty Prep',
    estimatedCost: 135000,
  },
];

