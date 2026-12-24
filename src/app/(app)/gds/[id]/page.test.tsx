import { describe, expect, it, vi, beforeEach } from "vitest";
import { screen } from "@testing-library/react";
import GdDetailPage from "./page";
import { renderWithProviders } from "@/test-utils";
import * as api from "@/lib/api";
import { saveToken } from "@/lib/auth";

vi.mock("socket.io-client", () => ({ io: vi.fn() }));
vi.mock("@/components/VideoCallEmbed", () => ({ VideoCallEmbed: () => null }));
vi.mock("next/navigation", () => ({
  usePathname: () => "/gds/gd-1",
  useParams: () => ({ id: "gd-1" }),
}));

const GD: api.Gd = {
  id: "gd-1",
  organizerUserId: "org-1",
  topic: "Is AI good for exams?",
  scheduledAt: new Date(Date.now() + 3600_000).toISOString(),
  durationMins: 30,
  entryFeeCents: 0,
  hasRoom: false,
  viewerJoined: false,
  status: "scheduled",
  createdAt: new Date().toISOString(),
} as api.Gd;

describe("GdDetailPage", () => {
  beforeEach(() => {
    window.localStorage.clear();
    saveToken("test-token");
    vi.spyOn(api, "getMe").mockResolvedValue({ id: "visitor-1", name: "Visitor" } as api.UserProfile);
    vi.spyOn(api, "getGd").mockResolvedValue(GD);
  });

  it("explains why an ineligible visitor can't join, instead of offering Join", async () => {
    vi.spyOn(api, "getGdEligibility").mockResolvedValue({ canOrganizeGD: false, canAttendGD: false });
    renderWithProviders(<GdDetailPage />);

    expect(await screen.findByText(/can't join this one yet/i)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /^join$/i })).not.toBeInTheDocument();
    expect(screen.queryByText(/no one is speaking/i)).not.toBeInTheDocument();
  });

  it("offers Join with no fee or payment note for a free GD", async () => {
    vi.spyOn(api, "getGdEligibility").mockResolvedValue({ canOrganizeGD: false, canAttendGD: true });
    renderWithProviders(<GdDetailPage />);

    expect(await screen.findByRole("button", { name: /^join$/i })).toBeInTheDocument();
    expect(screen.queryByText(/entry fee/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/sandbox/i)).not.toBeInTheDocument();
  });
});
