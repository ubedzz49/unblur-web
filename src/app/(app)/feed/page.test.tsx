import { describe, expect, it, vi, beforeEach } from "vitest";
import { screen, fireEvent, waitFor } from "@testing-library/react";
import FeedPage from "./page";
import { renderWithProviders } from "@/test-utils";
import * as api from "@/lib/api";
import { FEED_REFRESH_MS } from "@/lib/queries/doubts";
import { saveToken } from "@/lib/auth";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  usePathname: () => "/feed",
}));

const ME: api.UserProfile = {
  id: "user-1",
  username: "user-one",
  email: "me@example.com",
  phone: null,
  name: "Me",
  photoUrl: null,
  bio: null,
  aiNotesAndTranscriptsEnabled: false,
  createdAt: new Date().toISOString(),
};

const MY_EXPERTISE = [
  {
    id: "entry-1",
    expertiseTypeId: "type-maths",
    expertiseTypeName: "Mathematics",
    expertiseLevelId: "level-eng",
    expertiseLevelName: "Engineering (B.Tech)",
  },
];

const doubt: api.Doubt = {
  id: "doubt-1",
  authorUserId: "user-2",
  title: "How do I solve this integral?",
  description: "Stuck on integrating x^2 sin(x) by parts twice.",
  expertiseLevelIds: ["level-eng"],
  status: "open",
  createdAt: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(),
  updatedAt: new Date().toISOString(),
  resolvedAt: null,
  matchType: "exact",
};

const relatedDoubt: api.Doubt = {
  ...doubt,
  id: "doubt-2",
  title: "Semantically similar calculus question",
  matchType: "related",
};

const myOwnDoubt: api.Doubt = {
  ...doubt,
  id: "doubt-3",
  authorUserId: ME.id,
  title: "A doubt I posted myself",
};

const EXPERTISE_OPTIONS: api.ExpertiseTypeOption[] = [
  {
    id: "type-maths",
    type: "academic",
    name: "Mathematics",
    slug: "mathematics",
    levels: [{ id: "level-eng", name: "Engineering (B.Tech)", slug: "engineering" }],
  },
  {
    id: "type-physics",
    type: "academic",
    name: "Physics",
    slug: "physics",
    levels: [{ id: "level-physics-eng", name: "Engineering (B.Tech)", slug: "engineering" }],
  },
];

function mockCommon() {
  vi.spyOn(api, "getMe").mockResolvedValue(ME);
  vi.spyOn(api, "getExpertiseOptions").mockResolvedValue([]);
  // default: no offers on any doubt unless a test overrides this -- avoids every
  // My-doubts test needing to stub the per-card requests-count fetch itself
  vi.spyOn(api, "getResolutionRequests").mockResolvedValue([]);
}

