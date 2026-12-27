import { act, renderHook } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { usePlanRange } from "./usePlanRange";

const firebase = vi.hoisted(() => ({
  subscribe: vi.fn(),
  unsubscribe: vi.fn(),
}));

vi.mock("firebase/firestore", () => ({
  collection: vi.fn(),
  query: vi.fn(),
  where: vi.fn(),
  onSnapshot: firebase.subscribe,
}));

vi.mock("@/lib/firebase/config", () => ({ db: {} }));
vi.mock("@/features/family/authStore", () => {
  const kitchen = { user: { uid: "cook" }, activeFamilyId: "family" };
  return { useAuthStore: () => kitchen };
});

describe("usePlanRange", () => {
  it("updates from snapshots and switches ranges without showing old plans", () => {
    firebase.subscribe.mockReturnValue(firebase.unsubscribe);
    const { result, rerender } = renderHook(
      ({ start }) => usePlanRange(start, "2026-12-26"),
      { initialProps: { start: "2026-12-20" } },
    );
    expect(result.current.loading).toBe(true);

    act(() =>
      firebase.subscribe.mock.lastCall?.[2]({
        metadata: { fromCache: true },
        docs: [
          {
            id: "2026-12-20",
            data: () => ({ meals: { lunch: [{ id: "soup", name: "Soup" }] } }),
          },
        ],
      }),
    );
    expect(result.current.plans["2026-12-20"]?.mealCount).toBe(1);
    expect(result.current.fromCache).toBe(true);

    rerender({ start: "2026-12-21" });
    expect(firebase.unsubscribe).toHaveBeenCalled();
    expect(result.current.loading).toBe(true);
    expect(result.current.plans).toEqual({});

    act(() =>
      firebase.subscribe.mock.lastCall?.[3](new Error("No connection")),
    );
    expect(result.current.error).toBe(true);
    act(() => result.current.retry());
    expect(result.current.loading).toBe(true);
  });
});
