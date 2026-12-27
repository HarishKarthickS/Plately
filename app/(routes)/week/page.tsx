"use client";

import { useState } from "react";
import Link from "next/link";
import { addDays, format, isSameDay } from "date-fns";
import {
  ArrowUpRight,
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  ShoppingBasket,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils/cn";
import {
  dateKey,
  dayHref,
  MEAL_TYPES,
  planRange,
} from "@/features/plan/planData";
import { usePlanRange } from "@/features/plan/usePlanRange";

export default function WeekPage() {
  const [offset, setOffset] = useState(0);
  const today = new Date();
  const { start, end } = planRange(addDays(today, offset * 7), "week");
  const days = Array.from({ length: 7 }, (_, index) => addDays(start, index));
  const { plans, loading, error, fromCache, retry } = usePlanRange(
    dateKey(start),
    dateKey(end),
  );
  const mealCount = Object.values(plans).reduce(
    (count, plan) => count + plan.mealCount,
    0,
  );
  const readyDays = Object.values(plans).filter(
    (plan) => plan.mealCount > 0,
  ).length;

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <header className="relative overflow-hidden rounded-[1.6rem] bg-forest px-6 py-7 text-paper sm:px-9 sm:py-9">
        <div className="pointer-events-none absolute inset-0 bg-gingham opacity-60" />
        <div className="relative flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <CalendarDays
              aria-hidden="true"
              className="mb-4 size-6 text-paper"
            />
            <h1 className="font-display text-4xl font-semibold sm:text-5xl">
              Weekly menu
            </h1>
            <p className="mt-2 text-paper/85" aria-live="polite">
              {format(start, "MMM d")} – {format(end, "MMM d, yyyy")}
            </p>
          </div>
          {!loading && !error && (
            <div className="border-t border-paper/25 pt-4 sm:border-l sm:border-t-0 sm:pl-5 sm:pt-0">
              <p className="font-display text-2xl">
                {readyDays} of 7 days planned
              </p>
              <p className="mt-1 text-sm text-paper/80">
                {mealCount} {mealCount === 1 ? "meal" : "meals"} on the menu
              </p>
            </div>
          )}
        </div>
      </header>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1 rounded-xl border bg-card p-1">
          <Button
            variant="ghost"
            size="icon"
            aria-label="Previous week"
            onClick={() => setOffset((value) => value - 1)}
          >
            <ChevronLeft className="size-5" />
          </Button>
          <Button variant="ghost" onClick={() => setOffset(0)}>
            This week
          </Button>
          <Button
            variant="ghost"
            size="icon"
            aria-label="Next week"
            onClick={() => setOffset((value) => value + 1)}
          >
            <ChevronRight className="size-5" />
          </Button>
        </div>
        <Button variant="outline" asChild>
          <Link href={`/grocery?week=${dateKey(start)}`}>
            <ShoppingBasket className="mr-2 size-4" /> Market list
          </Link>
        </Button>
      </div>

      {error ? (
        <div className="rounded-2xl border bg-card p-5">
          <p role="alert">
            The menu couldn&apos;t load. Check your connection and try again.
          </p>
          <Button variant="outline" className="mt-3" onClick={retry}>
            Retry
          </Button>
        </div>
      ) : (
        <>
          {loading && (
            <p role="status" className="text-sm text-muted-foreground">
              Loading this menu…
            </p>
          )}
          {fromCache && (
            <p role="status" className="text-sm text-muted-foreground">
              Showing the saved menu while it connects.
            </p>
          )}
          {!loading && !fromCache && mealCount === 0 && (
            <p className="rounded-2xl border border-dashed bg-card px-5 py-4 text-sm text-muted-foreground">
              Pick any day below to plan breakfast, lunch, a snack, or dinner.
            </p>
          )}
          <ol className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7">
            {days.map((day) => {
              const key = dateKey(day);
              const plan = plans[key];
              const current = isSameDay(day, today);
              return (
                <li key={key} className="min-w-0">
                  <Link
                    href={dayHref(day, today)}
                    aria-current={current ? "date" : undefined}
                    className={cn(
                      "group flex h-full min-h-28 flex-col gap-3 rounded-2xl border bg-card p-4 transition hover:border-primary focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring xl:min-h-52",
                      current && "border-primary/60 ring-1 ring-primary/20",
                    )}
                  >
                    <div className="flex items-start justify-between gap-2 border-b pb-2">
                      <div>
                        <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                          {format(day, "EEE")}
                          {current ? " · Today" : ""}
                        </p>
                        <p className="font-display text-3xl leading-none">
                          {format(day, "d")}
                        </p>
                      </div>
                      <ArrowUpRight
                        aria-hidden="true"
                        className="size-4 shrink-0 text-muted-foreground group-hover:text-primary"
                      />
                    </div>
                    {plan?.mealCount ? (
                      MEAL_TYPES.map(
                        (type) =>
                          plan.meals[type].length > 0 && (
                            <div key={type}>
                              <p className="text-xs font-bold capitalize text-muted-foreground">
                                {type}
                              </p>
                              <ul className="mt-1 space-y-1 text-sm">
                                {plan.meals[type].map((meal) => (
                                  <li
                                    key={meal.id}
                                    className="flex items-baseline gap-1 break-words [overflow-wrap:anywhere]"
                                  >
                                    {meal.completed && (
                                      <>
                                        <Check
                                          className="size-3 shrink-0 self-center"
                                          aria-hidden="true"
                                        />
                                        <span className="sr-only">Done:</span>
                                      </>
                                    )}
                                    {meal.name}
                                  </li>
                                ))}
                              </ul>
                            </div>
                          ),
                      )
                    ) : (
                      <p className="text-sm text-muted-foreground">
                        {loading ? " " : "Plan a meal"}
                      </p>
                    )}
                  </Link>
                </li>
              );
            })}
          </ol>
        </>
      )}
    </div>
  );
}
