import { render, screen, within } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { CookbookRibbon } from "./CookbookRibbon";

vi.mock("next/navigation", () => ({
  usePathname: () => "/calendar",
}));

vi.mock("@/components/providers/AuthProvider", () => ({
  useAuth: () => ({ signOut: vi.fn() }),
}));

it("exposes all six chapters and marks the current page", () => {
  render(<CookbookRibbon />);
  const chapters = within(
    screen.getByRole("navigation", { name: "Cookbook chapters" }),
  );

  expect(chapters.getAllByRole("link")).toHaveLength(6);
  expect(chapters.getByRole("link", { name: "Calendar" })).toHaveAttribute(
    "aria-current",
    "page",
  );
  expect(chapters.getByRole("link", { name: "This week" })).not.toHaveAttribute(
    "aria-current",
  );
});
