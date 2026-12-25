import { describe, expect, it, vi, beforeEach } from "vitest";
import { screen, fireEvent, waitFor } from "@testing-library/react";
import AdminDashboardPage from "./page";
import { renderWithProviders } from "@/test-utils";
import * as api from "@/lib/api";
import { saveToken } from "@/lib/auth";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}));

const USER: api.AdminUser = {
  id: "user-1",
  email: "student@example.com",
  phone: null,
  name: "Student One",
  photoUrl: null,
  bio: null,
  aiNotesAndTranscriptsEnabled: false,
  blockedAt: null,
  createdAt: new Date().toISOString(),
};

const COMPLAINT: api.Complaint = {
  id: "complaint-1",
  bookingId: "booking-1",
  complainantUserId: "poster-1",
  reason: "resolver left after 2 minutes",
  status: "open",
  outcome: null,
  createdAt: new Date().toISOString(),
  resolvedAt: null,
};

function goTo(sectionLabel: string) {
  fireEvent.click(screen.getByRole("tab", { name: new RegExp(`^${sectionLabel}`, "i") }));
}

describe("AdminDashboardPage", () => {
  beforeEach(() => {
    window.localStorage.clear();
    saveToken("admin-test-token");
    vi.spyOn(api, "getAdminComplaints").mockResolvedValue([]);
    vi.spyOn(api, "getAuditLog").mockResolvedValue([]);
    vi.spyOn(api, "getAdminAiNotes").mockResolvedValue([]);
    vi.spyOn(api, "getExpertiseOptions").mockResolvedValue([]);
    vi.spyOn(api, "getAdminRevenue").mockResolvedValue([]);
    vi.spyOn(api, "getAdminPayouts").mockResolvedValue([]);
    vi.spyOn(api, "getAdminDoubts").mockResolvedValue([]);
    vi.spyOn(api, "getAdminResolverLeaderboard").mockResolvedValue([]);
    vi.spyOn(api, "getAdminLogLevels").mockResolvedValue([]);
  });

  it("shows the overview section by default", async () => {
    renderWithProviders(<AdminDashboardPage />);
    expect(await screen.findByRole("heading", { name: /overview/i })).toBeInTheDocument();
  });

  it("navigates to Users and can block a user", async () => {
    vi.spyOn(api, "getAdminUsers").mockResolvedValue([USER]);
    const blockSpy = vi.spyOn(api, "blockAdminUser").mockResolvedValue({ ...USER, blockedAt: new Date().toISOString() });

    renderWithProviders(<AdminDashboardPage />);
    goTo("Users");

    expect(await screen.findByText("Student One")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /^block$/i }));
    fireEvent.click(screen.getByRole("button", { name: /^block user$/i }));

    await waitFor(() => expect(blockSpy).toHaveBeenCalledWith("admin-test-token", "student@example.com"));
  });

  it("navigates to Complaints and can dismiss an open complaint", async () => {
    vi.spyOn(api, "getAdminComplaints").mockResolvedValue([COMPLAINT]);
    const resolveSpy = vi.spyOn(api, "resolveAdminComplaint").mockResolvedValue({
      ...COMPLAINT,
      status: "resolved",
      outcome: "dismissed",
    });

    renderWithProviders(<AdminDashboardPage />);
    goTo("Complaints");

    expect(await screen.findByText(/resolver left after 2 minutes/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /^resolve$/i }));

    const select = screen.getByDisplayValue(/uphold, refund poster/i);
    fireEvent.change(select, { target: { value: "dismissed" } });
    fireEvent.click(screen.getByRole("button", { name: /confirm outcome/i }));

    await waitFor(() => expect(resolveSpy).toHaveBeenCalledWith("admin-test-token", "complaint-1", "dismissed"));
  });

  it("plays each person's recording inline when the admin pulls a complaint's recording", async () => {
    vi.spyOn(api, "getAdminComplaints").mockResolvedValue([COMPLAINT]);
    vi.spyOn(api, "getAdminUsers").mockResolvedValue([]);
    vi.spyOn(api, "getAdminComplaintRecording").mockResolvedValue({
      url: "/unblur-recordings/a.ogg?sig=1",
      tracks: [
        { userId: "poster-1", startedAt: new Date().toISOString(), url: "/unblur-recordings/a.ogg?sig=1" },
        { userId: "resolver-1", startedAt: new Date().toISOString(), url: "/unblur-recordings/b.ogg?sig=2" },
      ],
    });

    const { container } = renderWithProviders(<AdminDashboardPage />);
    goTo("Complaints");
    fireEvent.click(await screen.findByRole("button", { name: /pull the recording/i }));

    await waitFor(() => expect(container.querySelectorAll("audio")).toHaveLength(2));
    expect(container.querySelector("audio")?.getAttribute("src")).toBe("/unblur-recordings/a.ogg?sig=1");
  });

  it("offers a refund only while a complaint is still open", async () => {
    vi.spyOn(api, "getAdminComplaints").mockImplementation(async (_token, status) =>
      status === "resolved" ? [{ ...COMPLAINT, status: "resolved", outcome: "upheld" }] : [COMPLAINT],
    );

    renderWithProviders(<AdminDashboardPage />);
    goTo("Complaints");
    expect(await screen.findByRole("button", { name: /refund poster/i })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("tab", { name: /^resolved/i }));
    expect(await screen.findByText(/resolved — upheld/i)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /refund poster/i })).not.toBeInTheDocument();
  });

  it("sends a custom notification from Communications", async () => {
    const sendSpy = vi.spyOn(api, "sendAdminNotification").mockResolvedValue({
      id: "notif-1",
      type: "admin_message",
      referenceType: "admin",
      referenceId: "user-2",
      title: "Heads up",
      body: "",
      readAt: null,
      createdAt: new Date().toISOString(),
    });
    vi.spyOn(api, "searchUsers").mockResolvedValue([
      { id: "user-2", username: "asha-tutor", name: "Asha Rao", photoUrl: null },
    ]);

    renderWithProviders(<AdminDashboardPage />);
    goTo("Communications");

    fireEvent.change(screen.getByPlaceholderText(/search by username or name/i), { target: { value: "asha" } });
    fireEvent.click(await screen.findByText("@asha-tutor"));
    fireEvent.change(screen.getByPlaceholderText(/notification title/i), { target: { value: "Heads up" } });
    fireEvent.click(screen.getByRole("button", { name: /send notification/i }));

    await waitFor(() => expect(sendSpy).toHaveBeenCalledWith("admin-test-token", "user-2", "Heads up", undefined));
  });

  it("navigates to Communications' AI notes tab and can retry a failed delivery", async () => {
    vi.spyOn(api, "getAdminAiNotes").mockResolvedValue([
      {
        id: "delivery-1",
        userId: "user-1",
        referenceType: "booking",
        referenceId: "aaaaaaaa-1111-1111-1111-111111111111",
        transcriptText: null,
        notesText: null,
        status: "failed",
        sentAt: null,
        createdAt: new Date().toISOString(),
      },
    ]);
    const retrySpy = vi.spyOn(api, "retryAdminAiNotes").mockResolvedValue({ deliveryId: "delivery-1" });

    renderWithProviders(<AdminDashboardPage />);
    goTo("Communications");
    fireEvent.click(screen.getByRole("tab", { name: /ai notes retries/i }));

    expect(await screen.findByText(/aaaaaaaa/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /retry/i }));

    await waitFor(() => expect(retrySpy).toHaveBeenCalledWith("admin-test-token", "delivery-1"));
  });

  it("shows the real revenue dashboard, not a locked placeholder", async () => {
    vi.spyOn(api, "getAdminRevenue").mockResolvedValue([
      { day: "2026-08-01", type: "resolution", totalFeeCents: 5000, count: 3 },
    ]);
    renderWithProviders(<AdminDashboardPage />);
    goTo("Revenue dashboard");
    expect(await screen.findByText("1:1 session")).toBeInTheDocument();
  });

  it("shows the real doubts admin view", async () => {
    vi.spyOn(api, "getAdminDoubts").mockResolvedValue([
      {
        id: "doubt-1",
        authorUserId: "user-1",
        title: "Stuck on integration by parts",
        description: "Can't pick u and dv",
        expertiseLevelIds: [],
        status: "open",
        matchType: "exact",
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        resolvedAt: null,
      },
    ]);
    renderWithProviders(<AdminDashboardPage />);
    goTo("Doubts");
    expect(await screen.findByText(/stuck on integration by parts/i)).toBeInTheDocument();
  });

  it("lets an admin change a service's log level", async () => {
    vi.spyOn(api, "getAdminLogLevels").mockResolvedValue([{ service: "doubt-service", level: "info" }]);
    const setSpy = vi.spyOn(api, "setAdminLogLevel").mockResolvedValue({ service: "doubt-service", level: "debug" });

    renderWithProviders(<AdminDashboardPage />);
    goTo("Logging");
    expect(await screen.findByText("doubt-service")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /^debug$/i }));

    await waitFor(() => expect(setSpy).toHaveBeenCalledWith("admin-test-token", "doubt-service", "debug"));
  });

  it("no longer offers the removed moderation-queue or live-ops sections", () => {
    renderWithProviders(<AdminDashboardPage />);
    expect(screen.queryByRole("tab", { name: /moderation queue/i })).not.toBeInTheDocument();
    expect(screen.queryByRole("tab", { name: /live ops/i })).not.toBeInTheDocument();
  });
});
