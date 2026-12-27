"use client";

import { useEffect, useState } from "react";
import { collection, onSnapshot, query, where } from "firebase/firestore";
import { useAuthStore } from "@/features/family/authStore";
import { db } from "@/lib/firebase/config";
import type { DayPlan } from "@/types";
import { readDayPlan } from "./planData";

type RangeResult = {
  key: string;
  plans: Record<string, DayPlan>;
  error?: boolean;
  fromCache?: boolean;
};

const empty = {};

export function usePlanRange(start: string, end: string) {
  const { user, activeFamilyId } = useAuthStore();
  const key = JSON.stringify([user?.uid, activeFamilyId, start, end]);
  const [result, setResult] = useState<RangeResult>();
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!user || !activeFamilyId) return;
    const plansQuery = query(
      collection(db, "families", activeFamilyId, "dayPlans"),
      where("date", ">=", start),
      where("date", "<=", end),
    );
    return onSnapshot(
      plansQuery,
      { includeMetadataChanges: true },
      (snapshot) => {
        const plans = Object.fromEntries(
          snapshot.docs.map((doc) => [
            doc.id,
            readDayPlan(doc.id, activeFamilyId, doc.data()),
          ]),
        );
        setResult({ key, plans, fromCache: snapshot.metadata.fromCache });
      },
      () => setResult({ key, plans: empty, error: true }),
    );
  }, [user, activeFamilyId, start, end, key, attempt]);

  const current = result?.key === key ? result : undefined;
  return {
    plans: current?.plans ?? (empty as Record<string, DayPlan>),
    loading: Boolean(user && activeFamilyId && !current),
    error: current?.error,
    fromCache: current?.fromCache,
    retry: () => {
      setResult(undefined);
      setAttempt((value) => value + 1);
    },
  };
}
