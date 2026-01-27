'use client';

import { Calendar, MapPin } from 'lucide-react';
import {
  format,
  parseISO,
  isToday,
  isTomorrow,
  startOfDay,
  addDays,
} from 'date-fns';
import { useCalendarEvents } from '@/lib/hooks/use-signage-data';
import type { CalendarEvent } from '@/lib/types/signage';

function formatEventTime(start: string, end: string, allDay: boolean): string {
  if (allDay) return 'All day';
  try {
    const s = parseISO(start);
    const e = parseISO(end);
    return `${format(s, 'h:mm a')} – ${format(e, 'h:mm a')}`;
  } catch {
    return '';
  }
}

function getDayLabel(date: Date): string {
  if (isToday(date)) return 'Today';
  if (isTomorrow(date)) return 'Tomorrow';
  return format(date, 'EEEE, MMM d');
}

interface DayGroup {
  date: Date;
  label: string;
  events: CalendarEvent[];
}

function groupEventsByDay(events: CalendarEvent[]): DayGroup[] {
  const groups: Map<string, DayGroup> = new Map();

  events.forEach((event) => {
    try {
      const eventDate = startOfDay(parseISO(event.start));
      const key = format(eventDate, 'yyyy-MM-dd');
      if (!groups.has(key)) {
        groups.set(key, {
          date: eventDate,
          label: getDayLabel(eventDate),
          events: [],
        });
      }
      groups.get(key)!.events.push(event);
    } catch {
      // skip malformed dates
    }
  });

  return Array.from(groups.values()).sort(
    (a, b) => a.date.getTime() - b.date.getTime()
  );
}

function MiniWeekStrip({ events }: { events: CalendarEvent[] }) {
  const today = new Date();
  const yesterday = addDays(today, -1);
  const days = Array.from({ length: 7 }, (_, i) => addDays(yesterday, i));

  const eventDates = new Set<string>();
  events.forEach((e) => {
    try {
      eventDates.add(format(parseISO(e.start), 'yyyy-MM-dd'));
    } catch {
      // skip
    }
  });

  return (
    <div className="mb-4 flex gap-2">
      {days.map((day) => {
        const dayKey = format(day, 'yyyy-MM-dd');
        const hasEvents = eventDates.has(dayKey);
        const isCurrentDay = isToday(day);
        return (
          <div
            key={dayKey}
            className={`flex flex-1 flex-col items-center rounded-xl py-2 ${
              isCurrentDay ? 'bg-white/15' : 'bg-white/5'
            }`}
          >
            <span className="text-xs font-bold uppercase tracking-wider text-white/50">
              {format(day, 'EEE')}
            </span>
            <span
              className={`mt-0.5 text-2xl font-bold ${
                isCurrentDay ? 'text-white' : 'text-white/70'
              }`}
            >
              {format(day, 'd')}
            </span>
            {hasEvents && (
              <div className="mt-1 h-1.5 w-1.5 rounded-full bg-purple-400" />
            )}
          </div>
        );
      })}
    </div>
  );
}

// Limit total visible events to fit TV screen without scrolling
const MAX_VISIBLE_EVENTS = 8;

export function CalendarWidget() {
  const { data } = useCalendarEvents();
  const events = data?.events || [];

  if (events.length === 0) {
    return (
      <div className="flex w-full flex-col rounded-2xl bg-black/50 p-6 backdrop-blur-md drop-shadow-lg">
        <div className="mb-3 flex items-center gap-2 text-base font-bold text-white/50">
          <Calendar className="h-5 w-5" />
          Upcoming Events
        </div>
        <div className="flex items-center justify-center py-8 text-lg font-semibold text-white/30">
          No upcoming events
        </div>
      </div>
    );
  }

  const allGroups = groupEventsByDay(events);

  // Distribute events across day groups to fit within MAX_VISIBLE_EVENTS
  let remaining = MAX_VISIBLE_EVENTS;
  const dayGroups = allGroups.map((group) => {
    if (remaining <= 0) return { ...group, events: [], overflow: group.events.length };
    const take = Math.min(group.events.length, remaining);
    remaining -= take;
    return {
      ...group,
      events: group.events.slice(0, take),
      overflow: group.events.length - take,
    };
  }).filter((g) => g.events.length > 0);

  return (
    <div className="flex w-full flex-col rounded-2xl bg-black/50 p-6 backdrop-blur-md drop-shadow-lg">
      <div className="mb-3 flex items-center gap-2 text-base font-bold text-white/50">
        <Calendar className="h-5 w-5" />
        Upcoming Events
      </div>

      <MiniWeekStrip events={events} />

      <div className="space-y-3">
        {dayGroups.map((group) => (
          <div key={group.label}>
            <div className="mb-1.5 text-sm font-bold uppercase tracking-wider text-white/50">
              {group.label}
            </div>
            <div className="space-y-1.5">
              {group.events.map((event) => (
                <div
                  key={event.id}
                  className="flex gap-3 rounded-xl bg-white/5 px-3 py-2"
                >
                  <div
                    className="mt-1 h-full w-1 shrink-0 rounded-full"
                    style={{ backgroundColor: event.calendarColor || '#a78bfa' }}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="text-base font-semibold leading-snug text-white/90">
                      {event.summary}
                    </div>
                    <div className="mt-0.5 flex items-center gap-3 text-sm font-medium text-white/50">
                      <span>{formatEventTime(event.start, event.end, event.allDay)}</span>
                      {event.calendarName && (
                        <span
                          className="text-xs font-semibold"
                          style={{ color: event.calendarColor || '#a78bfa' }}
                        >
                          {event.calendarName}
                        </span>
                      )}
                      {event.location && (
                        <span className="flex items-center gap-1 text-white/40">
                          <MapPin className="h-3 w-3 shrink-0" />
                          <span className="truncate">{event.location}</span>
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              ))}
              {group.overflow > 0 && (
                <div className="pl-7 text-xs font-semibold text-white/30">
                  +{group.overflow} more
                </div>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
