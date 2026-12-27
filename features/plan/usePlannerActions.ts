"use client";

import { doc, runTransaction } from "firebase/firestore";
import { db } from "@/lib/firebase/config";
import { useAuthStore } from "@/features/family/authStore";
import type { MealEntry, MealType } from "@/types";
import { readDayPlan, withoutUndefined } from "./planData";

export function usePlannerActions() {
  const { user, activeFamilyId } = useAuthStore();

  async function addMealToDate(
    date: string,
    type: MealType,
    meal: Omit<MealEntry, "id" | "completed">,
  ) {
    if (!user || !activeFamilyId || !date) return;

    const ref = doc(db, "families", activeFamilyId, "dayPlans", date);
    const entry = withoutUndefined<MealEntry>({
      ...meal,
      id: crypto.randomUUID(),
      completed: false,
      mealType: type,
    });

    await runTransaction(db, async (transaction) => {
      const snapshot = await transaction.get(ref);
      const plan = readDayPlan(
        date,
        activeFamilyId,
        snapshot.exists() ? snapshot.data() : undefined,
      );
      transaction.set(
        ref,
        {
          id: date,
          date,
          familyId: activeFamilyId,
          updatedAt: Date.now(),
          meals: { [type]: [...plan.meals[type], entry] },
        },
        { merge: true },
      );
    });
  }

  return { addMealToDate };
}
