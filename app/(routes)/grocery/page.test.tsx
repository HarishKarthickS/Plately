import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import GroceryPage from "./page";

const grocery = vi.hoisted(() => ({
  addItem: vi.fn(),
  generateFromRange: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams("week=2026-12-27"),
}));

vi.mock("@/features/grocery/useGrocery", () => ({
  MAX_GROCERY_NAME: 120,
  useGrocery: () => ({ items: [], loading: false, ...grocery }),
}));

describe("Market list", () => {
  it("keeps a failed manual item visible so the shopper can retry", async () => {
    grocery.addItem
      .mockRejectedValueOnce(new Error("write failed"))
      .mockResolvedValueOnce(true);
    render(<GroceryPage />);

    const input = screen.getByLabelText("Add an item");
    fireEvent.change(input, { target: { value: "Cherry tomatoes" } });
    fireEvent.click(screen.getByRole("button", { name: "Add" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "couldn't be saved",
    );
    expect(input).toHaveValue("Cherry tomatoes");

    fireEvent.click(screen.getByRole("button", { name: "Add" }));
    expect(await screen.findByText("Item added.")).toBeInTheDocument();
    expect(input).toHaveValue("");
  });

  it("imports the entire week selected from the weekly menu", async () => {
    grocery.generateFromRange.mockResolvedValue({ added: 2, total: 2 });
    render(<GroceryPage />);

    expect(screen.getByLabelText("Plan dates")).toHaveValue("week");
    fireEvent.click(screen.getByRole("button", { name: "Import ingredients" }));
    await waitFor(() =>
      expect(grocery.generateFromRange).toHaveBeenCalledWith(
        new Date(2026, 11, 27),
        new Date(2027, 0, 2),
      ),
    );
    expect(await screen.findByText("Added 2 ingredients.")).toBeInTheDocument();
  });
});
