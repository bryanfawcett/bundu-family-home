"use client";

import { CheckSquare, Clock } from "lucide-react";
import { format, parseISO, isPast, isToday } from "date-fns";
import { useGoogleTasks } from "@/lib/hooks/use-signage-data";

export function TasksWidget() {
  const { data } = useGoogleTasks();
  const tasks = (data?.tasks || []).slice(0, 8);

  if (tasks.length === 0) return null;

  return (
    <div className="flex w-full flex-col rounded-2xl bg-black/50 p-6 backdrop-blur-md drop-shadow-lg">
      <div className="mb-3 flex items-center justify-between">
        <div className="flex items-center gap-2 text-sm font-bold text-white/50">
          <CheckSquare className="h-4 w-4" />
          Tasks
        </div>
        <span className="text-xs font-semibold text-white/30">
          {tasks.length} pending
        </span>
      </div>
      <div className="space-y-2">
        {tasks.map((task) => {
          let dueLabel = "";
          let isOverdue = false;
          let isDueToday = false;
          if (task.due) {
            try {
              const dueDate = parseISO(task.due);
              isOverdue = isPast(dueDate) && !isToday(dueDate);
              isDueToday = isToday(dueDate);
              dueLabel = isOverdue
                ? "Overdue"
                : isDueToday
                  ? "Due today"
                  : format(dueDate, "MMM d");
            } catch {
              // skip
            }
          }

          return (
            <div
              key={task.id}
              className="flex gap-3 rounded-lg bg-white/5 px-3 py-2.5"
            >
              <div className="mt-1 h-4 w-4 shrink-0 rounded border border-white/30" />
              <div className="min-w-0 flex-1">
                <div className="text-[15px] font-semibold leading-tight text-white/90">
                  {task.title}
                </div>
                {task.notes && (
                  <div className="mt-0.5 line-clamp-2 text-xs font-medium leading-relaxed text-white/40">
                    {task.notes}
                  </div>
                )}
                <div className="mt-1 flex items-center gap-2">
                  {task.listName && (
                    <span className="text-xs font-semibold text-purple-400">
                      {task.listName}
                    </span>
                  )}
                  {dueLabel && (
                    <span className="flex items-center gap-1">
                      <Clock className="h-2.5 w-2.5" />
                      <span
                        className={`text-xs font-semibold ${
                          isOverdue
                            ? "text-red-400"
                            : isDueToday
                              ? "text-amber-400"
                              : "text-white/40"
                        }`}
                      >
                        {dueLabel}
                      </span>
                    </span>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
