import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { Button } from "./button";

describe("Button", () => {
  it("renders correctly", () => {
    render(<Button>Click me</Button>);
    expect(screen.getByRole("button", { name: /click me/i })).toBeDefined();
  });

  it("handles onClick events", () => {
    const handleClick = vi.fn();
    render(<Button onClick={handleClick}>Click me</Button>);

    fireEvent.click(screen.getByRole("button", { name: /click me/i }));
    expect(handleClick).toHaveBeenCalledTimes(1);
  });

  it("applies variant classes", () => {
    const { container } = render(<Button variant="destructive">Delete</Button>);
    const button = container.firstChild as HTMLElement;
    expect(button.classList.contains("bg-destructive")).toBe(true);
  });

  it("shows loading state", () => {
    render(
      <Button disabled={false} isLoading>
        Submit
      </Button>,
    );
    expect(screen.getByRole("button")).toBeDisabled();
    expect(screen.getByRole("button")).toHaveAttribute("aria-busy", "true");
  });

  it("styles a child link without adding a button", () => {
    render(
      <Button asChild variant="outline">
        <a href="/today">Today</a>
      </Button>,
    );

    const link = screen.getByRole("link", { name: "Today" });
    expect(link).toHaveAttribute("href", "/today");
    expect(link).toHaveClass("border-input");
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });

  it("blocks a loading link and keeps its accessible name", () => {
    const onClick = vi.fn();
    render(
      <Button asChild isLoading>
        <a href="/today" onClick={onClick}>
          Today
        </a>
      </Button>,
    );

    const link = screen.getByRole("link", { name: "Today" });
    expect(link).toHaveAttribute("aria-disabled", "true");
    expect(link).toHaveAttribute("aria-busy", "true");
    expect(link).toHaveAttribute("tabindex", "-1");
    expect(fireEvent.click(link)).toBe(false);
    expect(onClick).not.toHaveBeenCalled();
  });
});
