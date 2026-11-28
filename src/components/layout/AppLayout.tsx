import React, { useEffect } from 'react';
import { Outlet } from 'react-router-dom';
import { DesktopSidebar } from './DesktopSidebar';
import { MobileTopBar } from './MobileTopBar';
import { ExecutiveHeader } from './ExecutiveHeader';
import { MobileBottomNav } from './MobileBottomNav';
import { MobileMenuDrawer } from './MobileMenuDrawer';
import { CommandPalette } from './CommandPalette';
import { QuickAddModal } from '../leads/QuickAddModal';
import { NotificationDrawer } from './NotificationDrawer';
import { ExecutiveBriefingModal } from './ExecutiveBriefingModal';
import { GoogleSheetSyncModal } from '../sheets/GoogleSheetSyncModal';
import { useUiStore } from '@/store/useUiStore';
import { useLeadStore } from '@/store/useLeadStore';
import { logger } from '@/lib/logger';
import { Toaster } from 'sonner';
import { useIdleTimeout } from '@/hooks/useIdleTimeout';
import { useSingleSession } from '@/hooks/useSingleSession';

export function AppLayout() {
  // Automatically logs out user to /login if inactive
  useIdleTimeout();

  // Enforces single-device login per user account (auto-terminates older sessions on concurrent login)
  useSingleSession();

  const { googleSheetModalOpen, setGoogleSheetModalOpen } = useUiStore();
  const { syncWithGoogleSheet, lastSheetSync } = useLeadStore();

  useEffect(() => {
    // Automatically stream real live data from the Google Sheet on first mount
    syncWithGoogleSheet().catch((e) => {
      logger.warn('Initial Google Sheet background sync notice', { context: 'AppLayout', error: e });
    });
  }, []);

  return (
    <div className="min-h-screen flex flex-col md:flex-row bg-background text-ink antialiased selection:bg-gold/20 selection:text-gold-light">
      {/* Desktop Sidebar */}
      <DesktopSidebar />

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 min-h-screen pb-16 md:pb-0">
        {/* Mobile Sticky Top Header */}
        <MobileTopBar />

        {/* Desktop Sticky Executive Header */}
        <div className="hidden md:block">
          <ExecutiveHeader />
        </div>

        {/* Dynamic Route Content */}
        <main className="flex-1 overflow-x-hidden">
          <Outlet />
        </main>

        {/* Mobile Bottom Navigation */}
        <MobileBottomNav />
      </div>

      {/* Slide-overs, Sheets & Modals */}
      <MobileMenuDrawer />
      <CommandPalette />
      <QuickAddModal />
      <NotificationDrawer />
      <ExecutiveBriefingModal />
      <GoogleSheetSyncModal
        isOpen={googleSheetModalOpen}
        onClose={() => setGoogleSheetModalOpen(false)}
      />

      {/* Studio Themed Toasts */}
      <Toaster
        position="bottom-right"
        toastOptions={{
          style: {
            background: 'rgb(var(--surface))',
            color: 'rgb(var(--ink))',
            border: '1px solid rgb(var(--border-gold) / 0.4)',
            borderRadius: '14px',
            fontFamily: '"Plus Jakarta Sans", Inter, sans-serif',
            fontSize: '13px',
            boxShadow: '0 12px 30px -6px rgba(0, 0, 0, 0.3), 0 0 15px -3px rgba(212, 175, 55, 0.2)',
          },
        }}
      />
    </div>
  );
}
