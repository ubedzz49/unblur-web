import { describe, expect, it, vi } from "vitest";
import { screen } from "@testing-library/react";
import { renderWithProviders } from "@/test-utils";
import * as publicApi from "@/lib/api-public";
import { ApiError } from "@/lib/api";
import PublicProfilePage from "./page";

vi.mock("next/navigation", () => ({ useParams: () => ({ username: "asha-verma" }) }));

describe("public profile page", () => {
  it("shows the verified GD record without signing in", async () => {
    vi.spyOn(publicApi, "getPublicProfile").mockResolvedValue({
      username: "asha-verma",
      name: "Asha Verma",
      photoUrl: null,
      bio: null,
      memberSince: "2026-10-01T00:00:00Z",
      expertise: [{ subject: "Mathematics", level: "Class 11-12" }],
      helping: { minutesResolved: 120, avgRating: 4.5, ratingCount: 3 },
      gd: { discussions: 4, organised: 1, topThreeFinishes: 2, firstPlaces: 1, spokenSeconds: 1500, points: 37 },
      generatedAt: "2026-12-25T10:00:00Z",
    });
    renderWithProviders(<PublicProfilePage />);
    expect(await screen.findByText("Asha Verma")).toBeInTheDocument();
    expect(screen.getByText("37.0")).toBeInTheDocument();
    expect(screen.getByText(/verified by unblur/i)).toBeInTheDocument();
  });

  it("says so when the page is not public", async () => {
    vi.spyOn(publicApi, "getPublicProfile").mockRejectedValue(new ApiError("not found", 404));
    renderWithProviders(<PublicProfilePage />);
    expect(await screen.findByText(/isn't public/i)).toBeInTheDocument();
  });
});
