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
import { Toaster } from 'sonner';
import { useIdleTimeout } from '@/hooks/useIdleTimeout';
import { useSingleSession } from '@/hooks/useSingleSession';
import { hydrateStoresFromDatabase, startRealtimeCloudSync } from '@/services/dataSyncService';

export function AppLayout() {
  // Automatically logs out user to /login if inactive
  useIdleTimeout();

  // Enforces single-device login per user account (auto-terminates older sessions on concurrent login)
  useSingleSession();

  // Initialize IndexedDB + Supabase bidirectional hydration, WebSocket Realtime sync, and periodic refresh
  useEffect(() => {
    hydrateStoresFromDatabase().catch(() => {});
    const stopRealtime = startRealtimeCloudSync();

    const handleVisibilityOrFocus = () => {
      if (document.visibilityState === 'visible') {
        hydrateStoresFromDatabase().catch(() => {});
      }
    };

    const interval = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        hydrateStoresFromDatabase().catch(() => {});
      }
    }, 15000);

    window.addEventListener('focus', handleVisibilityOrFocus);
    document.addEventListener('visibilitychange', handleVisibilityOrFocus);

    return () => {
      stopRealtime();
      window.clearInterval(interval);
      window.removeEventListener('focus', handleVisibilityOrFocus);
      document.removeEventListener('visibilitychange', handleVisibilityOrFocus);
    };
  }, []);

  const { googleSheetModalOpen, setGoogleSheetModalOpen } = useUiStore();

  return (
    <div className="min-h-screen flex flex-col md:flex-row bg-background text-ink antialiased selection:bg-gold/20 selection:text-gold-light">
      {/* Desktop Sidebar */}
      <DesktopSidebar />

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 min-h-screen pb-[calc(4.5rem+env(safe-area-inset-bottom))] md:pb-0">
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
