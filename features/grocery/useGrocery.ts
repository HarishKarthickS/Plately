"use client";

import { useAuthStore } from "@/features/family/authStore";
import { db } from "@/lib/firebase/config";
import type { GroceryItem, Meal, Timestamp } from "@/types";
import {
  collection,
  query,
  where,
  onSnapshot,
  addDoc,
  updateDoc,
  doc,
  deleteDoc,
  getDocs,
  getDoc,
  writeBatch,
} from "firebase/firestore";
import { useEffect, useState } from "react";
import { dateKey, MEAL_TYPES, readDayPlan } from "@/features/plan/planData";

export const MAX_GROCERY_NAME = 120;
const cleanName = (name: string) => name.trim().replace(/\s+/g, " ");
const normalizedName = (name: string) => cleanName(name).toLowerCase();

function creationTime(time: number | Timestamp) {
  return typeof time === "number" ? time : (time?.seconds ?? 0) * 1000;
}

export function useGrocery() {
  const { user, activeFamilyId } = useAuthStore();
  const key = JSON.stringify([user?.uid, activeFamilyId]);
  const [result, setResult] = useState<{
    key: string;
    items: GroceryItem[];
    error?: boolean;
  }>();
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!user || !activeFamilyId) return;
    const list = query(
      collection(db, "families", activeFamilyId, "groceryList"),
    );
    return onSnapshot(
      list,
      (snapshot) => {
        const items: GroceryItem[] = [];
        snapshot.forEach((doc) =>
          items.push({ ...doc.data(), id: doc.id } as GroceryItem),
        );
        items.sort(
          (a, b) =>
            Number(a.completed) - Number(b.completed) ||
            creationTime(b.addedAt) - creationTime(a.addedAt),
        );
        setResult({ key, items });
      },
      () => setResult({ key, items: [], error: true }),
    );
  }, [user, activeFamilyId, key, attempt]);

  const current = result?.key === key ? result : undefined;
  const items = current?.items ?? [];

  const listLocation = () => {
    if (!user || !activeFamilyId)
      throw new Error("Choose a kitchen before editing the list.");
    return {
      list: collection(db, "families", activeFamilyId, "groceryList"),
      uid: user.uid,
      familyId: activeFamilyId,
    };
  };

  const newItem = (name: string, uid: string, category: string) => ({
    name,
    completed: false,
    category,
    createdBy: uid,
    addedAt: Date.now(),
  });

  const addItem = async (name: string, category = "General") => {
    const { list, uid } = listLocation();
    const clean = cleanName(name);
    if (!clean || clean.length > MAX_GROCERY_NAME)
      throw new Error("Enter an item name up to 120 characters.");
    if (
      items.some(
        (item) =>
          !item.completed &&
          normalizedName(item.name) === normalizedName(clean),
      )
    )
      return false;
    await addDoc(list, newItem(clean, uid, category));
    return true;
  };

  const toggleItem = async (id: string, completed: boolean) => {
    await updateDoc(doc(listLocation().list, id), { completed });
  };

  const deleteItem = async (id: string) => {
    await deleteDoc(doc(listLocation().list, id));
  };

  const generateFromRange = async (start: Date, end: Date) => {
    const { list, uid, familyId } = listLocation();
    const plans = await getDocs(
      query(
        collection(db, "families", familyId, "dayPlans"),
        where("date", ">=", dateKey(start)),
        where("date", "<=", dateKey(end)),
      ),
    );

    const mealIds = new Set<string>();
    plans.forEach((doc) => {
      const plan = readDayPlan(doc.id, familyId, doc.data());
      MEAL_TYPES.forEach((type) =>
        plan.meals[type].forEach((entry) => {
          if (entry.mealId) mealIds.add(entry.mealId);
        }),
      );
    });

    const mealSnapshots = await Promise.all(
      Array.from(mealIds, (id) =>
        getDoc(doc(db, "families", familyId, "meals", id)),
      ),
    );
    const unique = new Map<string, string>();
    mealSnapshots.forEach((snapshot) => {
      if (!snapshot.exists()) return;
      const ingredients = (snapshot.data() as Meal).ingredients;
      if (!Array.isArray(ingredients)) return;
      ingredients.forEach((ingredient) => {
        if (typeof ingredient !== "string") return;
        const clean = cleanName(ingredient);
        const key = normalizedName(clean);
        if (clean && !unique.has(key)) unique.set(key, clean);
      });
    });

    const latestList = await getDocs(list);
    const existing = new Set<string>();
    latestList.forEach((doc) =>
      existing.add(normalizedName((doc.data() as GroceryItem).name)),
    );
    const missing = Array.from(unique).filter(([key]) => !existing.has(key));
    if (missing.length > 500)
      throw new Error("Try importing a shorter date range.");
    if (missing.length) {
      const batch = writeBatch(db);
      missing.forEach(([, ingredient]) =>
        batch.set(doc(list), newItem(ingredient, uid, "Plan")),
      );
      await batch.commit();
    }
    return { added: missing.length, total: unique.size };
  };

  return {
    items,
    loading: Boolean(user && activeFamilyId && !current),
    error: current?.error,
    retry: () => {
      setResult(undefined);
      setAttempt((value) => value + 1);
    },
    addItem,
    toggleItem,
    deleteItem,
    generateFromRange,
  };
}
