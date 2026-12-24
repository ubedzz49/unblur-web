import { describe, expect, it, vi, beforeEach } from "vitest";
import { screen } from "@testing-library/react";
import { AdminUserName } from "./AdminUserName";
import { renderWithProviders } from "@/test-utils";
import * as api from "@/lib/api";
import { saveToken } from "@/lib/auth";

const USER_ID = "a479a375-058b-47d4-88b5-7c9644dee595";

function publicUser(overrides: Partial<api.PublicUser>): api.PublicUser {
  return {
    id: USER_ID,
    username: "ravi-k",
    name: "Ravi Kumar",
    photoUrl: null,
    bio: null,
    stats: {} as api.PublicUserStats,
    expertise: [],
    ...overrides,
  };
}

describe("AdminUserName", () => {
  beforeEach(() => {
    window.localStorage.clear();
    saveToken("test-token");
  });

  it("shows the name with the full id as a tooltip", async () => {
    vi.spyOn(api, "getPublicUser").mockResolvedValue(publicUser({}));
    renderWithProviders(<AdminUserName userId={USER_ID} />);
    const el = await screen.findByText("Ravi Kumar");
    expect(el).toHaveAttribute("title", USER_ID);
  });

  it("falls back to the username when there is no name", async () => {
    vi.spyOn(api, "getPublicUser").mockResolvedValue(publicUser({ name: null }));
    renderWithProviders(<AdminUserName userId={USER_ID} />);
    expect(await screen.findByText("ravi-k")).toBeInTheDocument();
  });

  it("shows a short id when the lookup fails", async () => {
    vi.spyOn(api, "getPublicUser").mockRejectedValue(new Error("404"));
    renderWithProviders(<AdminUserName userId={USER_ID} />);
    expect(await screen.findByText("a479a375")).toBeInTheDocument();
  });
});
