import { describe, expect, it, vi, beforeEach } from "vitest";
import { screen, fireEvent } from "@testing-library/react";
import SeminarDetailPage from "./page";
import { renderWithProviders } from "@/test-utils";
import * as api from "@/lib/api";
import { saveToken } from "@/lib/auth";

vi.mock("@/components/VideoCallEmbed", () => ({
  VideoCallEmbed: ({ joinUrl }: { joinUrl: string }) => <div data-testid="call">{joinUrl}</div>,
}));

vi.mock("next/navigation", () => ({
  usePathname: () => "/seminars/sem-1",
  useParams: () => ({ id: "sem-1" }),
}));

const ME: api.UserProfile = {
  id: "host-1",
  username: "host",
  email: null,
  phone: null,
  name: "Host",
  photoUrl: null,
  bio: null,
  aiNotesAndTranscriptsEnabled: false,
  createdAt: new Date().toISOString(),
} as unknown as api.UserProfile;

const SEMINAR: api.Seminar = {
  id: "sem-1",
  hostUserId: "host-1",
  title: "Integration by parts",
  description: null,
  scheduledAt: new Date(Date.now() + 3600_000).toISOString(),
  durationMins: 30,
  entryFeeCents: 500,
  hasRoom: true,
  status: "scheduled",
  createdAt: new Date().toISOString(),
};

describe("SeminarDetailPage", () => {
  beforeEach(() => {
    window.localStorage.clear();
    saveToken("test-token");
    vi.spyOn(api, "getMe").mockResolvedValue(ME);
  });

  it("asks the server for the user's own link every time, even once a room exists", async () => {
    vi.spyOn(api, "getSeminar").mockResolvedValue(SEMINAR);
    const joinSpy = vi.spyOn(api, "getSeminarJoinUrl").mockResolvedValue({ joinUrl: "/livekit?room=r&token=mine" });

    renderWithProviders(<SeminarDetailPage />);
    fireEvent.click(await screen.findByRole("button", { name: /join meeting/i }));

    expect(await screen.findByTestId("call")).toHaveTextContent("token=mine");
    expect(joinSpy).toHaveBeenCalledWith("test-token", "sem-1");
  });

  it("shows an attendee as registered after a reload, without the register button", async () => {
    vi.spyOn(api, "getMe").mockResolvedValue({ ...ME, id: "attendee-1" });
    vi.spyOn(api, "getSeminar").mockResolvedValue({ ...SEMINAR, viewerRegistered: true });

    renderWithProviders(<SeminarDetailPage />);

    expect(await screen.findByText(/you're registered/i)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /register/i })).not.toBeInTheDocument();
  });

  it("keeps the join button for a registrant once the seminar is live", async () => {
    vi.spyOn(api, "getMe").mockResolvedValue({ ...ME, id: "attendee-1" });
    vi.spyOn(api, "getSeminar").mockResolvedValue({ ...SEMINAR, status: "live", viewerRegistered: true });

    renderWithProviders(<SeminarDetailPage />);

    expect(await screen.findByRole("button", { name: /join meeting/i })).toBeInTheDocument();
    expect(screen.queryByText(/already started/i)).not.toBeInTheDocument();
  });

  it("tells someone who didn't register that a live seminar has started, with no join button", async () => {
    vi.spyOn(api, "getMe").mockResolvedValue({ ...ME, id: "stranger-1" });
    vi.spyOn(api, "getSeminar").mockResolvedValue({ ...SEMINAR, status: "live" });

    renderWithProviders(<SeminarDetailPage />);

    expect(await screen.findByText(/this seminar has already started/i)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /join meeting/i })).not.toBeInTheDocument();
  });

  it("shows a finished seminar as ended, pointing the host at AI notes", async () => {
    vi.spyOn(api, "getSeminar").mockResolvedValue({ ...SEMINAR, status: "completed" });

    renderWithProviders(<SeminarDetailPage />);

    expect(await screen.findByText(/this seminar has ended/i)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /go to ai notes/i })).toHaveAttribute("href", "/ai-notes");
    expect(screen.queryByRole("button", { name: /join meeting/i })).not.toBeInTheDocument();
  });
});
