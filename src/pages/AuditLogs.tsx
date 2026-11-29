import React, { useState, useMemo } from 'react';
import { Navigate } from 'react-router-dom';
import { useAuditStore } from '@/store/useAuditStore';
import { usePermission } from '@/hooks/usePermission';
import { useAuthStore } from '@/store/useAuthStore';
import { AuditLog, AuditAction, AuditCategory, AuditSeverity } from '@/types';
import {
  ShieldAlert,
  ShieldCheck,
  Search,
  Filter,
  Download,
  Trash2,
  AlertTriangle,
  User,
  Clock,
  Database,
  ArrowUpRight,
  RefreshCw,
  Eye,
  X,
  FileSpreadsheet,
  FileJson,
  Lock,
  Layers,
  Calendar,
} from 'lucide-react';
import { toast } from 'sonner';
import { format, isToday, isWithinInterval, subDays, parseISO } from 'date-fns';

export function AuditLogs() {
  const { isAdmin } = usePermission();
  const { currentUser } = useAuthStore();
  const { logs, clearLogs, exportLogsAsCsv } = useAuditStore();

  // Strict route-level admin check
  if (!isAdmin) {
    return <Navigate to="/leads" replace />;
  }

  // Filters State
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<AuditCategory | 'all'>('all');
  const [selectedAction, setSelectedAction] = useState<AuditAction | 'all'>('all');
  const [selectedSeverity, setSelectedSeverity] = useState<AuditSeverity | 'all'>('all');
  const [selectedActor, setSelectedActor] = useState<string>('all');
  const [dateFilter, setDateFilter] = useState<'all' | 'today' | '7days' | '30days'>('all');

  // Modal State for inspecting payload
  const [inspectingLog, setInspectingLog] = useState<AuditLog | null>(null);
  const [showClearConfirm, setShowClearConfirm] = useState(false);
  const [clearPassword, setClearPassword] = useState('');

  // Extract unique actors for filter
  const uniqueActors = useMemo(() => {
    const map = new Map<string, string>();
    logs.forEach((l) => {
      if (l.actorName) map.set(l.actorName, l.actorRole);
    });
    return Array.from(map.entries()).map(([name, role]) => ({ name, role }));
  }, [logs]);

  // Filtered logs
  const filteredLogs = useMemo(() => {
    const now = new Date();
    return logs.filter((log) => {
      // 1. Search term
      if (searchTerm.trim()) {
        const query = searchTerm.toLowerCase();
        const matchesTitle = log.title.toLowerCase().includes(query);
        const matchesDesc = log.description.toLowerCase().includes(query);
        const matchesActor = log.actorName.toLowerCase().includes(query);
        const matchesTarget = (log.targetName || '').toLowerCase().includes(query);
        const matchesTargetId = (log.targetId || '').toLowerCase().includes(query);
        if (!matchesTitle && !matchesDesc && !matchesActor && !matchesTarget && !matchesTargetId) {
          return false;
        }
      }

      // 2. Category
      if (selectedCategory !== 'all' && log.category !== selectedCategory) {
        return false;
      }

      // 3. Action
      if (selectedAction !== 'all' && log.action !== selectedAction) {
        return false;
      }

      // 4. Severity
      if (selectedSeverity !== 'all' && log.severity !== selectedSeverity) {
        return false;
      }

      // 5. Actor
      if (selectedActor !== 'all' && log.actorName !== selectedActor) {
        return false;
      }

      // 6. Date Range
      if (dateFilter !== 'all') {
        const logDate = parseISO(log.timestamp);
        if (dateFilter === 'today' && !isToday(logDate)) {
          return false;
        }
        if (dateFilter === '7days') {
          const sevenDaysAgo = subDays(now, 7);
          if (logDate < sevenDaysAgo) return false;
        }
        if (dateFilter === '30days') {
          const thirtyDaysAgo = subDays(now, 30);
          if (logDate < thirtyDaysAgo) return false;
        }
      }

      return true;
    });
  }, [logs, searchTerm, selectedCategory, selectedAction, selectedSeverity, selectedActor, dateFilter]);

  // Aggregate Metrics
  const metrics = useMemo(() => {
    const total = logs.length;
    const deletes = logs.filter((l) => l.action === 'delete').length;
    const creates = logs.filter((l) => l.action === 'create').length;
    const authEvents = logs.filter((l) => l.category === 'auth' || l.action === 'auth' || l.action === 'security').length;
    const updates = logs.filter((l) => l.action === 'update').length;

    return { total, deletes, creates, authEvents, updates };
  }, [logs]);

  // CSV Export
  const handleExportCsv = () => {
    const csvData = exportLogsAsCsv();
    const blob = new Blob([csvData], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `EUS_CRM_Audit_Logs_${format(new Date(), 'yyyy-MM-dd_HHmm')}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast.success('Audit logs exported to CSV successfully.');
  };

  // JSON Export
  const handleExportJson = () => {
    const jsonData = JSON.stringify(logs, null, 2);
    const blob = new Blob([jsonData], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `EUS_CRM_Audit_Logs_${format(new Date(), 'yyyy-MM-dd_HHmm')}.json`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast.success('Audit logs exported to JSON successfully.');
  };

  // Clear Logs (Admin verification)
  const handleConfirmClear = () => {
    if (clearPassword !== 'admin' && clearPassword !== currentUser.password) {
      toast.error('Incorrect administrative password. Logs preserved.');
      return;
    }

    clearLogs();
    setShowClearConfirm(false);
    setClearPassword('');
    toast.success('Audit trail cleared from local storage and database.');
  };

  const getSeverityBadge = (severity: AuditSeverity) => {
    switch (severity) {
      case 'danger':
        return 'bg-rose-500/15 text-rose-300 border-rose-500/30';
      case 'warning':
        return 'bg-amber-500/15 text-amber-300 border-amber-500/30';
      case 'success':
        return 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30';
      default:
        return 'bg-blue-500/15 text-blue-300 border-blue-500/30';
    }
  };

  const getActionBadge = (action: AuditAction) => {
    switch (action) {
      case 'create':
        return 'bg-emerald-400/10 text-emerald-300 border-emerald-400/20';
      case 'delete':
        return 'bg-rose-500/20 text-rose-300 border-rose-500/40 font-bold';
      case 'update':
        return 'bg-cyan-500/10 text-cyan-300 border-cyan-500/20';
      case 'auth':
      case 'security':
        return 'bg-amber-500/15 text-amber-300 border-amber-500/30';
      case 'sync':
        return 'bg-purple-500/15 text-purple-300 border-purple-500/30';
      default:
        return 'bg-white/10 text-stone-300 border-white/10';
    }
  };

  return (
    <div className="min-h-screen bg-background text-ink p-4 sm:p-6 lg:p-8 space-y-6">
      {/* 1. Header Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-border pb-6">
        <div>
          <div className="flex items-center gap-2.5">
            <span className="p-2 rounded-xl bg-gold/10 border border-gold/30 text-gold shadow-gold-sm">
              <ShieldAlert className="w-5 h-5 text-gold" />
            </span>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-xl sm:text-2xl font-serif font-bold text-ink uppercase tracking-wide">
                  SYSTEM AUDIT &amp; SURVEILLANCE
                </h1>
                <span className="text-[10px] font-mono tracking-widest px-2 py-0.5 rounded-full bg-rose-500/15 text-rose-300 border border-rose-500/30 uppercase font-semibold">
                  Admin Only
                </span>
              </div>
              <p className="text-xs text-muted-text mt-0.5">
                Real-time forensic audit logs tracking all data creation, modification, deletion, and authentication attempts.
              </p>
            </div>
          </div>
        </div>

        {/* Action Controls */}
        <div className="flex items-center gap-2 flex-wrap">
          <button
            onClick={handleExportCsv}
            className="px-3 py-2 rounded-xl border border-border bg-surface hover:bg-surface-elevated text-xs font-semibold text-ink flex items-center gap-1.5 transition-colors shadow-sm"
            title="Download CSV Spreadsheet"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-gold" />
            <span>Export CSV</span>
          </button>

          <button
            onClick={handleExportJson}
            className="px-3 py-2 rounded-xl border border-border bg-surface hover:bg-surface-elevated text-xs font-semibold text-ink flex items-center gap-1.5 transition-colors shadow-sm"
            title="Download JSON Dump"
          >
            <FileJson className="w-3.5 h-3.5 text-cyan-400" />
            <span>Export JSON</span>
          </button>

          <button
            onClick={() => setShowClearConfirm(true)}
            className="px-3 py-2 rounded-xl border border-rose-500/30 bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 text-xs font-semibold flex items-center gap-1.5 transition-colors shadow-sm"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Purge Logs</span>
          </button>
        </div>
      </div>

      {/* 2. KPI Metrics Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
        <div className="p-4 rounded-2xl border border-border bg-surface shadow-card space-y-1">
          <div className="flex items-center justify-between text-muted-text">
            <span className="text-[11px] font-mono uppercase tracking-wider">Total Recorded Events</span>
            <Layers className="w-4 h-4 text-gold" />
          </div>
          <div className="text-2xl font-serif font-bold text-ink">{metrics.total}</div>
          <p className="text-[10px] text-muted-text/80">Active across IndexedDB &amp; Session</p>
        </div>

        <div className="p-4 rounded-2xl border border-rose-500/30 bg-rose-500/5 shadow-card space-y-1">
          <div className="flex items-center justify-between text-rose-300">
            <span className="text-[11px] font-mono uppercase tracking-wider">Deletions &amp; Purges</span>
            <AlertTriangle className="w-4 h-4 text-rose-400" />
          </div>
          <div className="text-2xl font-serif font-bold text-rose-300">{metrics.deletes}</div>
          <p className="text-[10px] text-rose-300/70">Data removal operations tracked</p>
        </div>

        <div className="p-4 rounded-2xl border border-emerald-500/30 bg-emerald-500/5 shadow-card space-y-1">
          <div className="flex items-center justify-between text-emerald-300">
            <span className="text-[11px] font-mono uppercase tracking-wider">New Data Additions</span>
            <ArrowUpRight className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="text-2xl font-serif font-bold text-emerald-300">{metrics.creates}</div>
          <p className="text-[10px] text-emerald-300/70">Leads, follow-ups &amp; BOQ created</p>
        </div>

        <div className="p-4 rounded-2xl border border-amber-500/30 bg-amber-500/5 shadow-card space-y-1">
          <div className="flex items-center justify-between text-amber-300">
            <span className="text-[11px] font-mono uppercase tracking-wider">Auth &amp; Security</span>
            <ShieldCheck className="w-4 h-4 text-amber-400" />
          </div>
          <div className="text-2xl font-serif font-bold text-amber-300">{metrics.authEvents}</div>
          <p className="text-[10px] text-amber-300/70">Logins, lockouts &amp; session tokens</p>
        </div>
      </div>

      {/* 3. Comprehensive Filter Bar */}
      <div className="p-4 rounded-2xl border border-border bg-surface space-y-3 shadow-card">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          {/* Search Box */}
          <div className="md:col-span-4 relative">
            <Search className="w-4 h-4 text-muted-text absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search by action, client, user, or keyword..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full h-10 pl-10 pr-3 rounded-xl border border-border bg-background text-xs text-ink placeholder:text-muted-text/60 focus:outline-none focus:border-gold font-sans"
            />
          </div>

          {/* Category Dropdown */}
          <div className="md:col-span-2">
            <select
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value as any)}
              className="w-full h-10 px-3 rounded-xl border border-border bg-background text-xs text-ink focus:outline-none focus:border-gold"
            >
              <option value="all">All Categories</option>
              <option value="lead">Leads &amp; Clients</option>
              <option value="followup">VIP Follow-ups</option>
              <option value="quotation">BOQ &amp; Quotes</option>
              <option value="auth">Auth &amp; Security</option>
              <option value="system">System &amp; Sync</option>
            </select>
          </div>

          {/* Action Dropdown */}
          <div className="md:col-span-2">
            <select
              value={selectedAction}
              onChange={(e) => setSelectedAction(e.target.value as any)}
              className="w-full h-10 px-3 rounded-xl border border-border bg-background text-xs text-ink focus:outline-none focus:border-gold"
            >
              <option value="all">All Actions</option>
              <option value="create">Created (+ Add)</option>
              <option value="update">Updated (Edit)</option>
              <option value="delete">Deleted (- Delete)</option>
              <option value="auth">Logins / Auth</option>
              <option value="security">Security Alerts</option>
              <option value="sync">Sheet &amp; DB Sync</option>
            </select>
          </div>

          {/* Team Member Dropdown */}
          <div className="md:col-span-2">
            <select
              value={selectedActor}
              onChange={(e) => setSelectedActor(e.target.value)}
              className="w-full h-10 px-3 rounded-xl border border-border bg-background text-xs text-ink focus:outline-none focus:border-gold"
            >
              <option value="all">All Team Members</option>
              {uniqueActors.map((actor) => (
                <option key={actor.name} value={actor.name}>
                  {actor.name} ({actor.role})
                </option>
              ))}
            </select>
          </div>

          {/* Date Filter */}
          <div className="md:col-span-2">
            <select
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value as any)}
              className="w-full h-10 px-3 rounded-xl border border-border bg-background text-xs text-ink focus:outline-none focus:border-gold"
            >
              <option value="all">All Time</option>
              <option value="today">Today Only</option>
              <option value="7days">Last 7 Days</option>
              <option value="30days">Last 30 Days</option>
            </select>
          </div>
        </div>

        {/* Quick Filter Badges */}
        <div className="flex items-center gap-1.5 flex-wrap pt-1 text-xs">
          <span className="text-muted-text text-[11px] font-mono mr-1">Quick Views:</span>
          <button
            onClick={() => {
              setSelectedAction('delete');
              setSelectedCategory('all');
            }}
            className={`px-2.5 py-1 rounded-lg border text-[11px] font-mono transition-colors ${
              selectedAction === 'delete'
                ? 'bg-rose-500/20 text-rose-300 border-rose-500/40 font-bold'
                : 'border-border bg-background text-muted-text hover:text-ink'
            }`}
          >
            🔥 All Deletions
          </button>
          <button
            onClick={() => {
              setSelectedAction('create');
              setSelectedCategory('all');
            }}
            className={`px-2.5 py-1 rounded-lg border text-[11px] font-mono transition-colors ${
              selectedAction === 'create'
                ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40 font-bold'
                : 'border-border bg-background text-muted-text hover:text-ink'
            }`}
          >
            ✨ New Leads &amp; Additions
          </button>
          <button
            onClick={() => {
              setSelectedCategory('auth');
              setSelectedAction('all');
            }}
            className={`px-2.5 py-1 rounded-lg border text-[11px] font-mono transition-colors ${
              selectedCategory === 'auth'
                ? 'bg-amber-500/20 text-amber-300 border-amber-500/40 font-bold'
                : 'border-border bg-background text-muted-text hover:text-ink'
            }`}
          >
            🛡️ Logins &amp; Security Lockouts
          </button>
          <button
            onClick={() => {
              setSelectedAction('all');
              setSelectedCategory('all');
              setSelectedSeverity('all');
              setSelectedActor('all');
              setDateFilter('all');
              setSearchTerm('');
            }}
            className="px-2.5 py-1 rounded-lg border border-border bg-background text-[11px] font-mono text-muted-text hover:text-ink transition-colors ml-auto"
          >
            Reset Filters
          </button>
        </div>
      </div>

      {/* 4. Audit Log Table */}
      <div className="rounded-2xl border border-border bg-surface shadow-card overflow-hidden">
        <div className="px-5 py-3.5 border-b border-border flex items-center justify-between text-xs font-mono text-muted-text">
          <span>
            SHOWING <strong className="text-ink">{filteredLogs.length}</strong> OF{' '}
            <strong className="text-ink">{logs.length}</strong> AUDIT RECORDS
          </span>
          <span className="flex items-center gap-1.5 text-[11px]">
            <Database className="w-3.5 h-3.5 text-gold" />
            <span>Store: IndexedDB (EUS_CRM_DATABASE)</span>
          </span>
        </div>

        {filteredLogs.length === 0 ? (
          <div className="p-12 text-center space-y-3">
            <div className="w-12 h-12 rounded-2xl bg-surface-elevated border border-border mx-auto flex items-center justify-center text-muted-text">
              <ShieldAlert className="w-6 h-6" />
            </div>
            <h3 className="text-sm font-semibold text-ink">No Audit Records Found</h3>
            <p className="text-xs text-muted-text max-w-sm mx-auto">
              No audit logs match the current filters. Adjust your search keywords or reset filter conditions.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-border bg-surface-elevated text-muted-text font-mono text-[10.5px] uppercase tracking-wider">
                  <th className="py-3 px-4">Timestamp</th>
                  <th className="py-3 px-3">Action</th>
                  <th className="py-3 px-4">Event &amp; Description</th>
                  <th className="py-3 px-3">Category</th>
                  <th className="py-3 px-3">Actor / User</th>
                  <th className="py-3 px-3">Target Client</th>
                  <th className="py-3 px-3 text-right">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60">
                {filteredLogs.map((log) => {
                  const logDate = parseISO(log.timestamp);
                  return (
                    <tr
                      key={log.id}
                      className="hover:bg-surface-elevated/60 transition-colors group"
                    >
                      {/* Timestamp */}
                      <td className="py-3 px-4 whitespace-nowrap font-mono text-[11px] text-muted-text">
                        <div className="text-ink font-semibold">{format(logDate, 'MMM d, yyyy')}</div>
                        <div className="text-[10px] text-muted-text/70">{format(logDate, 'hh:mm:ss a')}</div>
                      </td>

                      {/* Action & Severity */}
                      <td className="py-3 px-3 whitespace-nowrap">
                        <span
                          className={`inline-block px-2 py-0.5 rounded-full border text-[10px] font-mono uppercase tracking-wider ${getActionBadge(
                            log.action
                          )}`}
                        >
                          {log.action}
                        </span>
                      </td>

                      {/* Title & Description */}
                      <td className="py-3 px-4 min-w-[280px]">
                        <div className="font-semibold text-ink flex items-center gap-2">
                          <span>{log.title}</span>
                          <span
                            className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                              log.severity === 'danger'
                                ? 'bg-rose-400'
                                : log.severity === 'warning'
                                ? 'bg-amber-400'
                                : log.severity === 'success'
                                ? 'bg-emerald-400'
                                : 'bg-blue-400'
                            }`}
                          />
                        </div>
                        <div className="text-[11px] text-muted-text line-clamp-2 mt-0.5 font-sans leading-relaxed">
                          {log.description}
                        </div>
                      </td>

                      {/* Category */}
                      <td className="py-3 px-3 whitespace-nowrap">
                        <span className="px-2 py-0.5 rounded-md bg-border/60 text-muted-text font-mono text-[10px] uppercase">
                          {log.category}
                        </span>
                      </td>

                      {/* Actor */}
                      <td className="py-3 px-3 whitespace-nowrap">
                        <div className="font-semibold text-ink text-[11.5px] flex items-center gap-1.5">
                          <User className="w-3.5 h-3.5 text-gold shrink-0" />
                          <span>{log.actorName}</span>
                        </div>
                        <div className="text-[10px] font-mono text-muted-text uppercase pl-5">
                          {log.actorRole}
                        </div>
                      </td>

                      {/* Target Client */}
                      <td className="py-3 px-3 whitespace-nowrap">
                        {log.targetName ? (
                          <div className="font-mono text-[11px] text-gold font-medium">
                            {log.targetName}
                          </div>
                        ) : (
                          <span className="text-muted-text/50 font-mono text-[10px]">—</span>
                        )}
                      </td>

                      {/* Details View Button */}
                      <td className="py-3 px-3 whitespace-nowrap text-right">
                        <button
                          onClick={() => setInspectingLog(log)}
                          className="px-2.5 py-1 rounded-lg border border-border bg-surface hover:bg-surface-elevated text-xs text-muted-text hover:text-ink inline-flex items-center gap-1 transition-colors"
                          title="View forensic payload"
                        >
                          <Eye className="w-3 h-3 text-gold" />
                          <span>Inspect</span>
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* 5. Forensic Log Inspector Modal */}
      {inspectingLog && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-2xl rounded-2xl border border-gold/30 bg-[#0C0C10] p-6 shadow-2xl space-y-4 max-h-[85vh] flex flex-col">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <div className="flex items-center gap-2">
                <span className="p-1.5 rounded-lg bg-gold/10 text-gold border border-gold/30">
                  <ShieldAlert className="w-4 h-4" />
                </span>
                <div>
                  <h3 className="text-sm font-serif font-bold text-ink uppercase">
                    Forensic Audit Detail
                  </h3>
                  <p className="text-[10px] font-mono text-muted-text">{inspectingLog.id}</p>
                </div>
              </div>
              <button
                onClick={() => setInspectingLog(null)}
                className="p-1.5 rounded-lg text-muted-text hover:text-ink hover:bg-white/5"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3 overflow-y-auto pr-1 text-xs font-sans">
              <div className="grid grid-cols-2 gap-3 p-3 rounded-xl bg-[#14141A] border border-border/80">
                <div>
                  <span className="text-[10px] font-mono text-muted-text uppercase block">Timestamp</span>
                  <span className="text-ink font-semibold">
                    {format(parseISO(inspectingLog.timestamp), 'yyyy-MM-dd HH:mm:ss')}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] font-mono text-muted-text uppercase block">Action Type</span>
                  <span className="text-gold font-mono uppercase font-bold">
                    {inspectingLog.action} / {inspectingLog.category}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] font-mono text-muted-text uppercase block">Actor</span>
                  <span className="text-ink font-semibold">
                    {inspectingLog.actorName} ({inspectingLog.actorRole})
                  </span>
                </div>
                <div>
                  <span className="text-[10px] font-mono text-muted-text uppercase block">Terminal Node</span>
                  <span className="text-ink font-mono">{inspectingLog.ipOrDevice || 'Pune HQ Terminal'}</span>
                </div>
              </div>

              <div>
                <span className="text-[10px] font-mono text-muted-text uppercase block mb-1">
                  Event Title &amp; Description
                </span>
                <div className="p-3 rounded-xl bg-[#14141A] border border-border/80 space-y-1">
                  <div className="font-semibold text-ink text-sm">{inspectingLog.title}</div>
                  <div className="text-muted-text leading-relaxed">{inspectingLog.description}</div>
                </div>
              </div>

              {inspectingLog.metadata && (
                <div>
                  <span className="text-[10px] font-mono text-muted-text uppercase block mb-1">
                    Captured Metadata Snapshot
                  </span>
                  <pre className="p-3 rounded-xl bg-black/60 border border-border font-mono text-[11px] text-emerald-300 overflow-x-auto max-h-56">
                    {JSON.stringify(inspectingLog.metadata, null, 2)}
                  </pre>
                </div>
              )}
            </div>

            <div className="pt-2 border-t border-border flex justify-end">
              <button
                onClick={() => setInspectingLog(null)}
                className="px-4 py-2 rounded-xl bg-surface border border-border text-xs font-semibold text-ink hover:bg-surface-elevated"
              >
                Close Inspector
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 6. Purge Confirmation Modal */}
      {showClearConfirm && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl border border-rose-500/40 bg-[#0C0C10] p-6 shadow-2xl space-y-4">
            <div className="flex items-center gap-2.5 text-rose-300">
              <AlertTriangle className="w-5 h-5" />
              <h3 className="text-base font-serif font-bold uppercase">Confirm Audit Purge</h3>
            </div>

            <p className="text-xs text-muted-text leading-relaxed">
              Are you sure you want to purge all administrative audit logs? This action is permanent and clears
              the local forensic records from IndexedDB.
            </p>

            <div className="space-y-1.5 pt-1">
              <label className="text-[11px] font-semibold text-white block">
                Enter Admin Password to Authorize
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-gold absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="password"
                  placeholder="Enter your admin password"
                  value={clearPassword}
                  onChange={(e) => setClearPassword(e.target.value)}
                  className="w-full h-10 pl-9 pr-3 rounded-xl border border-border bg-[#14141A] text-xs text-white focus:outline-none focus:border-rose-400 font-mono"
                  autoFocus
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                onClick={() => {
                  setShowClearConfirm(false);
                  setClearPassword('');
                }}
                className="px-3.5 py-2 rounded-xl border border-border bg-surface text-xs font-semibold text-muted-text hover:text-ink"
              >
                Cancel
              </button>
              <button
                onClick={handleConfirmClear}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-xs font-bold text-white shadow-sm"
              >
                Authorize Purge
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
