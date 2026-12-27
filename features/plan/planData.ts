import {
  addDays,
  endOfMonth,
  format,
  startOfMonth,
  startOfWeek,
} from "date-fns";
import type { DayPlan, MealType } from "@/types";

export const MEAL_TYPES: MealType[] = ["breakfast", "lunch", "snack", "dinner"];
export type PlanRange = "today" | "week" | "month";

export function dateKey(date: Date) {
  return format(date, "yyyy-MM-dd");
}

export function dayHref(date: Date, today = new Date()) {
  return dateKey(date) === dateKey(today)
    ? "/today"
    : `/today?date=${dateKey(date)}`;
}

export function planRange(date: Date, range: PlanRange) {
  if (range === "today") return { start: date, end: date };
  if (range === "month")
    return { start: startOfMonth(date), end: endOfMonth(date) };
  const start = startOfWeek(date, { weekStartsOn: 0 });
  return { start, end: addDays(start, 6) };
}

export function readDayPlan(
  id: string,
  familyId: string,
  data: Record<string, unknown> = {},
): DayPlan {
  const slots = data.meals as Partial<DayPlan["meals"]> | undefined;
  const meals = Object.fromEntries(
    MEAL_TYPES.map((type) => {
      const entries = slots?.[type] ?? data[`meals.${type}`];
      return [type, Array.isArray(entries) ? entries : []];
    }),
  ) as DayPlan["meals"];
  return {
    id,
    date: id,
    familyId,
    updatedAt: (data.updatedAt as DayPlan["updatedAt"]) ?? 0,
    mealCount: MEAL_TYPES.reduce(
      (count, type) => count + meals[type].length,
      0,
    ),
    meals,
  };
}

export function withoutUndefined<T extends object>(data: T): T {
  return Object.fromEntries(
    Object.entries(data).filter(([, value]) => value !== undefined),
  ) as T;
}
