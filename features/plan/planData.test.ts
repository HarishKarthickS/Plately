import { describe, expect, it } from "vitest";
import { dateKey, dayHref, planRange, readDayPlan } from "./planData";

describe("plan date ranges", () => {
  it("uses the same Sunday-to-Saturday week across a year boundary", () => {
    const { start, end } = planRange(new Date(2027, 0, 1), "week");
    expect([dateKey(start), dateKey(end)]).toEqual([
      "2026-12-27",
      "2027-01-02",
    ]);
    expect(dayHref(end, start)).toBe("/today?date=2027-01-02");
  });

  it("counts a legacy flat slot while preferring a canonical nested slot", () => {
    const lunch = { id: "a", name: "Soup" };
    const plan = readDayPlan("2026-12-25", "family", {
      mealCount: 25,
      meals: { dinner: [] },
      "meals.lunch": [lunch],
      "meals.dinner": [{ id: "ignored", name: "Cake" }],
    });
    expect(plan.mealCount).toBe(1);
    expect(plan.meals.lunch).toEqual([lunch]);
    expect(plan.meals.dinner).toEqual([]);
  });
});
