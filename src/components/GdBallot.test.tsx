import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { GdBallot } from "./GdBallot";

const names: Record<string, string> = { a: "Asha", b: "Ravi", c: "Meera", d: "Kabir" };

function setup(candidates: string[]) {
  const onSubmit = vi.fn();
  render(<GdBallot candidates={candidates} renderName={(id) => names[id]} submitting={false} onSubmit={onSubmit} />);
  return onSubmit;
}

describe("GdBallot", () => {
  it("ranks people in the order they are tapped, up to three", () => {
    const onSubmit = setup(["a", "b", "c", "d"]);
    fireEvent.click(screen.getByRole("button", { name: /Ravi/ }));
    fireEvent.click(screen.getByRole("button", { name: /Asha/ }));
    fireEvent.click(screen.getByRole("button", { name: /Kabir/ }));
    fireEvent.click(screen.getByRole("button", { name: /Meera/ })); // a fourth tap is ignored
    expect(screen.getByRole("button", { name: /Ravi/ })).toHaveTextContent("1st");
    expect(screen.getByRole("button", { name: /Meera/ })).toHaveAttribute("aria-pressed", "false");
    fireEvent.click(screen.getByRole("button", { name: /Submit vote/ }));
    expect(onSubmit).toHaveBeenCalledWith(["b", "a", "d"]);
  });

  it("untaps to remove, and lets a small group vote for fewer", () => {
    const onSubmit = setup(["a", "b"]);
    expect(screen.getByText(/Pick up to 2/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Submit vote/ })).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: /Asha/ }));
    fireEvent.click(screen.getByRole("button", { name: /Ravi/ }));
    fireEvent.click(screen.getByRole("button", { name: /Asha/ }));
    fireEvent.click(screen.getByRole("button", { name: /Submit vote/ }));
    expect(onSubmit).toHaveBeenCalledWith(["b"]);
  });

  it("says so when there is nobody to vote for", () => {
    setup([]);
    expect(screen.getByText(/no one to vote for/)).toBeInTheDocument();
  });
});
