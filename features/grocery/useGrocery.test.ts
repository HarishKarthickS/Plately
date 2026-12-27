import { describe, it, expect, vi, beforeEach } from "vitest";
import { renderHook, waitFor } from "@testing-library/react";
import { useGrocery } from "./useGrocery";
import { useAuthStore } from "@/features/family/authStore";
import type { Mock } from "vitest";
import {
  collection,
  query,
  onSnapshot,
  addDoc,
  updateDoc,
  deleteDoc,
  doc,
  getDocs,
  getDoc,
  writeBatch,
} from "firebase/firestore";

vi.mock("firebase/firestore", () => ({
  collection: vi.fn(),
  query: vi.fn(),
  where: vi.fn(),
  onSnapshot: vi.fn(),
  addDoc: vi.fn(),
  updateDoc: vi.fn(),
  deleteDoc: vi.fn(),
  doc: vi.fn(),
  getDocs: vi.fn(),
  getDoc: vi.fn(),
  writeBatch: vi.fn(),
  getFirestore: vi.fn(),
}));

vi.mock("@/lib/firebase/config", () => ({
  db: {},
}));

vi.mock("@/features/family/authStore", () => ({
  useAuthStore: vi.fn(),
}));

describe("useGrocery", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    (useAuthStore as unknown as Mock).mockReturnValue({
      user: { uid: "user1" },
      activeFamilyId: "family1",
    });
    (collection as Mock).mockReturnValue("mock-collection");
    (query as Mock).mockReturnValue("mock-query");
    (doc as Mock).mockReturnValue("mock-doc-ref");
  });

  it("should fetch grocery items and update state", async () => {
    const mockItems = [
      { id: "1", name: "Milk", completed: false, addedAt: 1000 },
      { id: "2", name: "Bread", completed: false, addedAt: 2000 },
    ];

    (onSnapshot as Mock).mockImplementation((query, callback) => {
      const mockSnapshot = {
        forEach: (fn: (doc: { id: string; data: () => unknown }) => void) => {
          mockItems.forEach((item) => {
            fn({ id: item.id, data: () => item });
          });
        },
      };
      callback(mockSnapshot);
      return vi.fn();
    });

    const { result } = renderHook(() => useGrocery());

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    expect(result.current.items).toHaveLength(2);
  });

  it("should handle no user scenario", async () => {
    (useAuthStore as unknown as Mock).mockReturnValue({
      user: null,
      activeFamilyId: null,
    });

    const { result } = renderHook(() => useGrocery());

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    expect(result.current.items).toHaveLength(0);
  });

  it("should add an item", async () => {
    (onSnapshot as Mock).mockImplementation((query, callback) => {
      callback({ forEach: () => {} });
      return vi.fn();
    });
    (addDoc as Mock).mockResolvedValue({ id: "new-id" });

    const { result } = renderHook(() => useGrocery());

    await result.current.addItem("Eggs", "Dairy");

    expect(addDoc).toHaveBeenCalledWith(
      "mock-collection",
      expect.objectContaining({
        name: "Eggs",
        category: "Dairy",
        completed: false,
      }),
    );
  });

  it("should toggle an item", async () => {
    (onSnapshot as Mock).mockImplementation((query, callback) => {
      callback({ forEach: () => {} });
      return vi.fn();
    });

    const { result } = renderHook(() => useGrocery());

    await result.current.toggleItem("item1", true);

    expect(updateDoc).toHaveBeenCalledWith("mock-doc-ref", { completed: true });
  });

  it("should delete an item", async () => {
    (onSnapshot as Mock).mockImplementation((query, callback) => {
      callback({ forEach: () => {} });
      return vi.fn();
    });

    const { result } = renderHook(() => useGrocery());

    await result.current.deleteItem("item1");

    expect(deleteDoc).toHaveBeenCalledWith("mock-doc-ref");
  });

  it("should not add duplicate items", async () => {
    const mockItems = [
      { id: "1", name: "Milk", completed: false, addedAt: 1000 },
    ];

    (onSnapshot as Mock).mockImplementation((query, callback) => {
      const mockSnapshot = {
        forEach: (fn: (doc: { id: string; data: () => unknown }) => void) => {
          mockItems.forEach((item) => {
            fn({ id: item.id, data: () => item });
          });
        },
      };
      callback(mockSnapshot);
      return vi.fn();
    });

    const { result } = renderHook(() => useGrocery());

    await waitFor(() => {
      expect(result.current.items).toHaveLength(1);
    });

    await result.current.addItem("milk");

    expect(addDoc).not.toHaveBeenCalled();
  });

  it("should sort items with pending first", async () => {
    const mockItems = [
      { id: "1", name: "Milk", completed: true, addedAt: 1000 },
      { id: "2", name: "Bread", completed: false, addedAt: 2000 },
    ];

    (onSnapshot as Mock).mockImplementation((query, callback) => {
      const mockSnapshot = {
        forEach: (fn: (doc: { id: string; data: () => unknown }) => void) => {
          mockItems.forEach((item) => {
            fn({ id: item.id, data: () => item });
          });
        },
      };
      callback(mockSnapshot);
      return vi.fn();
    });

    const { result } = renderHook(() => useGrocery());

    await waitFor(() => {
      expect(result.current.items).toHaveLength(2);
    });

    expect(result.current.items[0].name).toBe("Bread");
    expect(result.current.items[1].name).toBe("Milk");
  });

  it("imports normalized ingredients and skips names already on the latest list", async () => {
    (onSnapshot as Mock).mockImplementation((query, callback) => {
      callback({ forEach: () => {} });
      return vi.fn();
    });
    (getDocs as Mock)
      .mockResolvedValueOnce({
        forEach: (emit: (doc: { id: string; data: () => unknown }) => void) => {
          emit({
            id: "2026-12-20",
            data: () => ({
              "meals.breakfast": [{ mealId: "meal1" }, { mealId: "meal1" }],
            }),
          });
        },
      })
      .mockResolvedValueOnce({
        forEach: (emit: (doc: { data: () => unknown }) => void) => {
          emit({ data: () => ({ name: "  Eggs ", completed: true }) });
        },
      });
    (getDoc as Mock).mockResolvedValue({
      exists: () => true,
      data: () => ({
        ingredients: ["Eggs", "  Red  Onion  ", "red onion", "", "  "],
      }),
    });
    const set = vi.fn();
    const commit = vi.fn();
    (writeBatch as Mock).mockReturnValue({ set, commit });

    const { result } = renderHook(() => useGrocery());
    await expect(
      result.current.generateFromRange(
        new Date(2026, 11, 20),
        new Date(2026, 11, 26),
      ),
    ).resolves.toEqual({ added: 1, total: 2 });
    expect(getDoc).toHaveBeenCalledTimes(1);
    expect(set).toHaveBeenCalledExactlyOnceWith(
      "mock-doc-ref",
      expect.objectContaining({ name: "Red Onion", category: "Plan" }),
    );
    expect(commit).toHaveBeenCalledTimes(1);
  });

  it("surfaces subscription errors without presenting a loading state", () => {
    (onSnapshot as Mock).mockImplementation((_query, _success, failure) => {
      failure(new Error("permission denied"));
      return vi.fn();
    });
    const { result } = renderHook(() => useGrocery());
    expect(result.current.loading).toBe(false);
    expect(result.current.error).toBe(true);
  });
});
