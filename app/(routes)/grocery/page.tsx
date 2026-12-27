"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { format, isValid, parseISO } from "date-fns";
import { Clipboard, Plus, ShoppingBasket, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { MAX_GROCERY_NAME, useGrocery } from "@/features/grocery/useGrocery";
import { dateKey, planRange, type PlanRange } from "@/features/plan/planData";
import { useOnline } from "@/lib/hooks/useOnline";

function MarketList() {
  const params = useSearchParams();
  const requestedWeek = params.get("week") ?? "";
  const parsed = parseISO(requestedWeek);
  const weeklyAnchor =
    isValid(parsed) && dateKey(parsed) === requestedWeek ? parsed : new Date();
  const groceries = useGrocery();
  const { items, loading, error, retry } = groceries;
  const [name, setName] = useState("");
  const [range, setRange] = useState<PlanRange>("week");
  const [busy, setBusy] = useState<string | null>(null);
  const [status, setStatus] = useState("");
  const [issue, setIssue] = useState("");
  const [showCopy, setShowCopy] = useState(false);
  const online = useOnline();
  const pending = items.filter((item) => !item.completed);
  const pickedUp = items.filter((item) => item.completed);
  const shoppingText = pending.map((item) => item.name).join("\n");
  const dates = planRange(range === "week" ? weeklyAnchor : new Date(), range);
  const disabled = !online || loading || error || busy !== null;

  async function run(
    action: string,
    failure: string,
    perform: () => Promise<void>,
  ) {
    if (disabled) return;
    setBusy(action);
    setStatus("");
    setIssue("");
    try {
      await perform();
    } catch {
      setIssue(failure);
    } finally {
      setBusy(null);
    }
  }

  function add(event: React.FormEvent) {
    event.preventDefault();
    if (!name.trim()) return;
    void run("add", "The item couldn't be saved. Try again.", async () => {
      const added = await groceries.addItem(name);
      if (added) setName("");
      setStatus(added ? "Item added." : "That item is already on your list.");
    });
  }

  function importIngredients() {
    void run(
      "import",
      "Ingredients couldn't be imported. Try again or choose a shorter range.",
      async () => {
        const result = await groceries.generateFromRange(
          dates.start,
          dates.end,
        );
        if (!result.total) {
          setStatus(
            "No saved ingredients for these dates. Add ingredients to planned meals in the recipe box.",
          );
          return;
        }
        setStatus(
          result.added
            ? `Added ${result.added} ${result.added === 1 ? "ingredient" : "ingredients"}.`
            : "Those ingredients are already on the list.",
        );
      },
    );
  }

  async function copyList() {
    try {
      await navigator.clipboard.writeText(shoppingText);
      setShowCopy(false);
      setStatus("Shopping list copied.");
    } catch {
      setShowCopy(true);
    }
  }

  return (
    <div className="mx-auto grid max-w-5xl gap-6 lg:grid-cols-[minmax(0,1fr)_19rem]">
      <header className="rounded-[1.6rem] bg-forest px-6 py-7 text-paper sm:px-9 lg:col-span-2">
        <ShoppingBasket className="mb-4 size-6" aria-hidden="true" />
        <h1 className="font-display text-4xl font-semibold sm:text-5xl">
          Market list
        </h1>
        <p className="mt-2 text-paper/85">
          {loading || error
            ? "Shared with your kitchen"
            : `${pending.length} to pick up · ${pickedUp.length} picked up`}
        </p>
      </header>

      {!online && (
        <p
          role="status"
          className="rounded-xl border bg-card px-4 py-3 text-sm lg:col-span-2"
        >
          You&apos;re offline. Reconnect to update the shared list.
        </p>
      )}

      <div className="space-y-4">
        <form onSubmit={add} className="rounded-2xl border bg-card p-4">
          <label htmlFor="grocery-name" className="text-sm font-semibold">
            Add an item
          </label>
          <div className="mt-2 flex flex-wrap gap-2">
            <Input
              id="grocery-name"
              placeholder="e.g. Cherry tomatoes"
              maxLength={MAX_GROCERY_NAME}
              value={name}
              onChange={(event) => setName(event.target.value)}
              className="min-w-36 flex-1"
              disabled={disabled}
              required
            />
            <Button
              type="submit"
              disabled={disabled || !name.trim()}
              className="min-h-10"
            >
              <Plus className="mr-1 size-4" />
              {busy === "add" ? "Adding…" : "Add"}
            </Button>
          </div>
        </form>

        <p
          role="status"
          className={
            status ? "rounded-xl border bg-card p-3 text-sm" : "sr-only"
          }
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
        {error ? (
          <div className="rounded-2xl border bg-card p-4">
            <p role="alert">The shopping list couldn&apos;t load.</p>
            <Button variant="outline" className="mt-3" onClick={retry}>
              Retry
            </Button>
          </div>
        ) : loading ? (
          <p role="status">Loading the shopping list…</p>
        ) : (
          <>
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-2xl font-semibold">
                To pick up
              </h2>
              <Button
                variant="outline"
                size="sm"
                disabled={!pending.length}
                onClick={copyList}
              >
                <Clipboard className="mr-2 size-4" /> Copy list
              </Button>
            </div>
            {showCopy && (
              <textarea
                aria-label="Shopping list text"
                className="w-full rounded-xl border bg-card p-3"
                readOnly
                rows={Math.min(pending.length + 1, 8)}
                value={shoppingText}
                onFocus={(event) => event.currentTarget.select()}
              />
            )}
            {pending.length === 0 && (
              <p className="rounded-2xl border border-dashed bg-card p-5 text-sm text-muted-foreground">
                {pickedUp.length
                  ? "Everything on this list is picked up."
                  : "Add an item above or import ingredients from your meal plan."}
              </p>
            )}
            {[pending, pickedUp].map(
              (group, index) =>
                group.length > 0 && (
                  <section
                    key={index}
                    aria-label={index ? "Picked up" : "Items to pick up"}
                  >
                    {index > 0 && (
                      <h2 className="mb-2 font-display text-xl font-semibold">
                        Picked up
                      </h2>
                    )}
                    <ul className="divide-y overflow-hidden rounded-2xl border bg-card">
                      {group.map((item) => (
                        <li
                          key={item.id}
                          className="flex min-h-12 items-center gap-2 px-3"
                        >
                          <label className="flex min-h-12 min-w-0 flex-1 cursor-pointer items-center gap-3">
                            <input
                              type="checkbox"
                              className="size-5 shrink-0 accent-primary"
                              checked={item.completed}
                              disabled={disabled}
                              onChange={() => {
                                void run(
                                  item.id,
                                  "The item couldn't be updated. Try again.",
                                  async () => {
                                    await groceries.toggleItem(
                                      item.id,
                                      !item.completed,
                                    );
                                  },
                                );
                              }}
                            />
                            <span
                              className={
                                item.completed
                                  ? "break-all text-muted-foreground line-through"
                                  : "break-words [overflow-wrap:anywhere]"
                              }
                            >
                              {item.name}
                            </span>
                          </label>
                          <Button
                            variant="ghost"
                            size="icon"
                            aria-label={`Remove ${item.name}`}
                            disabled={disabled}
                            onClick={() => {
                              void run(
                                item.id,
                                "The item couldn't be removed. Try again.",
                                async () => {
                                  await groceries.deleteItem(item.id);
                                  setStatus(`${item.name} removed.`);
                                },
                              );
                            }}
                          >
                            <Trash2 className="size-4" />
                          </Button>
                        </li>
                      ))}
                    </ul>
                  </section>
                ),
            )}
          </>
        )}
      </div>

      <aside className="self-start rounded-2xl border bg-card p-5">
        <h2 className="font-display text-2xl font-semibold">
          From your meal plan
        </h2>
        <p className="mt-2 text-sm text-muted-foreground">
          Import saved ingredients from meals on your menu.
        </p>
        <label
          htmlFor="ingredient-range"
          className="mt-4 block text-sm font-semibold"
        >
          Plan dates
        </label>
        <select
          id="ingredient-range"
          className="mt-2 min-h-10 w-full rounded-xl border bg-background px-3"
          value={range}
          onChange={(event) => setRange(event.target.value as PlanRange)}
        >
          <option value="today">Today</option>
          <option value="week">
            {requestedWeek === dateKey(weeklyAnchor)
              ? "Selected menu week"
              : "This week"}
          </option>
          <option value="month">This month</option>
        </select>
        <p className="my-3 text-sm text-muted-foreground">
          {format(dates.start, "MMM d")}
          {dateKey(dates.start) !== dateKey(dates.end) &&
            ` – ${format(dates.end, "MMM d")}`}
        </p>
        <Button
          className="w-full"
          onClick={importIngredients}
          disabled={disabled}
        >
          {busy === "import" ? "Importing…" : "Import ingredients"}
        </Button>
        <Link
          href="/meals"
          className="mt-4 inline-block text-sm font-semibold underline underline-offset-4"
        >
          Open recipe box
        </Link>
      </aside>
    </div>
  );
}

export default function GroceryPage() {
  return (
    <Suspense fallback={<p role="status">Loading the market list…</p>}>
      <MarketList />
    </Suspense>
  );
}
