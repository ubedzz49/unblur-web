import { describe, expect, it, vi, beforeEach } from "vitest";
import { screen } from "@testing-library/react";
import { renderWithProviders } from "@/test-utils";
import { saveToken } from "@/lib/auth";
import * as clipsApi from "@/lib/api-clips";
import { AnsweredBefore } from "./AnsweredBefore";

describe("AnsweredBefore", () => {
  beforeEach(() => {
    window.localStorage.clear();
    saveToken("test-token");
    vi.restoreAllMocks();
  });

  it("lists clips that answer the doubt, with price and helper", async () => {
    vi.spyOn(clipsApi, "findSimilarClips").mockResolvedValue({
      clips: [
        {
          id: "c1",
          title: "Comparing with 1/x",
          summary: "Why the integral diverges.",
          status: "published",
          durationSeconds: 95,
          priceCents: 1000,
          helperName: "Ravi",
          role: null,
          unlocked: false,
          createdAt: "2026-12-25T00:00:00Z",
        },
      ],
    });
    renderWithProviders(<AnsweredBefore query={{ doubtId: "d1" }} />);
    expect(await screen.findByText("Comparing with 1/x")).toBeInTheDocument();
    expect(screen.getByText(/₹10/)).toBeInTheDocument();
    expect(screen.getByRole("link")).toHaveAttribute("href", "/clips/c1");
  });

  it("shows nothing when there are no clips, or nothing to search yet", async () => {
    const spy = vi.spyOn(clipsApi, "findSimilarClips").mockResolvedValue({ clips: [] });
    renderWithProviders(<AnsweredBefore query={null} />);
    expect(spy).not.toHaveBeenCalled();
    expect(screen.queryByTestId("answered-before")).not.toBeInTheDocument();
  });
});
