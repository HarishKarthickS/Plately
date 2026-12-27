"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { addDays, format, isValid, parseISO } from "date-fns";
import { useSearchParams } from "next/navigation";
import {
  ChevronLeft,
  ChevronRight,
  Plus,
  Trash2,
  Utensils,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { usePlan } from "@/features/plan/usePlan";
import { useMeals } from "@/features/plan/useMeals";
import { dateKey, dayHref, MEAL_TYPES } from "@/features/plan/planData";
import { useOnline } from "@/lib/hooks/useOnline";
import type { MealEntry, MealType } from "@/types";

const MAX_MEAL_NAME = 100;
const nameKey = (name: string) =>
  name.trim().replace(/\s+/g, " ").toLowerCase();

function Day({ date }: { date: Date }) {
  const plan = usePlan(dateKey(date));
  const {
    meals: recipes,
    addMeal,
    loading: recipesLoading,
    error: recipeError,
    retry: retryRecipes,
  } = useMeals();
  const [activeSlot, setActiveSlot] = useState<MealType | null>(null);
  const [name, setName] = useState("");
  const [savedMeal, setSavedMeal] = useState<{ id: string; name: string }>();
  const [busy, setBusy] = useState<string | null>(null);
  const [formError, setFormError] = useState("");
  const [issue, setIssue] = useState("");
  const [status, setStatus] = useState("");
  const online = useOnline();

  const recipe = recipes.find((meal) => nameKey(meal.name) === nameKey(name));
  const suggestions = name.trim()
    ? recipes
        .filter((meal) => nameKey(meal.name).includes(nameKey(name)))
        .slice(0, 5)
    : recipes.slice(0, 5);
  const allMeals = MEAL_TYPES.flatMap(
    (type) => plan.dayPlan?.meals[type] ?? [],
  );
  const completed = allMeals.filter((meal) => meal.completed).length;
  const canEdit = online && !plan.loading && !plan.error && busy === null;

  async function add(event: React.FormEvent) {
    event.preventDefault();
    const clean = name.trim().replace(/\s+/g, " ");
    if (!activeSlot || !clean || !canEdit || recipesLoading || recipeError)
      return;
    setBusy("add");
    setFormError("");
    try {
      let id =
        recipe?.id ??
        (nameKey(savedMeal?.name ?? "") === nameKey(clean)
          ? savedMeal?.id
          : undefined);
      if (!id) {
        id = await addMeal({ name: clean, tags: [] });
        if (!id) throw new Error("The active kitchen changed.");
        setSavedMeal({ id, name: clean });
      }
      await plan.addMealToDay(activeSlot, {
        mealId: id,
        name: recipe?.name ?? clean,
        notes: recipe?.notes,
        nutrition: recipe?.nutrition,
        mealType: activeSlot,
      });
      setActiveSlot(null);
      setName("");
      setSavedMeal(undefined);
      setStatus(`${clean} added to ${activeSlot}.`);
    } catch {
      setFormError("The meal couldn't be added to this day. Try again.");
    } finally {
      setBusy(null);
    }
  }

  async function update(type: MealType, meal: MealEntry, remove: boolean) {
    if (!canEdit) return;
    setBusy(meal.id);
    setIssue("");
    setStatus("");
    try {
      if (remove) {
        await plan.removeMealFromDay(type, meal);
        setStatus(`${meal.name} removed from ${type}.`);
      } else {
        await plan.toggleMealCompletion(type, meal);
      }
    } catch {
      setIssue("The meal couldn't be updated. Try again.");
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <header className="overflow-hidden rounded-[1.6rem] bg-forest px-5 py-7 text-paper sm:px-8">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="flex items-center gap-2 text-sm font-semibold text-paper/85">
              <Utensils aria-hidden="true" className="size-4" /> Daily menu
            </p>
            <h1 className="mt-2 font-display text-4xl font-semibold sm:text-5xl">
              {format(date, "EEEE, MMM d")}
            </h1>
            {!plan.loading && !plan.error && allMeals.length > 0 && (
              <p className="mt-3 text-sm text-paper/85">
                {completed} of {allMeals.length} meals checked off
              </p>
            )}
          </div>
          <nav
            aria-label="Change menu date"
            className="flex items-center gap-1 rounded-xl border border-paper/40 p-1"
          >
            <Button
              className="hover:bg-paper/15 hover:text-paper"
              variant="ghost"
              size="icon"
              asChild
            >
              <Link href={dayHref(addDays(date, -1))} aria-label="Previous day">
                <ChevronLeft className="size-5" />
              </Link>
            </Button>
            <Button
              className="hover:bg-paper/15 hover:text-paper"
              variant="ghost"
              asChild
            >
              <Link href="/today">Today</Link>
            </Button>
            <Button
              className="hover:bg-paper/15 hover:text-paper"
              variant="ghost"
              size="icon"
              asChild
            >
              <Link href={dayHref(addDays(date, 1))} aria-label="Next day">
                <ChevronRight className="size-5" />
              </Link>
            </Button>
          </nav>
        </div>
      </header>

      {!online && (
        <p
          role="status"
          className="rounded-xl border bg-card px-4 py-3 text-sm"
        >
          You&apos;re offline. Your saved menu may still be visible. Reconnect
          to make changes.
        </p>
      )}
      <p
        role="status"
        className={status ? "rounded-xl border bg-card p-3 text-sm" : "sr-only"}
      >
        {status}
      </p>
      {issue && (
        <p
          role="alert"
          className="rounded-xl border border-destructive/40 bg-card p-3 text-sm"
        >
          {issue}
        </p>
      )}
      {plan.loading ? (
        <p role="status">Loading the menu…</p>
      ) : plan.error ? (
        <div className="rounded-xl border bg-card p-5">
          <p role="alert">This menu couldn&apos;t load.</p>
          <Button variant="outline" className="mt-3" onClick={plan.retry}>
            Retry
          </Button>
        </div>
      ) : (
        <>
          {allMeals.length === 0 && (
            <p className="rounded-xl border border-dashed bg-card p-4 text-sm text-muted-foreground">
              Start with any meal below. Choose a saved recipe or enter a new
              meal to reuse later.
            </p>
          )}
          <div className="grid items-start gap-4 sm:grid-cols-2">
            {MEAL_TYPES.map((type) => {
              const meals = plan.dayPlan?.meals[type] ?? [];
              return (
                <section
                  key={type}
                  className="rounded-2xl border bg-card p-4 sm:p-5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="font-display text-2xl font-semibold capitalize">
                      {type}
                    </h2>
                    <Dialog
                      open={activeSlot === type}
                      onOpenChange={(open) => {
                        if (busy === "add") return;
                        setActiveSlot(open ? type : null);
                        setFormError("");
                        setName("");
                      }}
                    >
                      <DialogTrigger asChild>
                        <Button
                          variant="outline"
                          size="sm"
                          aria-label={`Add to ${type}`}
                          disabled={!canEdit}
                        >
                          <Plus className="mr-1 size-4" /> Add
                        </Button>
                      </DialogTrigger>
                      <DialogContent>
                        <DialogHeader>
                          <DialogTitle>Add to {type}</DialogTitle>
                          <DialogDescription>
                            Choose a saved recipe or create a new one by
                            entering its name.
                          </DialogDescription>
                        </DialogHeader>
                        <form className="space-y-3" onSubmit={add}>
                          <label
                            htmlFor="meal-name"
                            className="text-sm font-semibold"
                          >
                            Meal name
                          </label>
                          <Input
                            id="meal-name"
                            placeholder="e.g. Lemon chickpea salad"
                            value={name}
                            maxLength={MAX_MEAL_NAME}
                            onChange={(event) => setName(event.target.value)}
                            disabled={busy === "add"}
                            required
                          />
                          {recipesLoading && (
                            <p role="status" className="text-sm">
                              Loading saved recipes…
                            </p>
                          )}
                          {recipeError && (
                            <div>
                              <p role="alert">
                                Saved recipes couldn&apos;t load.
                              </p>
                              <Button
                                variant="outline"
                                type="button"
                                className="mt-2"
                                onClick={retryRecipes}
                              >
                                Retry
                              </Button>
                            </div>
                          )}
                          {suggestions.length > 0 && (
                            <ul
                              aria-label="Saved recipe suggestions"
                              className="max-h-40 divide-y overflow-auto rounded-xl border"
                            >
                              {suggestions.map((meal) => (
                                <li key={meal.id}>
                                  <button
                                    type="button"
                                    disabled={busy === "add"}
                                    onClick={() => setName(meal.name)}
                                    className="min-h-10 w-full px-3 py-2 text-left text-sm hover:bg-muted focus-visible:outline focus-visible:-outline-offset-2"
                                  >
                                    {meal.name}
                                  </button>
                                </li>
                              ))}
                            </ul>
                          )}
                          {formError && (
                            <p
                              role="alert"
                              className="text-sm text-destructive"
                            >
                              {formError}
                            </p>
                          )}
                          <Button
                            type="submit"
                            className="w-full"
                            disabled={
                              !canEdit ||
                              recipesLoading ||
                              recipeError ||
                              !name.trim()
                            }
                          >
                            {busy === "add"
                              ? "Adding…"
                              : recipe
                                ? "Add saved recipe"
                                : "Save recipe and add"}
                          </Button>
                        </form>
                      </DialogContent>
                    </Dialog>
                  </div>
                  {meals.length === 0 ? (
                    <p className="mt-3 border-t pt-3 text-sm text-muted-foreground">
                      No meals planned.
                    </p>
                  ) : (
                    <ul className="mt-3 divide-y border-t">
                      {meals.map((meal) => (
                        <li
                          className="flex min-h-12 items-center gap-1"
                          key={meal.id}
                        >
                          <label className="flex min-h-12 min-w-0 flex-1 cursor-pointer items-center gap-2">
                            <input
                              type="checkbox"
                              className="size-5 shrink-0 accent-primary"
                              checked={meal.completed}
                              disabled={!canEdit}
                              onChange={() => {
                                void update(type, meal, false);
                              }}
                            />
                            <span className="min-w-0 text-sm [overflow-wrap:anywhere]">
                              <span
                                className={
                                  meal.completed
                                    ? "text-muted-foreground line-through"
                                    : "font-semibold"
                                }
                              >
                                {meal.name}
                              </span>
                              {meal.notes && (
                                <span className="block text-xs text-muted-foreground">
                                  {meal.notes}
                                </span>
                              )}
                            </span>
                          </label>
                          <Button
                            variant="ghost"
                            size="icon"
                            aria-label={`Remove ${meal.name} from ${type}`}
                            disabled={!canEdit}
                            onClick={() => {
                              void update(type, meal, true);
                            }}
                          >
                            <Trash2 className="size-4" />
                          </Button>
                        </li>
                      ))}
                    </ul>
                  )}
                </section>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}

function TodayContent() {
  const value = useSearchParams().get("date");
  const parsed = value ? parseISO(value) : null;
  const date =
    parsed && isValid(parsed) && dateKey(parsed) === value
      ? parsed
      : new Date();
  return <Day key={dateKey(date)} date={date} />;
}

export default function TodayPage() {
  return (
    <Suspense fallback={<p role="status">Loading the menu…</p>}>
      <TodayContent />
    </Suspense>
  );
}
