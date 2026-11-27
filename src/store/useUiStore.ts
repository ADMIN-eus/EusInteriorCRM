import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export type ThemeMode = 'light' | 'dark' | 'system';
export type ViewMode = 'list' | 'kanban';
export type CurrencyCode = 'INR' | 'USD' | 'AED';

interface UiState {
  theme: ThemeMode;
  setTheme: (theme: ThemeMode) => void;
  currency: CurrencyCode;
  setCurrency: (currency: CurrencyCode) => void;
  leadsViewMode: ViewMode;
  setLeadsViewMode: (mode: ViewMode) => void;
  sidebarCollapsed: boolean;
  toggleSidebar: () => void;
  setSidebarCollapsed: (collapsed: boolean) => void;
  commandPaletteOpen: boolean;
  setCommandPaletteOpen: (open: boolean) => void;
  quickAddModalOpen: boolean;
  setQuickAddModalOpen: (open: boolean) => void;
  notificationsDrawerOpen: boolean;
  setNotificationsDrawerOpen: (open: boolean) => void;
  mobileMenuOpen: boolean;
  setMobileMenuOpen: (open: boolean) => void;
  executiveBriefingOpen: boolean;
  setExecutiveBriefingOpen: (open: boolean) => void;
  googleSheetModalOpen: boolean;
  setGoogleSheetModalOpen: (open: boolean) => void;
  idleTimeoutMinutes: number;
  setIdleTimeoutMinutes: (minutes: number) => void;
}

export const useUiStore = create<UiState>()(
  persist(
    (set) => ({
      idleTimeoutMinutes: 15,
      setIdleTimeoutMinutes: (idleTimeoutMinutes) => set({ idleTimeoutMinutes }),
      theme: 'dark', // Default to $100B Obsidian Gold luxury mode
      setTheme: (theme) => {
        set({ theme });
        if (theme === 'dark') {
          document.documentElement.classList.add('dark');
        } else if (theme === 'light') {
          document.documentElement.classList.remove('dark');
        } else {
          // system
          const isDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
          if (isDark) {
            document.documentElement.classList.add('dark');
          } else {
            document.documentElement.classList.remove('dark');
          }
        }
      },

      currency: 'INR',
      setCurrency: (currency) => set({ currency }),

      leadsViewMode: 'list',
      setLeadsViewMode: (leadsViewMode) => set({ leadsViewMode }),

      sidebarCollapsed: false,
      toggleSidebar: () => set((state) => ({ sidebarCollapsed: !state.sidebarCollapsed })),
      setSidebarCollapsed: (sidebarCollapsed) => set({ sidebarCollapsed }),

      commandPaletteOpen: false,
      setCommandPaletteOpen: (commandPaletteOpen) => set({ commandPaletteOpen }),

      quickAddModalOpen: false,
      setQuickAddModalOpen: (quickAddModalOpen) => set({ quickAddModalOpen }),

      notificationsDrawerOpen: false,
      setNotificationsDrawerOpen: (notificationsDrawerOpen) => set({ notificationsDrawerOpen }),

      mobileMenuOpen: false,
      setMobileMenuOpen: (mobileMenuOpen) => set({ mobileMenuOpen }),

      executiveBriefingOpen: false,
      setExecutiveBriefingOpen: (executiveBriefingOpen) => set({ executiveBriefingOpen }),

      googleSheetModalOpen: false,
      setGoogleSheetModalOpen: (googleSheetModalOpen) => set({ googleSheetModalOpen }),
    }),
    {
      name: 'eus_ui_storage_v2',
    }
  )
);
