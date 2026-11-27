import React from 'react';
import { useAuthStore } from '@/store/useAuthStore';
import { useUiStore, CurrencyCode } from '@/store/useUiStore';
import { useNotificationStore } from '@/store/useNotificationStore';
import { RoleSwitcher } from './RoleSwitcher';
import { Search, Bell, Sparkles, Moon, Sun } from 'lucide-react';
import { format } from 'date-fns';
import { cn } from '@/lib/utils';

export function MobileTopBar() {
  const { currentUser } = useAuthStore();
  const {
    theme,
    setTheme,
    currency,
    setCurrency,
    setCommandPaletteOpen,
    setNotificationsDrawerOpen,
    setExecutiveBriefingOpen,
  } = useUiStore();
  const unreadCount = useNotificationStore((s) => s.unreadCount());

  const todayStr = format(new Date(), 'EEE, d MMM');
  const firstName = currentUser.name.split(' ')[0];

  const currencies: CurrencyCode[] = ['INR', 'USD', 'AED'];

  return (
    <header className="md:hidden sticky top-0 z-30 flex flex-col bg-surface/95 backdrop-blur-xl border-b border-border/80 select-none print:hidden">
      {/* Top micro ticker */}
      <div className="flex items-center justify-between px-4 py-1 border-b border-border/40 text-[9px] font-mono text-muted-text bg-surface-subtle/50">
        <span className="text-gold flex items-center gap-1 font-semibold">
          <span className="w-1.5 h-1.5 rounded-full bg-gold animate-pulse" />
          ✦ EUS INTERIOR LIVE
        </span>
        <button
          onClick={() => setExecutiveBriefingOpen(true)}
          className="text-gold font-bold flex items-center gap-1"
        >
          <Sparkles className="w-2.5 h-2.5 text-gold" />
          <span>Briefing</span>
        </button>
      </div>

      <div className="flex items-center justify-between px-3 py-2.5">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-ink/5 dark:bg-ink border border-gold/40 flex items-center justify-center shadow-gold-sm p-1 overflow-hidden">
            <img src="/logo.png" alt="EUS Interior" className="w-full h-full object-contain" />
          </div>
          <div className="flex flex-col">
            <span className="font-serif font-bold text-sm tracking-tight text-ink">
              Hi, {firstName}
            </span>
            <span className="text-[10px] tracking-wider text-muted-text font-mono">
              {todayStr}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          {/* Quick Currency Selector */}
          <div className="flex items-center p-0.5 rounded-[8px] bg-surface-subtle border border-border">
            {currencies.map((c) => (
              <button
                key={c}
                onClick={() => setCurrency(c)}
                className={cn(
                  'px-1.5 py-0.5 text-[9px] font-mono font-bold rounded',
                  currency === c ? 'bg-ink text-gold border border-gold/30' : 'text-muted-text'
                )}
              >
                {c === 'INR' ? '₹' : c === 'USD' ? '$' : 'د.إ'}
              </button>
            ))}
          </div>

          <RoleSwitcher />

          <button
            onClick={() => setCommandPaletteOpen(true)}
            className="p-1.5 rounded-input border border-border bg-surface hover:bg-surface-subtle text-muted-text hover:text-ink transition-colors"
            title="Search"
            aria-label="Search"
          >
            <Search className="w-3.5 h-3.5" />
          </button>

          <button
            onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
            className="p-1.5 rounded-input border border-border bg-surface hover:bg-surface-subtle text-muted-text hover:text-ink transition-colors"
            title="Toggle Theme"
          >
            {theme === 'dark' ? <Sun className="w-3.5 h-3.5 text-gold" /> : <Moon className="w-3.5 h-3.5" />}
          </button>

          <button
            onClick={() => setNotificationsDrawerOpen(true)}
            className="relative p-1.5 rounded-input border border-border bg-surface hover:bg-surface-subtle text-muted-text hover:text-ink transition-colors"
            title="Notifications"
            aria-label="View notifications"
          >
            <Bell className="w-3.5 h-3.5" />
            {unreadCount > 0 && (
              <span className="absolute top-1 right-1 w-2 h-2 rounded-full bg-status-clay animate-pulse" />
            )}
          </button>
        </div>
      </div>
    </header>
  );
}
