import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { BoqRateItem, BoqCategory, BoqRoom, BoqTechnicalSpec } from '@/types/boqRateCard';
import {
  DEFAULT_BOQ_RATES,
  BOQ_CATEGORIES,
  BOQ_ROOMS,
  TECHNICAL_SPECIFICATIONS,
} from '@/data/defaultBoqRates';

interface BoqRateState {
  items: BoqRateItem[];
  categories: BoqCategory[];
  rooms: BoqRoom[];
  technicalSpecs: Record<string, BoqTechnicalSpec>;
  selectedCategory: string;
  selectedRoom: string;
  searchQuery: string;

  setSelectedCategory: (category: string) => void;
  setSelectedRoom: (room: string) => void;
  setSearchQuery: (query: string) => void;

  addItem: (item: Omit<BoqRateItem, 'id' | 'createdAt' | 'updatedAt'>) => BoqRateItem;
  updateItem: (id: string, updates: Partial<BoqRateItem>) => void;
  deleteItem: (id: string) => void;
  toggleItemActive: (id: string) => void;
  resetToDefaults: () => void;
  importRateCard: (newItems: BoqRateItem[], replace?: boolean) => void;

  getItemsByCategory: (category?: string) => BoqRateItem[];
  getItemsByRoom: (room?: string) => BoqRateItem[];
  getFilteredItems: () => BoqRateItem[];
  getActiveItems: () => BoqRateItem[];
  getTechnicalSpec: (specCode?: string) => BoqTechnicalSpec | undefined;
}

export const useBoqRateStore = create<BoqRateState>()(
  persist(
    (set, get) => ({
      items: DEFAULT_BOQ_RATES,
      categories: BOQ_CATEGORIES,
      rooms: BOQ_ROOMS,
      technicalSpecs: TECHNICAL_SPECIFICATIONS,
      selectedCategory: 'all',
      selectedRoom: 'all',
      searchQuery: '',

      setSelectedCategory: (category) => set({ selectedCategory: category }),
      setSelectedRoom: (room) => set({ selectedRoom: room }),
      setSearchQuery: (query) => set({ searchQuery: query }),

      addItem: (itemData) => {
        const now = new Date().toISOString();
        const spec = itemData.specCode ? TECHNICAL_SPECIFICATIONS[itemData.specCode] : undefined;
        const newItem: BoqRateItem = {
          ...itemData,
          id: `boq-custom-${Date.now()}`,
          technicalSpec: spec || itemData.technicalSpec,
          createdAt: now,
          updatedAt: now,
        };
        set((state) => ({
          items: [newItem, ...state.items],
        }));
        return newItem;
      },

      updateItem: (id, updates) => {
        const now = new Date().toISOString();
        set((state) => ({
          items: state.items.map((item) => {
            if (item.id === id) {
              const specCode = updates.specCode || item.specCode;
              const technicalSpec = specCode ? TECHNICAL_SPECIFICATIONS[specCode] : item.technicalSpec;
              return {
                ...item,
                ...updates,
                technicalSpec: updates.technicalSpec || technicalSpec,
                updatedAt: now,
              };
            }
            return item;
          }),
        }));
      },

      deleteItem: (id) => {
        set((state) => ({
          items: state.items.filter((item) => item.id !== id),
        }));
      },

      toggleItemActive: (id) => {
        const now = new Date().toISOString();
        set((state) => ({
          items: state.items.map((item) =>
            item.id === id ? { ...item, isActive: !item.isActive, updatedAt: now } : item
          ),
        }));
      },

      resetToDefaults: () => {
        set({
          items: DEFAULT_BOQ_RATES,
          categories: BOQ_CATEGORIES,
          rooms: BOQ_ROOMS,
          technicalSpecs: TECHNICAL_SPECIFICATIONS,
        });
      },

      importRateCard: (newItems, replace = false) => {
        set((state) => ({
          items: replace ? newItems : [...newItems, ...state.items],
        }));
      },

      getItemsByCategory: (category) => {
        const cat = category || get().selectedCategory;
        if (!cat || cat === 'all') return get().items;
        return get().items.filter((i) => i.category === cat);
      },

      getItemsByRoom: (room) => {
        const r = room || get().selectedRoom;
        if (!r || r === 'all') return get().items;
        return get().items.filter((i) => i.room === r);
      },

      getFilteredItems: () => {
        const { items, selectedCategory, selectedRoom, searchQuery } = get();
        const query = searchQuery.toLowerCase().trim();

        return items.filter((item) => {
          // Room match
          if (selectedRoom !== 'all') {
            if (item.room !== selectedRoom) return false;
          }

          // Category match
          if (selectedCategory !== 'all') {
            if (item.category !== selectedCategory) return false;
          }

          // Search match
          if (query) {
            const codeMatch = item.itemCode?.toLowerCase().includes(query);
            const nameMatch = item.item.toLowerCase().includes(query);
            const specMatch = item.specification.toLowerCase().includes(query);
            const specCodeMatch = item.specCode?.toLowerCase().includes(query);
            const roomMatch = item.room?.toLowerCase().includes(query);
            const brandMatch = item.technicalSpec?.suggestedBrands.toLowerCase().includes(query);
            if (!codeMatch && !nameMatch && !specMatch && !specCodeMatch && !roomMatch && !brandMatch) {
              return false;
            }
          }

          return true;
        });
      },

      getActiveItems: () => {
        return get().items.filter((i) => i.isActive);
      },

      getTechnicalSpec: (specCode) => {
        if (!specCode) return undefined;
        return get().technicalSpecs[specCode];
      },
    }),
    {
      name: 'eus_master_boq_v2_storage',
    }
  )
);
