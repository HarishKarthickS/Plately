"use client";

import { useState, useEffect } from "react";
import { doc, onSnapshot, runTransaction } from "firebase/firestore";
import { db } from "@/lib/firebase/config";
import { useAuthStore } from "@/features/family/authStore";
import type { DayPlan, MealEntry, MealType } from "@/types";
import { readDayPlan, withoutUndefined } from "./planData";
import { usePlannerActions } from "./usePlannerActions";

export function usePlan(date: string) {
  const { user, activeFamilyId } = useAuthStore();
  const { addMealToDate } = usePlannerActions();
  const key = JSON.stringify([user?.uid, activeFamilyId, date]);
  const [result, setResult] = useState<{
    key: string;
    plan: DayPlan | null;
    error?: boolean;
  }>();
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!user || !activeFamilyId || !date) return;
    return onSnapshot(
      doc(db, "families", activeFamilyId, "dayPlans", date),
      (snapshot) =>
        setResult({
          key,
          plan: readDayPlan(
            date,
            activeFamilyId,
            snapshot.exists() ? snapshot.data() : undefined,
          ),
        }),
      () => setResult({ key, plan: null, error: true }),
    );
  }, [user, activeFamilyId, date, key, attempt]);

  const current = result?.key === key ? result : undefined;

  const addMealToDay = (
    type: MealType,
    meal: Omit<MealEntry, "id" | "completed">,
  ) => addMealToDate(date, type, meal);

  const updateSlot = async (
    type: MealType,
    entry: MealEntry,
    update: (slot: MealEntry[]) => MealEntry[],
  ) => {
    if (!user || !activeFamilyId || !date) return;
    const ref = doc(db, "families", activeFamilyId, "dayPlans", date);
    await runTransaction(db, async (transaction) => {
      const snapshot = await transaction.get(ref);
      if (!snapshot.exists()) return;
      const slot = readDayPlan(date, activeFamilyId, snapshot.data()).meals[
        type
      ];
      if (!slot.some((meal) => meal.id === entry.id)) return;
      transaction.update(ref, {
        [`meals.${type}`]: update(slot),
        updatedAt: Date.now(),
      });
    });
  };

  const removeMealFromDay = (type: MealType, entry: MealEntry) =>
    updateSlot(type, entry, (slot) =>
      slot.filter((meal) => meal.id !== entry.id),
    );

  const toggleMealCompletion = (type: MealType, entry: MealEntry) => {
    const completed = !entry.completed;
    return updateSlot(type, entry, (slot) =>
      slot.map((meal) =>
        meal.id === entry.id
          ? withoutUndefined({
              ...meal,
              completed,
              completedAt: completed ? Date.now() : undefined,
            })
          : meal,
      ),
    );
  };

  return {
    dayPlan: current?.plan ?? null,
    loading: Boolean(user && activeFamilyId && date && !current),
    error: current?.error,
    retry: () => {
      setResult(undefined);
      setAttempt((value) => value + 1);
    },
    addMealToDay,
    removeMealFromDay,
    toggleMealCompletion,
  };
}
