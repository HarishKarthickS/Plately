"use client";

import { useState } from "react";
import { Loader2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Meal } from "@/types";
import { searchFood } from "@/features/nutrition/searchFood";
import { useOnline } from "@/lib/hooks/useOnline";

interface MealEditorProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialData?: Meal | null;
  onSave: (data: Partial<Meal>) => Promise<void>;
}

export function MealEditor(props: MealEditorProps) {
  return props.open ? (
    <MealEditorForm key={props.initialData?.id ?? "new"} {...props} />
  ) : null;
}

function MealEditorForm({
  open,
  onOpenChange,
  initialData,
  onSave,
}: MealEditorProps) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [lookingUp, setLookingUp] = useState(false);
  const [lookupMessage, setLookupMessage] = useState("");
  const online = useOnline();
  const [formData, setFormData] = useState<Partial<Meal>>(
    () =>
      initialData ?? {
        name: "",
        notes: "",
        ingredients: [],
        tags: [],
        prepTime: undefined,
      },
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const name = formData.name?.trim();
    if (!name || loading || lookingUp || !online) return;
    setError("");

    setLoading(true);
    try {
      const ingredients =
        formData.ingredients?.map((line) => line.trim()).filter(Boolean) ?? [];
      await onSave({ ...formData, name, ingredients });
      onOpenChange(false);
    } catch {
      setError("This recipe couldn’t be saved. Try again.");
    } finally {
      setLoading(false);
    }
  };

  async function lookup() {
    const name = formData.name?.trim();
    if (!name || lookingUp || loading || !online) return;
    setLookingUp(true);
    setLookupMessage("");
    try {
      const result = await searchFood(name);
      if (!result) {
        setLookupMessage(
          "No nutrition estimate found. Enter the recipe details to continue.",
        );
        return;
      }
      setFormData((current) => ({
        ...current,
        nutrition: result.nutrition,
        prepTime: current.prepTime ?? result.prepTime,
        ingredients: current.ingredients?.some((line) => line.trim())
          ? current.ingredients
          : result.ingredients,
        tags: current.tags?.length ? current.tags : result.tags,
      }));
      setLookupMessage("Estimate added. Review the recipe before saving.");
    } catch {
      setLookupMessage(
        "Nutrition lookup is unavailable. You can still save the recipe.",
      );
    } finally {
      setLookingUp(false);
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!loading && !lookingUp) onOpenChange(next);
      }}
    >
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle>{initialData ? "Edit Meal" : "New Meal"}</DialogTitle>
          <DialogDescription>
            {initialData
              ? "Make changes to your meal details here."
              : "Save a recipe to share with your kitchen."}
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="grid gap-4 py-4">
          <div className="grid grid-cols-4 items-center gap-4">
            <label htmlFor="name" className="text-right text-sm font-medium">
              Name
            </label>
            <Input
              id="name"
              maxLength={100}
              disabled={loading || lookingUp}
              value={formData.name || ""}
              onChange={(e) =>
                setFormData({ ...formData, name: e.target.value })
              }
              className="col-span-3"
              placeholder="e.g. Grilled Salmon"
              autoFocus
              required
            />
          </div>
          <div className="grid grid-cols-4 items-center gap-4">
            <label
              htmlFor="ingredients"
              className="text-right text-sm font-medium"
            >
              Ingredients
            </label>
            <div className="col-span-3 space-y-1">
              <textarea
                id="ingredients"
                disabled={loading || lookingUp}
                maxLength={4000}
                value={formData?.ingredients?.join("\n") || ""}
                onChange={(e) =>
                  setFormData({
                    ...formData,
                    ingredients: e.target.value.split("\n"),
                  })
                }
                className="flex min-h-[80px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                placeholder="One ingredient per line&#10;e.g. 2 Eggs&#10;1 cup Milk"
              />
              <p className="text-[10px] text-stone-500">
                Enter one ingredient per line.
              </p>
            </div>
          </div>
          <div className="grid grid-cols-4 items-center gap-4">
            <label htmlFor="notes" className="text-right text-sm font-medium">
              Notes
            </label>
            <Input
              id="notes"
              disabled={loading || lookingUp}
              maxLength={1000}
              value={formData.notes || ""}
              onChange={(e) =>
                setFormData({ ...formData, notes: e.target.value })
              }
              className="col-span-3"
              placeholder="Optional notes or recipe link"
            />
          </div>
          <div className="grid grid-cols-4 items-center gap-4">
            <label
              htmlFor="prepTime"
              className="text-right text-sm font-medium"
            >
              Prep (min)
            </label>
            <Input
              id="prepTime"
              min={0}
              max={1440}
              disabled={loading || lookingUp}
              type="number"
              value={formData.prepTime || ""}
              onChange={(e) =>
                setFormData({
                  ...formData,
                  prepTime: e.target.value
                    ? parseInt(e.target.value)
                    : undefined,
                })
              }
              className="col-span-3"
              placeholder="e.g. 30"
            />
          </div>
          <div className="rounded-xl border p-3">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                void lookup();
              }}
              disabled={
                loading || lookingUp || !online || !formData.name?.trim()
              }
            >
              {lookingUp ? "Looking up…" : "Look up nutrition"}
            </Button>
            {formData.nutrition && (
              <p className="mt-2 text-sm text-muted-foreground">
                Estimated {Math.round(formData.nutrition.calories)} kcal
              </p>
            )}
            {lookupMessage && (
              <p role="status" className="mt-2 text-xs text-muted-foreground">
                {lookupMessage}
              </p>
            )}
          </div>
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
          <DialogFooter>
            <Button
              type="submit"
              disabled={
                loading || lookingUp || !online || !formData.name?.trim()
              }
            >
              {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Save changes
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
