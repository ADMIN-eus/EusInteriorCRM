import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuthStore } from '@/store/useAuthStore';
import { useUiStore, CurrencyCode } from '@/store/useUiStore';
import { useNotificationStore } from '@/store/useNotificationStore';
import { usePermission } from '@/hooks/usePermission';
import { RoleSwitcher } from './RoleSwitcher';
import {
  Search,
  Bell,
  Plus,
  Sparkles,
  Globe2,
  Moon,
  Sun,
  Shield,
  ShieldAlert,
  Layers,
  Clock,
  Compass,
  FileSpreadsheet,
  Database,
  LogOut,
  UserCheck,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';

// Isolated World Clocks ticker component to prevent re-rendering the whole ExecutiveHeader every second
const WorldClocksTicker = React.memo(function WorldClocksTicker() {
  const [time, setTime] = useState(new Date());

  useEffect(() => {
    const timer = setInterval(() => setTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  const formatCityTime = (timeZone: string) => {
    return new Intl.DateTimeFormat('en-GB', {
      hour: '2-digit',
      minute: '2-digit',
      timeZone,
      hour12: false,
    }).format(time);
  };

  return (
    <div className="flex items-center gap-3">
      <span>
        <strong className="text-ink font-semibold">LON</strong> {formatCityTime('Europe/London')}
      </span>
      <span>•</span>
      <span>
        <strong className="text-ink font-semibold">DXB</strong> {formatCityTime('Asia/Dubai')}
      </span>
      <span>•</span>
      <span>
        <strong className="text-ink font-semibold">BOM</strong> {formatCityTime('Asia/Kolkata')}
      </span>
      <span>•</span>
      <span>
        <strong className="text-ink font-semibold">NYC</strong> {formatCityTime('America/New_York')}
      </span>
    </div>
  );
});

export function ExecutiveHeader() {
  const navigate = useNavigate();
  const { currentUser, logout } = useAuthStore();
  const { isSalesOnly, isAdmin } = usePermission();
  const {
    theme,
    setTheme,
    currency,
    setCurrency,
    setCommandPaletteOpen,
    setQuickAddModalOpen,
    setNotificationsDrawerOpen,
    setExecutiveBriefingOpen,
    setGoogleSheetModalOpen,
  } = useUiStore();
  const unreadCount = useNotificationStore((s) => s.unreadCount());

  const handleLogout = () => {
    logout();
    toast.success('Signed out successfully');
    navigate('/login');
  };

  const currencies: CurrencyCode[] = ['INR', 'USD', 'AED'];

  return (
    <header className="sticky top-0 z-30 w-full border-b border-border/80 bg-surface/90 backdrop-blur-xl select-none transition-colors print:hidden">
      {/* Top Micro-Bar: World Clocks & EUS Ticker (Desktop only) */}
      <div className="hidden lg:flex items-center justify-between px-6 py-1.5 border-b border-border/40 text-[10px] font-mono tracking-wider text-muted-text bg-surface-subtle/40">
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-1.5 text-gold font-medium">
            <span className="w-1.5 h-1.5 rounded-full bg-gold animate-pulse" />
            <span className="uppercase tracking-[0.16em]">EUS INTERIOR LIVE</span>
          </div>
          <span className="text-border">|</span>
          <WorldClocksTicker />
        </div>

        <div className="flex items-center gap-3">
          <span className="text-muted-text">
            Studio User: <strong className="text-ink">{currentUser.name}</strong> ({currentUser.title})
          </span>
          <span className="text-border">•</span>
          <button
            onClick={handleLogout}
            className="text-status-clay hover:underline flex items-center gap-1 font-semibold"
            title="Sign out of EUS Interior Studio"
          >
            <LogOut className="w-3 h-3" />
            <span>Sign Out</span>
          </button>
        </div>
      </div>

      {/* Main Global Header Bar */}
      <div className="flex items-center justify-between px-4 sm:px-6 h-16">
        {/* Left Section: Mobile Brand or Search Bar */}
        <div className="flex items-center gap-3">
          {/* Quick Command Search Button */}
          <button
            onClick={() => setCommandPaletteOpen(true)}
            className="flex items-center gap-3 px-3.5 py-2 rounded-input bg-surface-subtle/80 hover:bg-surface-subtle border border-border/80 hover:border-gold/40 text-muted-text hover:text-ink text-xs transition-all shadow-hairline group w-44 sm:w-72"
            title="Search leads, projects, contacts (⌘K)"
          >
            <Search className="w-4 h-4 text-muted-text group-hover:text-gold transition-colors" />
            <span className="font-sans truncate">Search EUS CRM...</span>
            <kbd className="ml-auto hidden sm:inline-block px-1.5 py-0.5 rounded bg-surface border border-border text-[10px] font-mono text-muted-text">
              ⌘K
            </kbd>
          </button>
        </div>

        {/* Right Section: Multi-Currency, Executive Actions, Theme, Role */}
        <div className="flex items-center gap-2 sm:gap-3">
          {/* Multi-Currency Switcher Pill (Billionaire Global Feature) */}
          <div className="flex items-center p-0.5 rounded-input bg-surface-subtle border border-border/80">
            {currencies.map((curr) => {
              const isSelected = currency === curr;
              return (
                <button
                  key={curr}
                  onClick={() => setCurrency(curr)}
                  className={cn(
                    'px-2.5 py-1 text-[11px] font-mono font-semibold rounded-[8px] transition-all',
                    isSelected
                      ? 'bg-ink text-gold border border-gold/40 shadow-sm'
                      : 'text-muted-text hover:text-ink'
                  )}
                  title={`Display financial figures in ${curr}`}
                >
                  {curr === 'INR' ? '₹ INR' : curr === 'USD' ? '$ USD' : 'د.إ AED'}
                </button>
              );
            })}
          </div>

          {/* Executive Briefing Button (Tablet/Desktop) - Hidden for sales persons */}
          {!isSalesOnly && (
            <button
              onClick={() => setExecutiveBriefingOpen(true)}
              className="hidden md:flex items-center gap-1.5 px-3 py-1.5 rounded-input border border-gold/30 bg-gold/5 hover:bg-gold/15 text-gold text-xs font-medium transition-colors"
              title="Open Portfolio Executive Briefing"
            >
              <Sparkles className="w-3.5 h-3.5 text-gold" />
              <span>Briefing</span>
            </button>
          )}

          {/* Google Sheet Real Live Sync Button - Hidden for sales persons */}
          {!isSalesOnly && (
            <button
              onClick={() => setGoogleSheetModalOpen(true)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-input border border-emerald-500/40 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 text-xs font-semibold transition-all shadow-xs"
              title="Google Sheet Live Sync & Webhook Console (Real Data)"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-400" />
              <span className="hidden lg:inline">Google Sheet Live</span>
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
            </button>
          )}

          {/* Database Persistent Engine Status Button */}
          {!isSalesOnly && (
            <button
              onClick={() => navigate('/settings')}
              className="hidden xl:flex items-center gap-1.5 px-3 py-1.5 rounded-input border border-emerald-500/30 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 text-xs font-semibold transition-all shadow-xs"
              title="Persistent Database Active — All Leads & Follow-ups Auto-Saved"
            >
              <Database className="w-3.5 h-3.5 text-emerald-400" />
              <span>DB Active</span>
            </button>
          )}

          {/* Admin Audit Logs Quick Shortcut - Strictly Admin Only */}
          {isAdmin && (
            <button
              onClick={() => navigate('/audit-logs')}
              className="hidden lg:flex items-center gap-1.5 px-3 py-1.5 rounded-input border border-rose-500/30 bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 text-xs font-semibold transition-all shadow-xs"
              title="Forensic Audit Logs — Admin Only Surveillance"
            >
              <ShieldAlert className="w-3.5 h-3.5 text-rose-400" />
              <span>Audit Logs</span>
            </button>
          )}

          {/* Primary Quick CTA: Add VIP Lead */}
          <button
            onClick={() => setQuickAddModalOpen(true)}
            className="btn-gold-luxe flex items-center gap-1.5 px-3.5 py-1.5 rounded-input text-xs font-semibold shadow-gold-sm tracking-wide"
            title="Register High-Net-Worth Lead"
          >
            <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
            <span className="hidden sm:inline">New VIP Lead</span>
          </button>

          {/* Notifications Drawer Trigger */}
          <button
            onClick={() => setNotificationsDrawerOpen(true)}
            className="relative p-2 rounded-input border border-border/80 hover:bg-surface-subtle text-muted-text hover:text-ink transition-colors"
            title="Notifications"
            aria-label="View notifications"
          >
            <Bell className="w-4 h-4" />
            {unreadCount > 0 && (
              <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-status-clay animate-pulse" />
            )}
          </button>

          {/* Theme Switcher (Obsidian Gold / Alabaster Silk) */}
          <button
            onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
            className="p-2 rounded-input border border-border/80 hover:bg-surface-subtle text-muted-text hover:text-ink transition-colors"
            title={theme === 'dark' ? 'Switch to Alabaster Silk (Light)' : 'Switch to Obsidian Caviar (Dark)'}
            aria-label="Toggle Theme"
          >
            {theme === 'dark' ? (
              <Sun className="w-4 h-4 text-gold hover:rotate-45 transition-transform" />
            ) : (
              <Moon className="w-4 h-4 text-bronze hover:-rotate-12 transition-transform" />
            )}
          </button>

          {/* Role Persona Switcher or Sales Person Profile */}
          {isSalesOnly ? (
            <div className="flex items-center gap-2 pl-1">
              <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-input border border-status-sage/40 bg-status-sage/10 text-status-sage text-xs font-medium">
                <UserCheck className="w-3.5 h-3.5" />
                <span className="font-semibold">{currentUser.name}</span>
                <span className="text-[10px] font-mono text-muted-text hidden sm:inline">(Sales)</span>
              </div>
              <button
                onClick={handleLogout}
                className="p-2 rounded-input border border-border/80 hover:border-status-clay/40 text-muted-text hover:text-status-clay transition-colors"
                title="Sign Out"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <RoleSwitcher />
          )}
        </div>
      </div>
    </header>
  );
}
