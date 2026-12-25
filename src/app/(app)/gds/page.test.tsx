import { describe, expect, it, vi, beforeEach } from "vitest";
import { screen } from "@testing-library/react";
import GdsPage from "./page";
import { renderWithProviders } from "@/test-utils";
import * as api from "@/lib/api";
import { saveToken } from "@/lib/auth";

vi.mock("next/navigation", () => ({ usePathname: () => "/gds" }));

const hoursAgo = (h: number) => new Date(Date.now() - h * 3600_000).toISOString();
const gd = (over: Partial<api.Gd>): api.Gd => ({
  id: "gd-1",
  organizerUserId: "org-1",
  topic: "Topic",
  scheduledAt: hoursAgo(2),
  durationMins: 30,
  entryFeeCents: 0,
  hasRoom: true,
  status: "completed",
  createdAt: hoursAgo(48),
  ...over,
});

describe("GdsPage", () => {
  beforeEach(() => {
    window.localStorage.clear();
    saveToken("test-token");
    vi.spyOn(api, "getGdEligibility").mockResolvedValue({ canOrganizeGD: false, canAttendGD: true } as never);
  });

  it("lists GDs that finished this week, marking the ones still open for voting", async () => {
    vi.spyOn(api, "getGds").mockImplementation(async (_t, params) =>
      params?.upcoming
        ? []
        : [
            gd({ id: "a", topic: "Fresh one", scheduledAt: hoursAgo(3) }),
            gd({ id: "b", topic: "Older one", scheduledAt: hoursAgo(72) }),
            gd({ id: "c", topic: "Ancient one", scheduledAt: hoursAgo(24 * 10) }),
            gd({ id: "d", topic: "Cancelled one", status: "cancelled" }),
          ],
    );

    renderWithProviders(<GdsPage />);

    expect(await screen.findByText("No discussions coming up")).toBeInTheDocument();
    expect(await screen.findByText("Fresh one")).toBeInTheDocument();
    expect(screen.getByText("Voting open")).toBeInTheDocument();
    expect(screen.getByText("Older one")).toBeInTheDocument();
    expect(screen.getByText("Results")).toBeInTheDocument();
    expect(screen.queryByText("Ancient one")).not.toBeInTheDocument();
    expect(screen.queryByText("Cancelled one")).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Fresh one/ })).toHaveAttribute("href", "/gds/a");
  });
});
