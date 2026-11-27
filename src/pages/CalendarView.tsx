import React, { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useLeadStore } from '@/store/useLeadStore';
import { useFollowUpStore } from '@/store/useFollowUpStore';
import { useAuthStore } from '@/store/useAuthStore';
import { Button } from '@/components/ui/button';
import {
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  Compass,
  Phone,
  Users,
  Clock,
  MapPin,
  Flame,
} from 'lucide-react';
import {
  format,
  addMonths,
  subMonths,
  startOfMonth,
  endOfMonth,
  startOfWeek,
  endOfWeek,
  eachDayOfInterval,
  isSameMonth,
  isSameDay,
  isToday,
  parseISO,
} from 'date-fns';
import { cn } from '@/lib/utils';

export function CalendarView() {
  const { leads } = useLeadStore();
  const { followUps } = useFollowUpStore();
  const { users } = useAuthStore();
  const navigate = useNavigate();

  const [currentMonth, setCurrentMonth] = useState<Date>(new Date());
  const [selectedDesignerId, setSelectedDesignerId] = useState<string>('all');
  const [viewType, setViewType] = useState<'month' | 'week'>('month');

  // Next / Prev Month
  const nextMonth = () => setCurrentMonth(addMonths(currentMonth, 1));
  const prevMonth = () => setCurrentMonth(subMonths(currentMonth, 1));

  // Calendar dates generation - memoized
  const calendarDays = useMemo(() => {
    const monthStart = startOfMonth(currentMonth);
    const monthEnd = endOfMonth(monthStart);
    const startDate = startOfWeek(monthStart, { weekStartsOn: 1 });
    const endDate = endOfWeek(monthEnd, { weekStartsOn: 1 });
    return eachDayOfInterval({ start: startDate, end: endDate });
  }, [currentMonth]);

  // Gather all calendar items: Site visits from leads + scheduled follow-ups - memoized
  const allEvents = useMemo(() => {
    const siteVisits = leads
      .filter((l) => l.siteVisitDate && (selectedDesignerId === 'all' || l.assignedDesignerId === selectedDesignerId || l.assignedTo === selectedDesignerId))
      .map((l) => ({
        id: `sv-${l.id}`,
        type: 'site_visit' as const,
        title: `Site Visit: ${l.name}`,
        leadId: l.id,
        date: l.siteVisitDate!.split('T')[0],
        time: l.siteVisitDate!.includes('T') ? l.siteVisitDate!.split('T')[1].slice(0, 5) : '11:00',
        address: l.siteVisitAddress || l.locality,
        assigneeId: l.assignedDesignerId || l.assignedTo,
      }));

    const meetings = followUps
      .filter((f) => f.status === 'pending' && (selectedDesignerId === 'all' || f.assignedTo === selectedDesignerId))
      .map((f) => ({
        id: f.id,
        type: f.type,
        title: `${f.type.toUpperCase()}: ${f.leadName}`,
        leadId: f.leadId,
        date: f.dueDate,
        time: f.time,
        address: f.note,
        assigneeId: f.assignedTo,
      }));

    return [...siteVisits, ...meetings];
  }, [leads, followUps, selectedDesignerId]);

  return (
    <div className="p-4 sm:p-6 md:p-8 space-y-6 max-w-7xl mx-auto select-none">
      {/* 1. Header & Designer Filter */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-border/80 pb-4">
        <div>
          <h1 className="font-serif text-2xl sm:text-3xl font-semibold text-ink tracking-tight">
            Design Studio Calendar
          </h1>
          <p className="text-xs sm:text-sm text-muted-text mt-0.5">
            Coordinate site visits, laser measurements & client reviews across designers.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Filter by Designer */}
          <div className="flex items-center gap-1.5">
            <span className="text-[10px] uppercase font-semibold text-muted-text">Designer:</span>
            <select
              value={selectedDesignerId}
              onChange={(e) => setSelectedDesignerId(e.target.value)}
              className="h-8 rounded-input border border-border bg-surface px-2.5 text-xs text-ink focus:border-bronze"
            >
              <option value="all">All Team Members</option>
              {users.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name} ({u.role.replace('_', ' ')})
                </option>
              ))}
            </select>
          </div>

          {/* Month Navigator */}
          <div className="flex items-center rounded-input border border-border bg-surface p-0.5">
            <button onClick={prevMonth} className="p-1 hover:text-ink text-muted-text">
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="px-3 font-serif font-bold text-xs text-ink min-w-[110px] text-center">
              {format(currentMonth, 'MMMM yyyy')}
            </span>
            <button onClick={nextMonth} className="p-1 hover:text-ink text-muted-text">
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* 2. Month Grid */}
      <div className="card-luxe overflow-hidden">
        {/* Days of week */}
        <div className="grid grid-cols-7 border-b border-border/80 bg-surface-subtle/50 text-center text-[10px] uppercase font-mono tracking-wider text-muted-text font-semibold py-2.5">
          <span>Mon</span>
          <span>Tue</span>
          <span>Wed</span>
          <span>Thu</span>
          <span>Fri</span>
          <span>Sat</span>
          <span>Sun</span>
        </div>

        {/* Days Grid */}
        <div className="grid grid-cols-7 divide-x divide-y divide-border/60">
          {calendarDays.map((day) => {
            const dateStr = format(day, 'yyyy-MM-dd');
            const dayEvents = allEvents.filter((e) => e.date === dateStr);
            const isDayInCurrentMonth = isSameMonth(day, currentMonth);
            const isDayToday = isToday(day);

            return (
              <div
                key={dateStr}
                className={cn(
                  'min-h-[105px] p-2 transition-colors flex flex-col justify-between group',
                  !isDayInCurrentMonth ? 'bg-surface-subtle/30 opacity-40' : 'bg-surface hover:bg-surface-subtle/30',
                  isDayToday && 'bg-gold/10'
                )}
              >
                <div className="flex items-center justify-between mb-1">
                  <span
                    className={cn(
                      'text-xs font-mono font-medium',
                      isDayToday ? 'w-5 h-5 rounded-full bg-gold text-ink flex items-center justify-center font-bold shadow-gold-sm' : 'text-muted-text'
                    )}
                  >
                    {format(day, 'd')}
                  </span>

                  {dayEvents.length > 0 && (
                    <span className="text-[9px] font-mono font-bold text-gold">
                      {dayEvents.length} items
                    </span>
                  )}
                </div>

                <div className="space-y-1 overflow-y-auto max-h-20 scrollbar-none">
                  {dayEvents.map((evt) => (
                    <div
                      key={evt.id}
                      onClick={() => navigate(`/leads/${evt.leadId}`)}
                      className={cn(
                        'p-1 rounded text-[10px] font-medium truncate cursor-pointer transition-colors shadow-2xs border',
                        evt.type === 'site_visit'
                          ? 'bg-status-slate/15 text-status-slate border-status-slate/30 hover:bg-status-slate/25'
                          : 'bg-surface border-border text-ink hover:border-bronze'
                      )}
                      title={`${evt.title} at ${evt.time}`}
                    >
                      <span className="font-mono font-bold mr-1">{evt.time}</span>
                      <span>{evt.title}</span>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
