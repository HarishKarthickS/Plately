"use client";

import { useState } from "react";
import {
  format,
  startOfMonth,
  endOfMonth,
  eachDayOfInterval,
  startOfWeek,
  endOfWeek,
  isSameMonth,
  isSameDay,
} from "date-fns";

import { usePlanRange } from "@/features/plan/usePlanRange";
import { dateKey, dayHref } from "@/features/plan/planData";
import { cn } from "@/lib/utils/cn";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { ChevronLeft, ChevronRight } from "lucide-react";

export default function CalendarPage() {
  const [currentMonth, setCurrentMonth] = useState(() => new Date());

  const monthStart = startOfMonth(currentMonth);
  const monthEnd = endOfMonth(monthStart);
  const calendarStart = startOfWeek(monthStart);
  const calendarEnd = endOfWeek(monthEnd);

  const calendarDays = eachDayOfInterval({
    start: calendarStart,
    end: calendarEnd,
  });

  const {
    plans: monthPlans,
    loading,
    error,
    retry,
    fromCache,
  } = usePlanRange(dateKey(calendarStart), dateKey(calendarEnd));

  const previousMonth = () => {
    setCurrentMonth(
      (prev) => new Date(prev.getFullYear(), prev.getMonth() - 1, 1),
    );
  };

  const nextMonth = () => {
    setCurrentMonth(
      (prev) => new Date(prev.getFullYear(), prev.getMonth() + 1, 1),
    );
  };

  return (
    <div className="mx-auto max-w-4xl h-full flex flex-col pb-8">
      <header className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-text-dark dark:text-foreground">
            Calendar
          </h1>
          <p className="text-stone-500 dark:text-stone-400">
            {format(currentMonth, "MMMM yyyy")}
          </p>
        </div>
        <div className="flex gap-2 bg-white dark:bg-card p-1 rounded-xl border border-stone-100 dark:border-stone-800 shadow-sm">
          <Button
            variant="ghost"
            size="icon"
            onClick={previousMonth}
            aria-label="Previous month"
            className="h-8 w-8 hover:bg-stone-50 dark:hover:bg-stone-800"
          >
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            onClick={nextMonth}
            aria-label="Next month"
            className="h-8 w-8 hover:bg-stone-50 dark:hover:bg-stone-800"
          >
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      </header>

      {loading && (
        <p role="status" className="mb-3 text-sm">
          Loading calendar…
        </p>
      )}
      {fromCache && (
        <p role="status" className="mb-3 text-sm">
          Showing the saved calendar while it connects.
        </p>
      )}
      {error && (
        <div className="mb-3 rounded-xl border bg-card p-4">
          <p role="alert">The calendar couldn&apos;t load.</p>
          <Button variant="outline" className="mt-2" onClick={retry}>
            Retry
          </Button>
        </div>
      )}
      <div className="grid grid-cols-7 gap-px rounded-2xl bg-stone-100 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 overflow-hidden flex-1 shadow-sm">
        {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((day) => (
          <div
            key={day}
            className="bg-stone-50 dark:bg-stone-900 py-3 text-center text-[10px] font-bold text-stone-400 uppercase tracking-widest"
          >
            {day}
          </div>
        ))}

        {calendarDays.map((day) => {
          const dateStr = format(day, "yyyy-MM-dd");
          const plan = monthPlans[dateStr];
          const isCurrentMonth = isSameMonth(day, currentMonth);
          const isToday = isSameDay(day, new Date());

          const hasBreakfast = plan?.meals?.breakfast?.length ? true : false;
          const hasLunch = plan?.meals?.lunch?.length ? true : false;
          const hasDinner = plan?.meals?.dinner?.length ? true : false;
          const hasSnack = plan?.meals?.snack?.length ? true : false;

          return (
            <Link
              key={dateStr}
              href={dayHref(day)}
              aria-current={isToday ? "date" : undefined}
              aria-label={format(day, "EEEE, MMMM d")}
              className={cn(
                "relative bg-white dark:bg-card p-2 transition-all hover:z-10 hover:shadow-lg cursor-pointer flex flex-col min-h-12 gap-1 px-0 sm:min-h-[100px] sm:px-2 focus-visible:z-10 focus-visible:outline focus-visible:-outline-offset-2",
                !isCurrentMonth &&
                  "bg-stone-50/30 dark:bg-stone-900/10 text-stone-300",
              )}
            >
              <time
                dateTime={dateStr}
                className={cn(
                  "flex h-7 w-7 items-center justify-center rounded-full text-sm font-medium transition-colors",
                  isToday
                    ? "bg-soft-sage text-white shadow-sm"
                    : isCurrentMonth
                      ? "text-stone-700 dark:text-stone-300"
                      : "text-stone-300 dark:text-stone-600",
                )}
              >
                {format(day, "d")}
              </time>
              {plan && plan.mealCount > 0 && (
                <span className="mx-auto text-xs sm:hidden">
                  {plan.mealCount}
                </span>
              )}

              <div className="mt-1 hidden flex-col gap-1 overflow-hidden text-[10px] sm:flex">
                {hasBreakfast &&
                  plan?.meals?.breakfast?.map((m) => (
                    <div
                      key={m.id}
                      className="truncate px-1.5 py-0.5 rounded-md bg-orange-50 text-orange-700 border border-orange-100 dark:bg-orange-900/20 dark:text-orange-300 dark:border-orange-900/30"
                    >
                      {m.name}
                    </div>
                  ))}
                {hasLunch &&
                  plan?.meals?.lunch?.map((m) => (
                    <div
                      key={m.id}
                      className="truncate px-1.5 py-0.5 rounded-md bg-green-50 text-green-700 border border-green-100 dark:bg-green-900/20 dark:text-green-300 dark:border-green-900/30"
                    >
                      {m.name}
                    </div>
                  ))}
                {hasSnack &&
                  plan?.meals?.snack?.map((m) => (
                    <div
                      key={m.id}
                      className="truncate px-1.5 py-0.5 rounded-md bg-purple-50 text-purple-700 border border-purple-100 dark:bg-purple-900/20 dark:text-purple-300 dark:border-purple-900/30"
                    >
                      {m.name}
                    </div>
                  ))}
                {hasDinner &&
                  plan?.meals?.dinner?.map((m) => (
                    <div
                      key={m.id}
                      className="truncate px-1.5 py-0.5 rounded-md bg-blue-50 text-blue-700 border border-blue-100 dark:bg-blue-900/20 dark:text-blue-300 dark:border-blue-900/30"
                    >
                      {m.name}
                    </div>
                  ))}
              </div>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
