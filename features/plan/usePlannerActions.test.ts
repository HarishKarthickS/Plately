import { describe, it, expect, vi, beforeEach } from "vitest";
import { renderHook } from "@testing-library/react";
import { usePlannerActions } from "./usePlannerActions";
import { useAuthStore } from "@/features/family/authStore";
import { doc, runTransaction } from "firebase/firestore";
import type { Mock } from "vitest";

// Mock Firebase
vi.mock("firebase/firestore", () => ({
  doc: vi.fn(),
  runTransaction: vi.fn(),
  getFirestore: vi.fn(),
}));

vi.mock("@/lib/firebase/config", () => ({
  db: {},
}));

// Mock Auth Store
vi.mock("@/features/family/authStore", () => ({
  useAuthStore: vi.fn(),
}));

describe("usePlannerActions", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    (doc as Mock).mockReturnValue("mock-doc-ref");
  });

  it("should not add meal if user is not authenticated", async () => {
    (useAuthStore as unknown as Mock).mockReturnValue({
      user: null,
      activeFamilyId: null,
    });

    const { result } = renderHook(() => usePlannerActions());

    await result.current.addMealToDate("2024-01-01", "breakfast", {
      name: "Eggs",
      mealType: "breakfast",
    });

    expect(runTransaction).not.toHaveBeenCalled();
  });

  it("adds a meal without overwriting a legacy slot or writing undefined fields", async () => {
    const existing = { id: "old", name: "Toast" };
    const set = vi.fn();
    (runTransaction as Mock).mockImplementation((_db, transact) =>
      transact({
        get: async () => ({
          exists: () => true,
          data: () => ({ "meals.breakfast": [existing] }),
        }),
        set,
      }),
    );
    (useAuthStore as unknown as Mock).mockReturnValue({
      user: { uid: "user1" },
      activeFamilyId: "family1",
    });

    const { result } = renderHook(() => usePlannerActions());

    await result.current.addMealToDate("2024-01-01", "breakfast", {
      name: "Eggs",
      notes: "Boiled",
      nutrition: undefined,
      mealType: "breakfast",
    });

    expect(doc).toHaveBeenCalledWith(
      expect.anything(),
      "families",
      "family1",
      "dayPlans",
      "2024-01-01",
    );
    expect(set).toHaveBeenCalledWith(
      "mock-doc-ref",
      expect.objectContaining({
        id: "2024-01-01",
        date: "2024-01-01",
        familyId: "family1",
        meals: {
          breakfast: [
            existing,
            expect.objectContaining({
              name: "Eggs",
              notes: "Boiled",
              mealType: "breakfast",
              completed: false,
            }),
          ],
        },
      }),
      { merge: true },
    );

    expect(set.mock.calls[0][1].meals.breakfast[1]).not.toHaveProperty(
      "nutrition",
    );
  });
});
