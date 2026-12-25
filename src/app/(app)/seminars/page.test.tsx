import { describe, expect, it, vi, beforeEach } from "vitest";
import { screen } from "@testing-library/react";
import SeminarsPage from "./page";
import { renderWithProviders } from "@/test-utils";
import * as api from "@/lib/api";
import { saveToken } from "@/lib/auth";

vi.mock("next/navigation", () => ({ usePathname: () => "/seminars" }));

const hoursAgo = (h: number) => new Date(Date.now() - h * 3600_000).toISOString();
const seminar = (over: Partial<api.Seminar>): api.Seminar => ({
  id: "s-1",
  hostUserId: "host-1",
  title: "Title",
  description: null,
  scheduledAt: hoursAgo(-2),
  durationMins: 60,
  entryFeeCents: 0,
  hasRoom: false,
  status: "scheduled",
  createdAt: hoursAgo(48),
  ...over,
});

describe("SeminarsPage", () => {
  beforeEach(() => {
    window.localStorage.clear();
    saveToken("test-token");
    vi.spyOn(api, "getSeminarEligibility").mockResolvedValue({ canHostSeminar: false } as never);
    vi.spyOn(api, "getPublicUser").mockResolvedValue({ id: "host-1", name: "Ravi", username: "ravi", stats: { ratingCount: 3, avgRating: 4.5 } } as never);
  });

  it("marks a live seminar and lists recently finished ones", async () => {
    vi.spyOn(api, "getSeminars").mockImplementation(async (_t, params) =>
      params?.upcoming
        ? [seminar({ id: "live", title: "Happening now", status: "live", scheduledAt: hoursAgo(0.2) })]
        : [seminar({ id: "done", title: "Yesterday's class", status: "completed", scheduledAt: hoursAgo(26) })],
    );

    renderWithProviders(<SeminarsPage />);

    expect(await screen.findByText("Happening now")).toBeInTheDocument();
    expect(screen.getByText("Live now")).toBeInTheDocument();
    expect(screen.getByText("View")).toBeInTheDocument();
    expect(await screen.findByText("Yesterday's class")).toBeInTheDocument();
    expect(screen.getByText("Ended")).toBeInTheDocument();
  });

  it("shows a friendly empty state when nothing is scheduled", async () => {
    vi.spyOn(api, "getSeminars").mockResolvedValue([]);
    renderWithProviders(<SeminarsPage />);
    expect(await screen.findByText("No seminars coming up")).toBeInTheDocument();
  });
});
