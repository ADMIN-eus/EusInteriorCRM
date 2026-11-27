import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import {
  BoqSavedTemplate,
  BhkType,
  PriceTier,
  DEFAULT_SAVED_TEMPLATES,
  TEMPLATE_1BHK,
  TEMPLATE_2BHK,
  TEMPLATE_3BHK,
  buildBoqRowsFromTemplate,
} from '@/data/boqTemplates';
import { BoqItemRow } from '@/types/boq';

interface BoqTemplateState {
  templates: BoqSavedTemplate[];
  activeTemplateId: string;
  activeTier: PriceTier;

  // Actions
  setActiveTemplateId: (id: string) => void;
  setActiveTier: (tier: PriceTier) => void;
  getTemplateById: (id: string) => BoqSavedTemplate | undefined;
  getTemplateByBhk: (bhk: BhkType) => BoqSavedTemplate | undefined;
  getRowsForActiveTemplate: (tierOverride?: PriceTier) => BoqItemRow[];

  saveTemplate: (template: Omit<BoqSavedTemplate, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }) => BoqSavedTemplate;
  updateTemplate: (id: string, updates: Partial<BoqSavedTemplate>) => void;
  deleteTemplate: (id: string) => void;
  resetToDefaults: () => void;
}

export const useBoqTemplateStore = create<BoqTemplateState>()(
  persist(
    (set, get) => ({
      templates: DEFAULT_SAVED_TEMPLATES,
      activeTemplateId: 'tpl-2bhk-turnkey',
      activeTier: 'premium',

      setActiveTemplateId: (id) => set({ activeTemplateId: id }),
      setActiveTier: (tier) => set({ activeTier: tier }),

      getTemplateById: (id) => {
        return get().templates.find((t) => t.id === id);
      },

      getTemplateByBhk: (bhk) => {
        return get().templates.find((t) => t.bhkType === bhk);
      },

      getRowsForActiveTemplate: (tierOverride) => {
        const { templates, activeTemplateId, activeTier } = get();
        const tpl = templates.find((t) => t.id === activeTemplateId) || templates[0] || TEMPLATE_2BHK;
        const tier = tierOverride || activeTier;
        return buildBoqRowsFromTemplate(tpl, tier);
      },

      saveTemplate: (templateData) => {
        const now = new Date().toISOString();
        const id = templateData.id || `custom-tpl-${Date.now()}`;
        const newTemplate: BoqSavedTemplate = {
          ...templateData,
          id,
          isCustom: true,
          createdAt: now,
          updatedAt: now,
        };

        set((state) => {
          const existingIdx = state.templates.findIndex((t) => t.id === id);
          if (existingIdx >= 0) {
            const updated = [...state.templates];
            updated[existingIdx] = newTemplate;
            return { templates: updated, activeTemplateId: id };
          }
          return {
            templates: [...state.templates, newTemplate],
            activeTemplateId: id,
          };
        });

        return newTemplate;
      },

      updateTemplate: (id, updates) => {
        const now = new Date().toISOString();
        set((state) => ({
          templates: state.templates.map((t) =>
            t.id === id ? { ...t, ...updates, updatedAt: now } : t
          ),
        }));
      },

      deleteTemplate: (id) => {
        set((state) => ({
          templates: state.templates.filter((t) => t.id !== id),
          activeTemplateId:
            state.activeTemplateId === id
              ? state.templates[0]?.id || 'tpl-2bhk-turnkey'
              : state.activeTemplateId,
        }));
      },

      resetToDefaults: () => {
        set({
          templates: DEFAULT_SAVED_TEMPLATES,
          activeTemplateId: 'tpl-2bhk-turnkey',
          activeTier: 'premium',
        });
      },
    }),
    {
      name: 'eus_boq_templates_storage',
      version: 1,
    }
  )
);
