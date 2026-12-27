"use client";

import { useState } from "react";
import {
  Plus,
  Search,
  Edit2,
  Trash2,
  CalendarPlus,
  Loader2,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { MealEditor } from "@/components/meals/MealEditor";
import { useMeals } from "@/features/plan/useMeals";
import { usePlannerActions } from "@/features/plan/usePlannerActions";
import { Meal, MealType } from "@/types";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogDescription,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { format } from "date-fns";
import { useOnline } from "@/lib/hooks/useOnline";
import { useRequireAuth, AuthLoadingScreen } from "@/lib/hooks/useRequireAuth";

export default function MealsPage() {
  const { user: authUser, loading: authLoading } = useRequireAuth();
  const { meals, loading, error, retry, addMeal, updateMeal, deleteMeal } =
    useMeals();
  const { addMealToDate } = usePlannerActions();

  const [searchTerm, setSearchTerm] = useState("");
  const [isEditorOpen, setEditorOpen] = useState(false);
  const [editingMeal, setEditingMeal] = useState<Meal | null>(null);

  const [planningMeal, setPlanningMeal] = useState<Meal | null>(null);
  const [isPlanDialogOpen, setPlanDialogOpen] = useState(false);
  const [planDate, setPlanDate] = useState(format(new Date(), "yyyy-MM-dd"));
  const [planType, setPlanType] = useState<MealType>("dinner");

  const [savingPlan, setSavingPlan] = useState(false);
  const [planError, setPlanError] = useState("");
  const [status, setStatus] = useState("");
  const [issue, setIssue] = useState("");
  const online = useOnline();

  if (authLoading || !authUser) {
    return <AuthLoadingScreen />;
  }

  const filteredMeals = meals.filter((meal) =>
    meal.name.toLowerCase().includes(searchTerm.toLowerCase()),
  );

  const handleEdit = (meal: Meal) => {
    setEditingMeal(meal);
    setEditorOpen(true);
  };

  const handleCreate = () => {
    setEditingMeal(null);
    setEditorOpen(true);
  };

  const handleSave = async (data: Partial<Meal>) => {
    if (editingMeal) {
      await updateMeal(editingMeal.id, data);
    } else {
      await addMeal({
        name: data.name!,
        notes: data.notes,
        tags: data.tags || [],
        prepTime: data.prepTime,
        imageURL: data.imageURL,
        ingredients: data.ingredients,
        nutrition: data.nutrition,
      });
    }
  };

  const handleDelete = async (id: string) => {
    if (confirm("Are you sure you want to delete this meal?")) {
      setIssue("");
      try {
        await deleteMeal(id);
        setStatus("Recipe removed.");
      } catch {
        setIssue("The recipe couldn’t be removed. Try again.");
      }
    }
  };

  const openPlanDialog = (meal: Meal) => {
    setPlanningMeal(meal);
    setPlanError("");
    setPlanDialogOpen(true);
  };

  const handleAddToPlan = async () => {
    if (!planningMeal || !planDate || savingPlan || !online) return;
    setSavingPlan(true);
    setPlanError("");
    setStatus("");
    try {
      await addMealToDate(planDate, planType, {
        mealId: planningMeal.id,
        name: planningMeal.name,
        notes: planningMeal.notes,
        nutrition: planningMeal.nutrition,
        mealType: planType,
      });
      setPlanDialogOpen(false);
      setStatus(planningMeal.name + " added to your menu.");
    } catch {
      setPlanError("The recipe couldn't be added to your menu. Try again.");
    } finally {
      setSavingPlan(false);
    }
  };

  return (
    <div className="mx-auto max-w-5xl pb-24">
      <header className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-4xl font-semibold tracking-tight">
            Recipe box
          </h1>
          <p className="text-stone-500 dark:text-stone-400">
            Recipes shared with your kitchen.
          </p>
        </div>
        <Button
          onClick={handleCreate}
          disabled={!online}
          className="bg-soft-sage hover:bg-soft-sage/90 text-white shadow-sm"
        >
          <Plus className="mr-2 h-4 w-4" />
          New Meal
        </Button>
      </header>

      <div className="mb-6 relative">
        <Search className="absolute left-3 top-3 h-4 w-4 text-stone-400" />
        <Input
          placeholder="Search recipes…"
          aria-label="Search recipes"
          className="pl-9 bg-white dark:bg-card border-stone-200 dark:border-stone-800"
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
        />
      </div>

      {!online && (
        <p role="status" className="mb-4 rounded-xl border bg-card p-3 text-sm">
          You&apos;re offline. Reconnect to change recipes.
        </p>
      )}
      <p
        role="status"
        className={
          status ? "mb-4 rounded-xl border bg-card p-3 text-sm" : "sr-only"
        }
      >
        {status}
      </p>
      {issue && (
        <p role="alert" className="mb-4 rounded-xl border bg-card p-3 text-sm">
          {issue}
        </p>
      )}
      {error ? (
        <div className="rounded-xl border bg-card p-4">
          <p role="alert">Your recipes couldn&apos;t load.</p>
          <Button variant="outline" className="mt-2" onClick={retry}>
            Retry
          </Button>
        </div>
      ) : loading ? (
        <div className="flex justify-center py-12">
          <Loader2 className="w-8 h-8 animate-spin text-soft-sage" />
        </div>
      ) : filteredMeals.length === 0 ? (
        <div className="text-center py-20 border border-dashed border-stone-200 dark:border-stone-800 rounded-2xl bg-stone-50/50 dark:bg-stone-900/20">
          <p className="text-stone-500 mb-4">
            {searchTerm.trim()
              ? "No recipes match your search."
              : "Save a favorite meal with its ingredients so you can plan it again and import your shopping list."}
          </p>
          <Button variant="outline" onClick={handleCreate} disabled={!online}>
            Create one
          </Button>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 md:grid-cols-3">
          {filteredMeals.map((meal) => (
            <Card
              key={meal.id}
              className="group relative hover:shadow-lg transition-all border-stone-100 dark:border-stone-800 bg-white dark:bg-card overflow-hidden"
            >
              <CardContent className="p-4">
                <div className="flex items-start justify-between mb-2">
                  <h3 className="font-bold text-lg text-text-dark dark:text-foreground line-clamp-1 pr-28">
                    {meal.name}
                  </h3>
                </div>

                {meal.prepTime && (
                  <p className="text-xs text-stone-500 flex items-center gap-1 mb-2">
                    <span className="w-4 h-4 rounded-full bg-blue-50 dark:bg-blue-900/20 text-blue-600 flex items-center justify-center text-[10px]">
                      ⏱
                    </span>{" "}
                    {meal.prepTime} min
                  </p>
                )}
                {meal.notes && (
                  <p className="text-sm text-stone-600 dark:text-stone-400 line-clamp-2 mb-3 h-10 leading-relaxed">
                    {meal.notes}
                  </p>
                )}
                <div className="flex flex-wrap gap-1.5 mt-auto">
                  {meal.nutrition?.calories ? (
                    <span className="inline-flex items-center rounded-md bg-orange-50 px-2 py-1 text-[10px] font-medium text-orange-700 border border-orange-100 dark:bg-orange-900/20 dark:text-orange-300 dark:border-orange-900/30">
                      🔥 {meal.nutrition.calories}
                    </span>
                  ) : null}
                  {meal.tags?.slice(0, 3).map((tag) => (
                    <span
                      key={tag}
                      className="inline-flex items-center rounded-md bg-stone-100 px-2 py-1 text-[10px] font-medium text-stone-600 border border-stone-200 dark:bg-stone-800 dark:text-stone-400 dark:border-stone-700"
                    >
                      {tag}
                    </span>
                  ))}
                </div>

                <div className="absolute top-2 right-2 flex gap-1 bg-white/90 dark:bg-black/50 backdrop-blur-sm rounded-lg p-1 opacity-100 transition-all shadow-sm border border-stone-100 dark:border-stone-800">
                  <Button
                    size="icon"
                    variant="ghost"
                    disabled={!online}
                    className="h-9 w-9 text-soft-sage hover:bg-soft-sage/10 hover:text-soft-sage"
                    onClick={(e) => {
                      e.stopPropagation();
                      openPlanDialog(meal);
                    }}
                    aria-label={"Plan " + meal.name}
                  >
                    <CalendarPlus className="h-4 w-4" />
                  </Button>
                  <Button
                    size="icon"
                    variant="ghost"
                    disabled={!online}
                    className="h-9 w-9 text-stone-400 hover:text-stone-600 hover:bg-stone-100 dark:hover:bg-stone-800"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleEdit(meal);
                    }}
                    aria-label={"Edit " + meal.name}
                  >
                    <Edit2 className="h-3.5 w-3.5" />
                  </Button>
                  <Button
                    size="icon"
                    variant="ghost"
                    disabled={!online}
                    className="h-9 w-9 text-stone-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleDelete(meal.id);
                    }}
                    aria-label={"Delete " + meal.name}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <MealEditor
        open={isEditorOpen}
        onOpenChange={setEditorOpen}
        initialData={editingMeal}
        onSave={handleSave}
      />

      <Dialog
        open={isPlanDialogOpen}
        onOpenChange={(open) => {
          if (!savingPlan) setPlanDialogOpen(open);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add to menu</DialogTitle>
            <DialogDescription>
              Choose a date and meal slot for {planningMeal?.name}.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid grid-cols-4 items-center gap-4">
              <label
                htmlFor="recipe-date"
                className="text-right text-sm font-medium"
              >
                Date
              </label>
              <Input
                type="date"
                id="recipe-date"
                disabled={savingPlan}
                className="col-span-3"
                value={planDate}
                onChange={(e) => setPlanDate(e.target.value)}
              />
            </div>
            <div className="grid grid-cols-4 items-center gap-4">
              <label
                htmlFor="recipe-slot"
                className="text-right text-sm font-medium"
              >
                Meal
              </label>
              <select
                id="recipe-slot"
                disabled={savingPlan}
                className="col-span-3 flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                value={planType}
                onChange={(e) => setPlanType(e.target.value as MealType)}
              >
                <option value="breakfast">Breakfast</option>
                <option value="lunch">Lunch</option>
                <option value="snack">Snack</option>
                <option value="dinner">Dinner</option>
              </select>
            </div>
          </div>
          {planError && (
            <p role="alert" className="text-sm text-destructive">
              {planError}
            </p>
          )}
          <DialogFooter>
            <Button
              onClick={handleAddToPlan}
              disabled={savingPlan || !planDate || !online}
            >
              {savingPlan ? "Adding…" : "Add to menu"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
