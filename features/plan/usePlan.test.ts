import { describe, it, expect, vi, beforeEach } from "vitest";
import { renderHook, waitFor } from "@testing-library/react";
import { usePlan } from "./usePlan";
import { useAuthStore } from "@/features/family/authStore";
import type { Mock } from "vitest";
import { doc, onSnapshot, runTransaction } from "firebase/firestore";

vi.mock("firebase/firestore", () => ({
  doc: vi.fn(),
  onSnapshot: vi.fn(),
  runTransaction: vi.fn(),
  getFirestore: vi.fn(),
}));

vi.mock("@/lib/firebase/config", () => ({
  db: {},
}));

vi.mock("@/features/family/authStore", () => ({
  useAuthStore: vi.fn(),
}));

describe("usePlan", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    (useAuthStore as unknown as Mock).mockReturnValue({
      user: { uid: "user1" },
      activeFamilyId: "family1",
    });
    (doc as Mock).mockReturnValue("mock-doc-ref");
  });

  it("should load empty plan if doc does not exist", async () => {
    (onSnapshot as Mock).mockImplementation((ref, callback) => {
      callback({
        exists: () => false,
      });
      return vi.fn();
    });

    const { result } = renderHook(() => usePlan("2024-01-01"));

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    expect(result.current.dayPlan?.mealCount).toBe(0);
    expect(result.current.dayPlan?.meals.breakfast).toHaveLength(0);
  });

  it("should handle snapshot error", async () => {
    (onSnapshot as Mock).mockImplementation((ref, successCb, errorCb) => {
      errorCb(new Error("Snapshot error"));
      return vi.fn();
    });

    const { result } = renderHook(() => usePlan("2024-01-01"));

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });
    // plan stays null or whatever initial state, loading becomes false
    expect(result.current.dayPlan).toBeNull();
    expect(result.current.error).toBe(true);
  });

  it("removes a legacy slot entry by ID without removing a concurrent addition", async () => {
    (onSnapshot as Mock).mockImplementation((ref, callback) => {
      callback({ exists: () => false });
      return vi.fn();
    });
    const target = {
      id: "target",
      name: "Toast",
      mealType: "breakfast",
      completed: false,
    } as const;
    const concurrent = { ...target, id: "other", name: "Tea" };
    const update = vi.fn();
    (runTransaction as Mock).mockImplementation((_db, transact) =>
      transact({
        get: async () => ({
          exists: () => true,
          data: () => ({ "meals.breakfast": [target, concurrent] }),
        }),
        update,
      }),
    );

    const { result } = renderHook(() => usePlan("2024-01-01"));
    await result.current.removeMealFromDay("breakfast", target);

    expect(update).toHaveBeenCalledWith(
      "mock-doc-ref",
      expect.objectContaining({
        "meals.breakfast": [concurrent],
      }),
    );
  });

  it("checks off the requested meal while retaining the newest slot contents", async () => {
    const target = {
      id: "target",
      name: "Toast",
      mealType: "breakfast",
      completed: false,
    } as const;
    const concurrent = { ...target, id: "other", name: "Tea" };
    (onSnapshot as Mock).mockImplementation((ref, callback) => {
      callback({
        exists: () => true,
        data: () => ({ meals: { breakfast: [target] } }),
      });
      return vi.fn();
    });
    const update = vi.fn();
    (runTransaction as Mock).mockImplementation((_db, transact) =>
      transact({
        get: async () => ({
          exists: () => true,
          data: () => ({ meals: { breakfast: [target, concurrent] } }),
        }),
        update,
      }),
    );
    const { result } = renderHook(() => usePlan("2024-01-01"));
    await result.current.toggleMealCompletion("breakfast", target);

    expect(update).toHaveBeenCalledWith(
      "mock-doc-ref",
      expect.objectContaining({
        "meals.breakfast": [
          { ...target, completed: true, completedAt: expect.any(Number) },
          concurrent,
        ],
      }),
    );
  });

  it("should add meal early return if no user", async () => {
    (useAuthStore as unknown as Mock).mockReturnValue({ user: null });
    const { result } = renderHook(() => usePlan("2024-01-01"));
    await result.current.addMealToDay("breakfast", {} as any); // eslint-disable-line @typescript-eslint/no-explicit-any
    expect(runTransaction).not.toHaveBeenCalled();
  });
});