describe("FeedPage", () => {
  beforeEach(() => {
    window.localStorage.clear();
    saveToken("test-token");
    mockCommon();
  });

  it("shows an empty state prompting to add expertise when the user has none", async () => {
    vi.spyOn(api, "getMyExpertise").mockResolvedValue([]);
    const feedSpy = vi.spyOn(api, "getFeed");

    renderWithProviders(<FeedPage />);

    expect(await screen.findByText(/add your expertise to see doubts/i)).toBeInTheDocument();
    expect(feedSpy).not.toHaveBeenCalled();
  });

  it("shows an empty feed state when expertise is tagged but no doubts match", async () => {
    vi.spyOn(api, "getMyExpertise").mockResolvedValue(MY_EXPERTISE);
    vi.spyOn(api, "getFeed").mockResolvedValue([]);

    renderWithProviders(<FeedPage />);

    expect(await screen.findByText(/no open doubts in your areas right now/i)).toBeInTheDocument();
  });

  it("renders exact and related doubts without a visible 'related' label", async () => {
    vi.spyOn(api, "getMyExpertise").mockResolvedValue(MY_EXPERTISE);
    vi.spyOn(api, "getFeed").mockResolvedValue([doubt, relatedDoubt]);

    renderWithProviders(<FeedPage />);

    expect(await screen.findByText(doubt.title)).toBeInTheDocument();
    expect(await screen.findByText(relatedDoubt.title)).toBeInTheDocument();
    // no standalone "Related" badge/label should render as its own element
    expect(screen.queryByText(/^related$/i)).not.toBeInTheDocument();
  });

  it("picks up a newly matched doubt without a reload", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      vi.spyOn(api, "getMyExpertise").mockResolvedValue(MY_EXPERTISE);
      const later = { ...doubt, id: "doubt-new", title: "A brand new doubt" };
      vi.spyOn(api, "getFeed").mockResolvedValueOnce([doubt]).mockResolvedValue([later, doubt]);

      renderWithProviders(<FeedPage />);
      await screen.findByText(doubt.title);
      expect(screen.queryByText(later.title)).not.toBeInTheDocument();

      await vi.advanceTimersByTimeAsync(FEED_REFRESH_MS + 100);
      expect(await screen.findByText(later.title)).toBeInTheDocument();
    } finally {
      vi.useRealTimers();
    }
  });

  it("excludes the current user's own doubts from the Feed tab", async () => {
    vi.spyOn(api, "getMyExpertise").mockResolvedValue(MY_EXPERTISE);
    vi.spyOn(api, "getFeed").mockResolvedValue([doubt, myOwnDoubt]);

    renderWithProviders(<FeedPage />);

    expect(await screen.findByText(doubt.title)).toBeInTheDocument();
    expect(screen.queryByText(myOwnDoubt.title)).not.toBeInTheDocument();
  });

  it("shows the user's own doubts under the My doubts tab", async () => {
    vi.spyOn(api, "getMyExpertise").mockResolvedValue(MY_EXPERTISE);
    vi.spyOn(api, "getFeed").mockResolvedValue([doubt]);
    vi.spyOn(api, "getMyDoubts").mockResolvedValue([myOwnDoubt]);

    renderWithProviders(<FeedPage />);

    await screen.findByText(doubt.title);
    fireEvent.click(screen.getByRole("tab", { name: /my doubts/i }));

    expect(await screen.findByText(myOwnDoubt.title)).toBeInTheDocument();
    expect(screen.queryByText(doubt.title)).not.toBeInTheDocument();
  });

  it("shows a tag for every subject on a doubt that spans multiple subjects", async () => {
    vi.spyOn(api, "getExpertiseOptions").mockResolvedValue(EXPERTISE_OPTIONS);
    vi.spyOn(api, "getMyExpertise").mockResolvedValue(MY_EXPERTISE);
    vi.spyOn(api, "getFeed").mockResolvedValue([
      { ...doubt, expertiseLevelIds: ["level-eng", "level-physics-eng"] },
    ]);

    renderWithProviders(<FeedPage />);

    await screen.findByText(doubt.title);
    expect(await screen.findByText("Mathematics (Engineering (B.Tech))")).toBeInTheDocument();
    expect(await screen.findByText("Physics (Engineering (B.Tech))")).toBeInTheDocument();
  });

  it("shows an 'Offer to help' action for others' open doubts but not for the user's own doubts", async () => {
    vi.spyOn(api, "getMyExpertise").mockResolvedValue(MY_EXPERTISE);
    vi.spyOn(api, "getFeed").mockResolvedValue([doubt]);
    vi.spyOn(api, "getMyDoubts").mockResolvedValue([myOwnDoubt]);

    renderWithProviders(<FeedPage />);

    const offerLink = await screen.findByRole("link", { name: /offer to help/i });
    expect(offerLink).toHaveAttribute("href", `/doubts/${doubt.id}/resolve`);

    fireEvent.click(screen.getByRole("tab", { name: /my doubts/i }));
    await screen.findByText(myOwnDoubt.title);
    expect(screen.queryByRole("link", { name: /offer to help/i })).not.toBeInTheDocument();
  });

  it("does not show an 'Offer to help' action for a doubt that's already resolved", async () => {
    vi.spyOn(api, "getMyExpertise").mockResolvedValue(MY_EXPERTISE);
    vi.spyOn(api, "getFeed").mockResolvedValue([{ ...doubt, status: "resolved" }]);

    renderWithProviders(<FeedPage />);

    await screen.findByText(doubt.title);
    expect(screen.queryByRole("link", { name: /offer to help/i })).not.toBeInTheDocument();
  });

  it("does not show a requests badge on a My-doubts card with zero offers", async () => {
    vi.spyOn(api, "getMyExpertise").mockResolvedValue(MY_EXPERTISE);
    vi.spyOn(api, "getFeed").mockResolvedValue([]);
    vi.spyOn(api, "getMyDoubts").mockResolvedValue([myOwnDoubt]);
    vi.spyOn(api, "getResolutionRequests").mockResolvedValue([]);

    renderWithProviders(<FeedPage />);

    fireEvent.click(screen.getByRole("tab", { name: /my doubts/i }));
    await screen.findByText(myOwnDoubt.title);

    expect(screen.queryByText(/offer/i)).not.toBeInTheDocument();
  });

  it("does not fetch requests for a card on the main Feed tab, only under My doubts", async () => {
    vi.spyOn(api, "getMyExpertise").mockResolvedValue(MY_EXPERTISE);
    vi.spyOn(api, "getFeed").mockResolvedValue([doubt]);
    vi.spyOn(api, "getMyDoubts").mockResolvedValue([]);
    const requestsSpy = vi.spyOn(api, "getResolutionRequests");

    renderWithProviders(<FeedPage />);

    await screen.findByText(doubt.title);
    // only the viewer's own pending offers are fetched, never per-doubt lists
    expect(requestsSpy).not.toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ doubtId: doubt.id }));
  });

  it("shows 'Offer sent' instead of 'Offer to help' on a doubt the user already has a pending offer on", async () => {
    vi.spyOn(api, "getMyExpertise").mockResolvedValue(MY_EXPERTISE);
    vi.spyOn(api, "getFeed").mockResolvedValue([doubt]);
    vi.spyOn(api, "getMyDoubts").mockResolvedValue([]);
    const requestsSpy = vi.spyOn(api, "getResolutionRequests").mockResolvedValue([
      {
        id: "req-mine",
        doubtId: doubt.id,
        resolverUserId: ME.id,
        durationMins: 30,
        amountCents: 15000,
        proposedSlots: [new Date(Date.now() + 60 * 60 * 1000).toISOString()],
        status: "pending",
        acceptedSlotAt: null,
        createdAt: new Date().toISOString(),
      },
    ]);

    renderWithProviders(<FeedPage />);

    const sent = await screen.findByRole("link", { name: /offer sent/i });
    expect(sent).toHaveAttribute("href", "/requests");
    expect(screen.queryByRole("link", { name: /offer to help/i })).not.toBeInTheDocument();
    expect(requestsSpy).toHaveBeenCalledWith("test-token", { resolverUserId: ME.id, status: "pending" });
  });

  it("shows a clickable requests badge on a My-doubts card with offers, opening a modal with requester details", async () => {
    vi.spyOn(api, "getMyExpertise").mockResolvedValue(MY_EXPERTISE);
    vi.spyOn(api, "getFeed").mockResolvedValue([]);
    vi.spyOn(api, "getMyDoubts").mockResolvedValue([myOwnDoubt]);
    vi.spyOn(api, "getResolutionRequests").mockResolvedValue([
      {
        id: "req-1",
        doubtId: myOwnDoubt.id,
        resolverUserId: "user-3",
        durationMins: 30,
        amountCents: 15000,
        proposedSlots: [new Date(Date.now() + 60 * 60 * 1000).toISOString()],
        status: "pending",
        acceptedSlotAt: null,
        createdAt: new Date().toISOString(),
      },
    ]);
    vi.spyOn(api, "getPublicUser").mockResolvedValue({
      id: "user-3",
      username: "rohan-kumar",
      name: "Rohan Kumar",
      photoUrl: null,
      bio: "Physics tutor",
      stats: {
        minutesResolved: 0,
        avgRating: 0,
        ratingCount: 0,
        minutesListener: 0,
        gdPoints: 0,
        eligibility: { canHostSeminar: false, canOrganizeGD: false, canAttendGD: false },
      },
      expertise: [{ id: "e-1", expertiseTypeName: "Physics", expertiseLevelName: "General" }],
    });

    renderWithProviders(<FeedPage />);

    fireEvent.click(screen.getByRole("tab", { name: /my doubts/i }));
    await screen.findByText(myOwnDoubt.title);

    const badge = await screen.findByRole("button", { name: /1 offer/i });
    fireEvent.click(badge);

    expect(await screen.findByText("Rohan Kumar")).toBeInTheDocument();
    expect(screen.getByText(/physics tutor/i)).toBeInTheDocument();
  });

  it("shows a retry affordance on error and refetches on click", async () => {
    vi.spyOn(api, "getMyExpertise").mockResolvedValue(MY_EXPERTISE);
    const feedSpy = vi
      .spyOn(api, "getFeed")
      .mockRejectedValueOnce(new Error("network error"))
      .mockResolvedValueOnce([doubt]);

    renderWithProviders(<FeedPage />);

    const retryButton = await screen.findByRole("button", { name: /try again/i });
    fireEvent.click(retryButton);

    await waitFor(() => expect(feedSpy).toHaveBeenCalledTimes(2));
    expect(await screen.findByText(doubt.title)).toBeInTheDocument();
  });
});
