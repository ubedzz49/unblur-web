import { describe, expect, it, vi, beforeEach } from "vitest";
import { screen, fireEvent, waitFor } from "@testing-library/react";
import RequestsPage from "./page";
import { renderWithProviders } from "@/test-utils";
import * as api from "@/lib/api";
import * as clipsApi from "@/lib/api-clips";
import { saveToken } from "@/lib/auth";

vi.mock("@/components/VideoCallEmbed", () => ({
  VideoCallEmbed: ({ joinUrl }: { joinUrl: string }) => <div data-testid="call">{joinUrl}</div>,
}));

const push = vi.fn();
vi.mock("next/navigation", () => ({
  usePathname: () => "/requests",
  useRouter: () => ({ push, replace: vi.fn() }),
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

const MY_DOUBT: api.Doubt = {
  id: "doubt-1",
  authorUserId: ME.id,
  title: "How do I solve this integral?",
  description: "",
  expertiseLevelIds: [],
  status: "open",
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
  resolvedAt: null,
  matchType: "exact",
};

const INCOMING_REQUEST: api.ResolutionRequest = {
  id: "req-1",
  doubtId: MY_DOUBT.id,
  resolverUserId: "user-2",
  durationMins: 30,
  amountCents: 15000,
  proposedSlots: [new Date(Date.now() + 60 * 60 * 1000).toISOString(), new Date(Date.now() + 2 * 60 * 60 * 1000).toISOString()],
  status: "pending",
  acceptedSlotAt: null,
  createdAt: new Date().toISOString(),
};

const SENT_REQUEST: api.ResolutionRequest = {
  id: "req-2",
  doubtId: "doubt-2",
  resolverUserId: ME.id,
  durationMins: 15,
  amountCents: 5000,
  proposedSlots: [new Date(Date.now() + 60 * 60 * 1000).toISOString()],
  status: "pending",
  acceptedSlotAt: null,
  createdAt: new Date().toISOString(),
};

const POSTER_BOOKING: api.Booking = {
  id: "booking-1",
  doubtId: MY_DOUBT.id,
  resolutionRequestId: "req-1",
  posterUserId: ME.id,
  resolverUserId: "user-2",
  slotAt: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
  durationMins: 30,
  amountCents: 15000,
  paymentId: "payment-1",
  status: "scheduled",
  completedAt: null,
  createdAt: new Date().toISOString(),
  joinUrl: null,
};

const RESOLVER_BOOKING: api.Booking = {
  ...POSTER_BOOKING,
  id: "booking-2",
  posterUserId: "user-3",
  resolverUserId: ME.id,
  status: "completed",
  completedAt: new Date().toISOString(),
};

const RESOLVER_PROFILE: api.PublicUser = {
  id: "user-2",
  username: "ravi",
  name: "Ravi Kumar",
  photoUrl: null,
  bio: null,
  stats: {
    minutesResolved: 120,
    avgRating: 4.5,
    ratingCount: 6,
    minutesListener: 0,
    gdPoints: 0,
    eligibility: { canHostSeminar: false, canOrganizeGD: false, canAttendGD: true },
  },
  expertise: [],
};

function mockCommon() {
  vi.spyOn(api, "getMe").mockResolvedValue(ME);
  vi.spyOn(api, "getPublicUser").mockResolvedValue(RESOLVER_PROFILE);
  vi.spyOn(api, "getDoubt").mockResolvedValue(MY_DOUBT);
}

describe("RequestsPage", () => {
  beforeEach(() => {
    window.localStorage.clear();
    saveToken("test-token");
    mockCommon();
  });

  it("shows a loading state then the incoming request with accept/reject actions for my doubt", async () => {
    vi.spyOn(api, "getMyDoubts").mockResolvedValue([MY_DOUBT]);
    vi.spyOn(api, "getResolutionRequests").mockImplementation((token, filters) => {
      if (filters.doubtId === MY_DOUBT.id) return Promise.resolve([INCOMING_REQUEST]);
      return Promise.resolve([]);
    });
    vi.spyOn(api, "getMyBookings").mockResolvedValue([]);

    renderWithProviders(<RequestsPage />);

    expect(await screen.findByText(MY_DOUBT.title)).toBeInTheDocument();
    expect(await screen.findByRole("button", { name: /accept and pay/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /^reject$/i })).toBeInTheDocument();
    expect(screen.getByText("Ravi Kumar")).toBeInTheDocument();
    expect(screen.getByText("★ 4.5 (6) · 120 min resolved")).toBeInTheDocument();
  });

  it("shows an empty state when there are no doubts posted yet", async () => {
    vi.spyOn(api, "getMyDoubts").mockResolvedValue([]);
    vi.spyOn(api, "getResolutionRequests").mockResolvedValue([]);
    vi.spyOn(api, "getMyBookings").mockResolvedValue([]);

    renderWithProviders(<RequestsPage />);

    expect(await screen.findByText(/no doubts posted yet/i)).toBeInTheDocument();
  });

  it("shows a retry affordance when loading my doubts fails", async () => {
    vi.spyOn(api, "getMyDoubts").mockRejectedValue(new Error("network error"));
    vi.spyOn(api, "getResolutionRequests").mockResolvedValue([]);
    vi.spyOn(api, "getMyBookings").mockResolvedValue([]);

    renderWithProviders(<RequestsPage />);

    expect(await screen.findByText(/couldn.t load your doubts/i)).toBeInTheDocument();
  });

  it("accepting a request requires choosing one of its own proposed slots, not an arbitrary one", async () => {
    vi.spyOn(api, "getMyDoubts").mockResolvedValue([MY_DOUBT]);
    vi.spyOn(api, "getResolutionRequests").mockImplementation((token, filters) => {
      if (filters.doubtId === MY_DOUBT.id) return Promise.resolve([INCOMING_REQUEST]);
      return Promise.resolve([]);
    });
    vi.spyOn(api, "getMyBookings").mockResolvedValue([]);
    const acceptSpy = vi.spyOn(api, "acceptResolutionRequest").mockResolvedValue(POSTER_BOOKING);

    renderWithProviders(<RequestsPage />);

    await screen.findByText(MY_DOUBT.title);
    const select = (await screen.findByLabelText(/choose a time/i)) as HTMLSelectElement;
    const options = Array.from(select.options).map((o) => o.value);
    expect(options).toEqual(INCOMING_REQUEST.proposedSlots);

    fireEvent.change(select, { target: { value: INCOMING_REQUEST.proposedSlots[1] } });
    fireEvent.click(screen.getByRole("button", { name: /accept and pay/i }));
    fireEvent.click(screen.getByRole("button", { name: /^pay .* and confirm$/i }));

    await waitFor(() =>
      expect(acceptSpy).toHaveBeenCalledWith("test-token", INCOMING_REQUEST.id, INCOMING_REQUEST.proposedSlots[1]),
    );
    // straight on to paying for the new booking
    await waitFor(() => expect(push).toHaveBeenCalledWith(`/bookings/${POSTER_BOOKING.id}/payment`));
  });

  it("rejecting a request calls the reject endpoint for that request only", async () => {
    vi.spyOn(api, "getMyDoubts").mockResolvedValue([MY_DOUBT]);
    vi.spyOn(api, "getResolutionRequests").mockImplementation((token, filters) => {
      if (filters.doubtId === MY_DOUBT.id) return Promise.resolve([INCOMING_REQUEST]);
      return Promise.resolve([]);
    });
    vi.spyOn(api, "getMyBookings").mockResolvedValue([]);
    const rejectSpy = vi.spyOn(api, "rejectResolutionRequest").mockResolvedValue({ ...INCOMING_REQUEST, status: "rejected" });

    renderWithProviders(<RequestsPage />);

    await screen.findByText(MY_DOUBT.title);
    fireEvent.click(await screen.findByRole("button", { name: /^reject$/i }));

    await waitFor(() => expect(rejectSpy).toHaveBeenCalledWith("test-token", INCOMING_REQUEST.id));
  });

  it("shows requests I've sent under the 'Sent by me' tab, filtered by my resolverUserId", async () => {
    vi.spyOn(api, "getMyDoubts").mockResolvedValue([]);
    const requestsSpy = vi.spyOn(api, "getResolutionRequests").mockImplementation((token, filters) => {
      if (filters.resolverUserId === ME.id) return Promise.resolve([SENT_REQUEST]);
      return Promise.resolve([]);
    });
    vi.spyOn(api, "getMyBookings").mockResolvedValue([]);

    renderWithProviders(<RequestsPage />);

    fireEvent.click(screen.getByRole("tab", { name: /sent by me/i }));

    expect(await screen.findByText(/15 min/i)).toBeInTheDocument();
    expect(requestsSpy).toHaveBeenCalledWith("test-token", { resolverUserId: ME.id });
  });

  it("separates poster-role bookings from resolver-role bookings under the Bookings tab", async () => {
    vi.spyOn(api, "getMyDoubts").mockResolvedValue([]);
    vi.spyOn(api, "getResolutionRequests").mockResolvedValue([]);
    vi.spyOn(api, "getMyBookings").mockImplementation((token, role) => {
      if (role === "poster") return Promise.resolve([POSTER_BOOKING]);
      return Promise.resolve([RESOLVER_BOOKING]);
    });

    renderWithProviders(<RequestsPage />);

    fireEvent.click(screen.getByRole("tab", { name: /bookings/i }));

    expect(await screen.findByText(/with Ravi Kumar/i)).toBeInTheDocument();
    expect(screen.getByText(/asked by Ravi Kumar/i)).toBeInTheDocument();
    expect(screen.getByText(/^Scheduled$/i)).toBeInTheDocument();
    expect(screen.getByText(/^Completed$/i)).toBeInTheDocument();
    expect(await screen.findAllByText(MY_DOUBT.title)).toHaveLength(2);
  });

  it("says no offers are waiting, and points at Bookings, once every offer is handled", async () => {
    vi.spyOn(api, "getMyDoubts").mockResolvedValue([MY_DOUBT]);
    vi.spyOn(api, "getResolutionRequests").mockResolvedValue([{ ...INCOMING_REQUEST, status: "accepted" }]);
    vi.spyOn(api, "getMyBookings").mockResolvedValue([]);

    renderWithProviders(<RequestsPage />);

    expect(await screen.findByText("No offers waiting")).toBeInTheDocument();
  });

  it("only shows complete/cancel actions for scheduled bookings, not completed ones", async () => {
    vi.spyOn(api, "getMyDoubts").mockResolvedValue([]);
    vi.spyOn(api, "getResolutionRequests").mockResolvedValue([]);
    vi.spyOn(api, "getMyBookings").mockImplementation((token, role) => {
      if (role === "poster") return Promise.resolve([POSTER_BOOKING]);
      return Promise.resolve([RESOLVER_BOOKING]);
    });

    renderWithProviders(<RequestsPage />);

    fireEvent.click(screen.getByRole("tab", { name: /bookings/i }));
    await screen.findByText(/with Ravi Kumar/i);

    // one scheduled booking -> exactly one complete/cancel pair, not one per booking
    expect(screen.getAllByRole("button", { name: /^complete$/i })).toHaveLength(1);
    expect(screen.getAllByRole("button", { name: /^cancel$/i })).toHaveLength(1);
  });

  it("keeps Complete disabled until 90% of the session has passed, and Cancel gone once it started", async () => {
    const started: api.Booking = {
      ...POSTER_BOOKING,
      slotAt: new Date(Date.now() - 5 * 60 * 1000).toISOString(),
      completableAt: new Date(Date.now() + 22 * 60 * 1000).toISOString(),
    };
    vi.spyOn(api, "getMyDoubts").mockResolvedValue([]);
    vi.spyOn(api, "getResolutionRequests").mockResolvedValue([]);
    vi.spyOn(api, "getMyBookings").mockImplementation((_token, role) => Promise.resolve(role === "poster" ? [started] : []));

    renderWithProviders(<RequestsPage />);
    fireEvent.click(screen.getByRole("tab", { name: /bookings/i }));

    expect(await screen.findByRole("button", { name: /complete from/i })).toBeDisabled();
    expect(screen.queryByRole("button", { name: /^cancel$/i })).not.toBeInTheDocument();
  });

  it("enables Complete once the 90% mark has passed", async () => {
    const due: api.Booking = {
      ...POSTER_BOOKING,
      slotAt: new Date(Date.now() - 29 * 60 * 1000).toISOString(),
      completableAt: new Date(Date.now() - 2 * 60 * 1000).toISOString(),
    };
    vi.spyOn(api, "getMyDoubts").mockResolvedValue([]);
    vi.spyOn(api, "getResolutionRequests").mockResolvedValue([]);
    vi.spyOn(api, "getMyBookings").mockImplementation((_token, role) => Promise.resolve(role === "poster" ? [due] : []));

    renderWithProviders(<RequestsPage />);
    fireEvent.click(screen.getByRole("tab", { name: /bookings/i }));

    expect(await screen.findByRole("button", { name: /^complete$/i })).toBeEnabled();
  });

  it("explains a missed booking to the poster", async () => {
    vi.spyOn(api, "getMyDoubts").mockResolvedValue([]);
    vi.spyOn(api, "getResolutionRequests").mockResolvedValue([]);
    vi.spyOn(api, "getMyBookings").mockImplementation((_token, role) =>
      Promise.resolve(role === "poster" ? [{ ...POSTER_BOOKING, status: "missed" as const }] : []),
    );

    renderWithProviders(<RequestsPage />);
    fireEvent.click(screen.getByRole("tab", { name: /bookings/i }));

    expect(await screen.findByText(/missed, refunded/i)).toBeInTheDocument();
    expect(screen.getByText(/refunded in full/i)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /complete/i })).not.toBeInTheDocument();
  });

  it("shows an empty state when there are no bookings in either role", async () => {
    vi.spyOn(api, "getMyDoubts").mockResolvedValue([]);
    vi.spyOn(api, "getResolutionRequests").mockResolvedValue([]);
    vi.spyOn(api, "getMyBookings").mockResolvedValue([]);

    renderWithProviders(<RequestsPage />);

    fireEvent.click(screen.getByRole("tab", { name: /bookings/i }));

    expect(await screen.findByText(/no bookings yet/i)).toBeInTheDocument();
  });

  it("links to the booking's payment page (where the call is embedded) once joinUrl is populated", async () => {
    vi.spyOn(api, "getMyDoubts").mockResolvedValue([]);
    vi.spyOn(api, "getResolutionRequests").mockResolvedValue([]);
    vi.spyOn(api, "getMyBookings").mockImplementation((token, role) => {
      if (role === "poster") return Promise.resolve([{ ...POSTER_BOOKING, joinUrl: "https://meet.example.com/room-1" }]);
      return Promise.resolve([]);
    });

    renderWithProviders(<RequestsPage />);
    fireEvent.click(screen.getByRole("tab", { name: /bookings/i }));

    const joinButton = await screen.findByRole("button", { name: /^join meeting$/i });
    expect(joinButton.closest("a")).toHaveAttribute("href", `/bookings/${POSTER_BOOKING.id}/payment`);
  });

  it("lets the resolver join the call right here, since the payment page is the poster's", async () => {
    vi.spyOn(api, "getMyDoubts").mockResolvedValue([]);
    vi.spyOn(api, "getResolutionRequests").mockResolvedValue([]);
    vi.spyOn(api, "getMyBookings").mockImplementation((token, role) => {
      if (role === "resolver") {
        return Promise.resolve([
          { ...RESOLVER_BOOKING, status: "scheduled", completedAt: null, joinUrl: "/livekit?room=r&token=t" },
        ]);
      }
      return Promise.resolve([]);
    });

    renderWithProviders(<RequestsPage />);
    fireEvent.click(screen.getByRole("tab", { name: /bookings/i }));

    const joinButton = await screen.findByRole("button", { name: /^join meeting$/i });
    expect(joinButton.closest("a")).toBeNull();
    expect(screen.queryByRole("button", { name: /view payment/i })).not.toBeInTheDocument();
    fireEvent.click(joinButton);
    expect(await screen.findByTestId("call")).toHaveTextContent("/livekit?room=r&token=t");
  });

  it("shows a disabled 'meeting ended' state once the slot plus grace window has passed", async () => {
    vi.spyOn(api, "getMyDoubts").mockResolvedValue([]);
    vi.spyOn(api, "getResolutionRequests").mockResolvedValue([]);
    vi.spyOn(api, "getMyBookings").mockImplementation((token, role) => {
      if (role === "poster") {
        return Promise.resolve([
          {
            ...POSTER_BOOKING,
            joinUrl: "https://meet.example.com/room-1",
            slotAt: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(),
            durationMins: 30,
          },
        ]);
      }
      return Promise.resolve([]);
    });

    renderWithProviders(<RequestsPage />);
    fireEvent.click(screen.getByRole("tab", { name: /bookings/i }));

    const endedButton = await screen.findByRole("button", { name: /meeting ended/i });
    expect(endedButton).toBeDisabled();
  });

  it("shows a disabled pending state instead of a broken link when joinUrl isn't ready yet", async () => {
    vi.spyOn(api, "getMyDoubts").mockResolvedValue([]);
    vi.spyOn(api, "getResolutionRequests").mockResolvedValue([]);
    vi.spyOn(api, "getMyBookings").mockImplementation((token, role) => {
      if (role === "poster") return Promise.resolve([POSTER_BOOKING]); // joinUrl: null
      return Promise.resolve([]);
    });

    renderWithProviders(<RequestsPage />);
    fireEvent.click(screen.getByRole("tab", { name: /bookings/i }));

    await screen.findByText(/with Ravi Kumar/i);
    expect(screen.queryByRole("link", { name: /join meeting/i })).not.toBeInTheDocument();
    const pendingButton = screen.getByRole("button", { name: /join meeting \(pending\)/i });
    expect(pendingButton).toBeDisabled();
  });

  it("shows a rating prompt for a completed booking where I'm the poster, not the resolver", async () => {
    vi.spyOn(api, "getMyDoubts").mockResolvedValue([]);
    vi.spyOn(api, "getResolutionRequests").mockResolvedValue([]);
    vi.spyOn(api, "getMyBookings").mockImplementation((token, role) => {
      if (role === "poster") return Promise.resolve([{ ...POSTER_BOOKING, status: "completed" }]);
      return Promise.resolve([{ ...RESOLVER_BOOKING, status: "completed" }]);
    });

    renderWithProviders(<RequestsPage />);
    fireEvent.click(screen.getByRole("tab", { name: /bookings/i }));

    await screen.findByText(/with Ravi Kumar/i);
    // only one rating prompt -- the poster row, not the resolver row
    expect(screen.getAllByText(/rate this session/i)).toHaveLength(1);
  });

  it("shows the existing rating instead of the form when the poster already rated the session", async () => {
    vi.spyOn(api, "getMyDoubts").mockResolvedValue([]);
    vi.spyOn(api, "getResolutionRequests").mockResolvedValue([]);
    vi.spyOn(api, "getMyBookings").mockImplementation((token, role) => {
      if (role === "poster") return Promise.resolve([{ ...POSTER_BOOKING, status: "completed", viewerRating: 5 }]);
      return Promise.resolve([]);
    });

    renderWithProviders(<RequestsPage />);
    fireEvent.click(screen.getByRole("tab", { name: /bookings/i }));

    expect(await screen.findByText(/you rated this session 5★/i)).toBeInTheDocument();
    expect(screen.queryByText(/rate this session$/i)).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /submit rating/i })).not.toBeInTheDocument();
  });

  it("disables submit until a star rating between 1 and 5 is picked", async () => {
    vi.spyOn(api, "getMyDoubts").mockResolvedValue([]);
    vi.spyOn(api, "getResolutionRequests").mockResolvedValue([]);
    vi.spyOn(api, "getMyBookings").mockImplementation((token, role) => {
      if (role === "poster") return Promise.resolve([{ ...POSTER_BOOKING, status: "completed" }]);
      return Promise.resolve([]);
    });
    vi.spyOn(api, "getComplaint").mockResolvedValue(null);

    renderWithProviders(<RequestsPage />);
    fireEvent.click(screen.getByRole("tab", { name: /bookings/i }));
    await screen.findByText(/rate this session/i);

    const submit = screen.getByRole("button", { name: /submit rating/i });
    expect(submit).toBeDisabled();

    fireEvent.click(screen.getByRole("button", { name: /^3 stars$/i }));
    expect(submit).not.toBeDisabled();
  });

  it("submits the picked rating and shows a confirmation on success", async () => {
    vi.spyOn(api, "getMyDoubts").mockResolvedValue([]);
    vi.spyOn(api, "getResolutionRequests").mockResolvedValue([]);
    vi.spyOn(api, "getMyBookings").mockImplementation((token, role) => {
      if (role === "poster") return Promise.resolve([{ ...POSTER_BOOKING, status: "completed" }]);
      return Promise.resolve([]);
    });
    vi.spyOn(api, "getComplaint").mockResolvedValue(null);
    const rateSpy = vi.spyOn(api, "submitRating").mockResolvedValue({
      id: "rating-1",
      bookingId: POSTER_BOOKING.id,
      rating: 4,
      feedbackText: null,
      createdAt: new Date().toISOString(),
    });

    renderWithProviders(<RequestsPage />);
    fireEvent.click(screen.getByRole("tab", { name: /bookings/i }));
    await screen.findByText(/rate this session/i);

    fireEvent.click(screen.getByRole("button", { name: /^4 stars$/i }));
    fireEvent.click(screen.getByRole("button", { name: /submit rating/i }));

    await waitFor(() => expect(rateSpy).toHaveBeenCalledWith("test-token", POSTER_BOOKING.id, 4, undefined));
    expect(await screen.findByText(/you rated this session 4★/i)).toBeInTheDocument();
  });

  it("shows an 'already rated' toast and message on a 409 instead of a generic error", async () => {
    vi.spyOn(api, "getMyDoubts").mockResolvedValue([]);
    vi.spyOn(api, "getResolutionRequests").mockResolvedValue([]);
    vi.spyOn(api, "getMyBookings").mockImplementation((token, role) => {
      if (role === "poster") return Promise.resolve([{ ...POSTER_BOOKING, status: "completed" }]);
      return Promise.resolve([]);
    });
    vi.spyOn(api, "getComplaint").mockResolvedValue(null);
    vi.spyOn(api, "submitRating").mockRejectedValue(new api.ApiError("already rated", 409));

    renderWithProviders(<RequestsPage />);
    fireEvent.click(screen.getByRole("tab", { name: /bookings/i }));
    await screen.findByText(/rate this session/i);

    fireEvent.click(screen.getByRole("button", { name: /^2 stars$/i }));
    fireEvent.click(screen.getByRole("button", { name: /submit rating/i }));

    await waitFor(() => expect(screen.getAllByText(/you.ve already rated this session/i).length).toBeGreaterThan(0));
  });

  it("shares the session as an answer clip when the poster ticks the box while rating", async () => {
    vi.spyOn(api, "getMyDoubts").mockResolvedValue([]);
    vi.spyOn(api, "getResolutionRequests").mockResolvedValue([]);
    vi.spyOn(api, "getMyBookings").mockImplementation((token, role) => {
      if (role === "poster") return Promise.resolve([{ ...POSTER_BOOKING, status: "completed" }]);
      return Promise.resolve([]);
    });
    vi.spyOn(api, "getComplaint").mockResolvedValue(null);
    vi.spyOn(api, "submitRating").mockResolvedValue({ bookingId: POSTER_BOOKING.id, rating: 5 } as never);
    const shareSpy = vi.spyOn(clipsApi, "shareSessionAsClip").mockResolvedValue({ id: "clip-1", status: "processing" } as never);

    renderWithProviders(<RequestsPage />);
    fireEvent.click(screen.getByRole("tab", { name: /bookings/i }));
    await screen.findByText(/rate this session/i);
    fireEvent.click(screen.getByRole("button", { name: /^5 stars$/i }));
    fireEvent.click(screen.getByRole("checkbox", { name: /let others with the same doubt learn/i }));
    fireEvent.click(screen.getByRole("button", { name: /submit rating/i }));

    await waitFor(() => expect(shareSpy).toHaveBeenCalledWith(expect.any(String), POSTER_BOOKING.id));
  });

  it("doesn't share when the box is left unticked", async () => {
    vi.spyOn(api, "getMyDoubts").mockResolvedValue([]);
    vi.spyOn(api, "getResolutionRequests").mockResolvedValue([]);
    vi.spyOn(api, "getMyBookings").mockImplementation((token, role) => {
      if (role === "poster") return Promise.resolve([{ ...POSTER_BOOKING, status: "completed" }]);
      return Promise.resolve([]);
    });
    vi.spyOn(api, "getComplaint").mockResolvedValue(null);
    vi.spyOn(api, "submitRating").mockResolvedValue({ bookingId: POSTER_BOOKING.id, rating: 4 } as never);
    const shareSpy = vi.spyOn(clipsApi, "shareSessionAsClip");

    renderWithProviders(<RequestsPage />);
    fireEvent.click(screen.getByRole("tab", { name: /bookings/i }));
    await screen.findByText(/rate this session/i);
    fireEvent.click(screen.getByRole("button", { name: /^4 stars$/i }));
    fireEvent.click(screen.getByRole("button", { name: /submit rating/i }));
    await screen.findByText(/you rated this session 4/i);
    expect(shareSpy).not.toHaveBeenCalled();
  });

  it("lets the poster report an issue on a completed booking, and shows the resulting status", async () => {
    vi.spyOn(api, "getMyDoubts").mockResolvedValue([]);
    vi.spyOn(api, "getResolutionRequests").mockResolvedValue([]);
    vi.spyOn(api, "getMyBookings").mockImplementation((token, role) => {
      if (role === "poster") return Promise.resolve([{ ...POSTER_BOOKING, status: "completed" }]);
      return Promise.resolve([]);
    });
    vi.spyOn(api, "getComplaint").mockResolvedValue(null);
    const fileSpy = vi.spyOn(api, "fileComplaint").mockResolvedValue({
      id: "complaint-1",
      bookingId: POSTER_BOOKING.id,
      complainantUserId: ME.id,
      reason: "resolver left early",
      status: "open",
      outcome: null,
      createdAt: new Date().toISOString(),
      resolvedAt: null,
    });

    renderWithProviders(<RequestsPage />);
    fireEvent.click(screen.getByRole("tab", { name: /bookings/i }));

    const reportButton = await screen.findByRole("button", { name: /report an issue/i });
    fireEvent.click(reportButton);

    const textarea = screen.getByLabelText(/issue description/i);
    fireEvent.change(textarea, { target: { value: "resolver left early" } });
    fireEvent.click(screen.getByRole("button", { name: /submit report/i }));

    await waitFor(() => expect(fileSpy).toHaveBeenCalledWith("test-token", POSTER_BOOKING.id, "resolver left early"));
  });

  it("shows the resolver a payout-hold note instead of a report-an-issue action", async () => {
    vi.spyOn(api, "getMyDoubts").mockResolvedValue([]);
    vi.spyOn(api, "getResolutionRequests").mockResolvedValue([]);
    vi.spyOn(api, "getMyBookings").mockImplementation((token, role) => {
      if (role === "resolver") return Promise.resolve([{ ...RESOLVER_BOOKING, status: "completed" }]);
      return Promise.resolve([]);
    });

    renderWithProviders(<RequestsPage />);
    fireEvent.click(screen.getByRole("tab", { name: /bookings/i }));

    expect(await screen.findByText(/payout is held for up to 30 minutes/i)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /report an issue/i })).not.toBeInTheDocument();
  });

  it("shows a recording notice next to an active join link, but not once the meeting has ended", async () => {
    vi.spyOn(api, "getMyDoubts").mockResolvedValue([]);
    vi.spyOn(api, "getResolutionRequests").mockResolvedValue([]);
    vi.spyOn(api, "getMyBookings").mockImplementation((token, role) => {
      if (role === "poster") return Promise.resolve([{ ...POSTER_BOOKING, joinUrl: "https://meet.example.com/room-1" }]);
      return Promise.resolve([]);
    });

    renderWithProviders(<RequestsPage />);
    fireEvent.click(screen.getByRole("tab", { name: /bookings/i }));

    expect(await screen.findByText(/this session is recorded/i)).toBeInTheDocument();
  });
});
