import { describe, expect, it, vi, beforeEach } from "vitest";
import { screen } from "@testing-library/react";
import ClipsPage from "./page";
import { renderWithProviders } from "@/test-utils";
import * as clipsApi from "@/lib/api-clips";
import { saveToken } from "@/lib/auth";

const clip = (id: string, title: string, unlockCount: number) =>
  ({ id, title, summary: null, status: "published", durationSeconds: 60, priceCents: 1000, helperName: "Ravi Kumar", role: "helper", unlocked: true, createdAt: new Date().toISOString(), unlockCount }) as never;

describe("Answer clips page", () => {
  beforeEach(() => saveToken("test-token"));

  it("says 1 unlock, and 3 unlocks", async () => {
    vi.spyOn(clipsApi, "getMyClips").mockResolvedValue([clip("a", "One", 1), clip("b", "Three", 3)]);
    renderWithProviders(<ClipsPage />);
    expect(await screen.findByText(/· 1 unlock$|· 1 unlock\b/)).toBeInTheDocument();
    expect(screen.getByText(/· 3 unlocks/)).toBeInTheDocument();
  });
});
