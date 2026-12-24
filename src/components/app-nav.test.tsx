import { describe, expect, it, vi, beforeEach } from "vitest";
import { screen } from "@testing-library/react";
import { UserMenu } from "./app-nav";
import { renderWithProviders } from "@/test-utils";
import * as api from "@/lib/api";
import { saveToken } from "@/lib/auth";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn() }),
  usePathname: () => "/home",
}));

function profile(overrides: Partial<api.UserProfile>): api.UserProfile {
  return {
    id: "user-1",
    username: "asha",
    email: null,
    phone: "9876543210",
    name: "Asha Verma",
    photoUrl: null,
    bio: null,
    aiNotesAndTranscriptsEnabled: true,
    createdAt: new Date().toISOString(),
    ...overrides,
  };
}

describe("UserMenu", () => {
  beforeEach(() => {
    window.localStorage.clear();
    saveToken("test-token");
    vi.restoreAllMocks();
  });

  it("shows the user's photo on the account button", async () => {
    vi.spyOn(api, "getMe").mockResolvedValue(profile({ photoUrl: "/unblur-photos/profile-photos/u/p.png" }));

    const { container } = renderWithProviders(<UserMenu />);

    await vi.waitFor(() => {
      expect(container.querySelector("img")?.getAttribute("src")).toBe("/unblur-photos/profile-photos/u/p.png");
    });
  });

  it("falls back to the first initial when there is no photo", async () => {
    vi.spyOn(api, "getMe").mockResolvedValue(profile({ photoUrl: null }));

    renderWithProviders(<UserMenu />);

    const button = screen.getByRole("button", { name: "Account menu" });
    await vi.waitFor(() => expect(button).toHaveTextContent("A"));
  });
});
