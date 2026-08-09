import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { screen, fireEvent, waitFor } from "@testing-library/react";
import NewDoubtPage from "./page";
import { renderWithProviders } from "@/test-utils";
import * as api from "@/lib/api";
import { saveToken } from "@/lib/auth";

const pushMock = vi.fn();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: pushMock, replace: vi.fn() }),
}));

const baseUser: api.UserProfile = {
  id: "user-1",
  username: "user-one",
  email: "student@example.com",
  phone: null,
  name: "Ubed",
  photoUrl: null,
  bio: null,
  aiNotesAndTranscriptsEnabled: false,
  createdAt: "2026-01-01T00:00:00.000Z",
};

const options: api.ExpertiseTypeOption[] = [
  {
    id: "type-maths",
    type: "academic",
    name: "Mathematics",
    slug: "mathematics",
    levels: [{ id: "level-eng", name: "Engineering (B.Tech)", slug: "engineering" }],
  },
];

describe("NewDoubtPage", () => {
  beforeEach(() => {
    window.localStorage.clear();
    pushMock.mockClear();
    saveToken("test-token");
    vi.spyOn(api, "getMe").mockResolvedValue(baseUser);
    vi.spyOn(api, "getExpertiseOptions").mockResolvedValue(options);
    vi.spyOn(api, "getSuggestedExpertise").mockResolvedValue([]);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("keeps submit disabled until title and a subject are picked (description is optional)", async () => {
    renderWithProviders(<NewDoubtPage />);

    const submitButton = await screen.findByRole("button", { name: /post doubt/i });
    expect(submitButton).toBeDisabled();

    fireEvent.change(screen.getByLabelText(/title/i), { target: { value: "Help with limits" } });
    expect(submitButton).toBeDisabled();

    const search = screen.getByLabelText(/search expertise/i);
    fireEvent.focus(search);
    fireEvent.change(search, { target: { value: "mathematics" } });
    fireEvent.click(await screen.findByTestId("expertise-result"));

    expect(submitButton).not.toBeDisabled();
  });

  it("does not show an auto-detect option anywhere on the page", async () => {
    renderWithProviders(<NewDoubtPage />);
    await screen.findByRole("button", { name: /post doubt/i });

    expect(screen.queryByText(/figure it out for me/i)).not.toBeInTheDocument();
    expect(screen.queryByRole("checkbox")).not.toBeInTheDocument();
  });

  it("does not fetch suggestions automatically while typing a title", async () => {
    renderWithProviders(<NewDoubtPage />);
    await screen.findByRole("button", { name: /post doubt/i });

    fireEvent.change(screen.getByLabelText(/title/i), { target: { value: "Help with limits" } });

    // give any accidental auto-fetch a moment to fire, then confirm it never did
    await new Promise((r) => setTimeout(r, 50));
    expect(api.getSuggestedExpertise).not.toHaveBeenCalled();
  });

  it("only fetches suggestions when the Auto-suggest button is clicked, and clicking a suggestion selects it", async () => {
    vi.spyOn(api, "getSuggestedExpertise").mockResolvedValue([
      { expertiseLevelId: "level-eng", expertiseTypeId: "type-maths", label: "Mathematics (Engineering (B.Tech))", similarity: 0.92 },
    ]);

    renderWithProviders(<NewDoubtPage />);
    await screen.findByRole("button", { name: /post doubt/i });

    fireEvent.change(screen.getByLabelText(/title/i), { target: { value: "Help with limits" } });
    expect(api.getSuggestedExpertise).not.toHaveBeenCalled();

    fireEvent.click(screen.getByTestId("auto-suggest-button"));

    await waitFor(() => expect(api.getSuggestedExpertise).toHaveBeenCalledWith("test-token", "Help with limits", undefined, 2));

    const suggestion = await screen.findByTestId("expertise-suggestion");
    expect(suggestion).toHaveTextContent(/mathematics/i);

    fireEvent.click(suggestion);

    expect(screen.getByRole("button", { name: /post doubt/i })).not.toBeDisabled();
    expect(screen.queryByTestId("expertise-suggestion")).not.toBeInTheDocument();
  });

  it("disables the Auto-suggest button until the title has a minimum length", async () => {
    renderWithProviders(<NewDoubtPage />);
    await screen.findByRole("button", { name: /post doubt/i });

    expect(await screen.findByTestId("auto-suggest-button")).toBeDisabled();

    fireEvent.change(screen.getByLabelText(/title/i), { target: { value: "Hi" } });
    expect(screen.getByTestId("auto-suggest-button")).toBeDisabled();

    fireEvent.change(screen.getByLabelText(/title/i), { target: { value: "Help with limits" } });
    expect(screen.getByTestId("auto-suggest-button")).not.toBeDisabled();
    expect(api.getSuggestedExpertise).not.toHaveBeenCalled();
  });

  it("still allows finding any subject via full search, not just suggestions", async () => {
    renderWithProviders(<NewDoubtPage />);
    fireEvent.change(await screen.findByLabelText(/title/i), { target: { value: "Help with limits" } });

    const search = screen.getByLabelText(/search expertise/i);
    fireEvent.focus(search);
    fireEvent.change(search, { target: { value: "mathematics" } });

    const result = await screen.findByTestId("expertise-result");
    expect(result).toHaveTextContent(/mathematics/i);
    fireEvent.click(result);

    expect(screen.getByRole("button", { name: /post doubt/i })).not.toBeDisabled();
  });

  it("stays disabled with zero subjects selected even when title and description are filled in", async () => {
    renderWithProviders(<NewDoubtPage />);

    fireEvent.change(await screen.findByLabelText(/title/i), { target: { value: "Help with limits" } });
    fireEvent.change(screen.getByLabelText(/description/i), {
      target: { value: "I don't understand epsilon-delta proofs." },
    });

    expect(screen.getByRole("button", { name: /post doubt/i })).toBeDisabled();
  });

  it("submits the doubt with expertiseLevelIds and navigates to the feed on success", async () => {
    vi.spyOn(api, "createDoubt").mockResolvedValue({
      id: "doubt-1",
      authorUserId: "user-1",
      title: "Help with limits",
      description: "I don't understand epsilon-delta proofs.",
      expertiseLevelIds: ["level-eng"],
      status: "open",
      createdAt: "2026-01-01T00:00:00.000Z",
      updatedAt: "2026-01-01T00:00:00.000Z",
      resolvedAt: null,
      matchType: "exact",
    });

    renderWithProviders(<NewDoubtPage />);

    fireEvent.change(await screen.findByLabelText(/title/i), { target: { value: "Help with limits" } });
    fireEvent.change(screen.getByLabelText(/description/i), {
      target: { value: "I don't understand epsilon-delta proofs." },
    });
    const search = screen.getByLabelText(/search expertise/i);
    fireEvent.focus(search);
    fireEvent.change(search, { target: { value: "mathematics" } });
    fireEvent.click(await screen.findByTestId("expertise-result"));

    fireEvent.click(screen.getByRole("button", { name: /post doubt/i }));

    await waitFor(() =>
      expect(api.createDoubt).toHaveBeenCalledWith("test-token", {
        authorUserId: "user-1",
        title: "Help with limits",
        description: "I don't understand epsilon-delta proofs.",
        expertiseLevelIds: ["level-eng"],
      }),
    );
    await waitFor(() => expect(pushMock).toHaveBeenCalledWith("/feed"));
  });

  it("submits without a description, still passing expertiseLevelIds", async () => {
    vi.spyOn(api, "createDoubt").mockResolvedValue({
      id: "doubt-1",
      authorUserId: "user-1",
      title: "Help with limits",
      description: "",
      expertiseLevelIds: ["level-eng"],
      status: "open",
      createdAt: "2026-01-01T00:00:00.000Z",
      updatedAt: "2026-01-01T00:00:00.000Z",
      resolvedAt: null,
      matchType: "exact",
    });

    renderWithProviders(<NewDoubtPage />);

    fireEvent.change(await screen.findByLabelText(/title/i), { target: { value: "Help with limits" } });
    const search = screen.getByLabelText(/search expertise/i);
    fireEvent.focus(search);
    fireEvent.change(search, { target: { value: "mathematics" } });
    fireEvent.click(await screen.findByTestId("expertise-result"));

    fireEvent.click(screen.getByRole("button", { name: /post doubt/i }));

    await waitFor(() =>
      expect(api.createDoubt).toHaveBeenCalledWith("test-token", {
        authorUserId: "user-1",
        title: "Help with limits",
        description: undefined,
        expertiseLevelIds: ["level-eng"],
      }),
    );
  });

  it("shows an error toast and does not navigate when the mutation fails", async () => {
    vi.spyOn(api, "createDoubt").mockRejectedValue(new Error("server exploded"));

    renderWithProviders(<NewDoubtPage />);

    fireEvent.change(await screen.findByLabelText(/title/i), { target: { value: "Help with limits" } });
    fireEvent.change(screen.getByLabelText(/description/i), {
      target: { value: "I don't understand epsilon-delta proofs." },
    });
    const search = screen.getByLabelText(/search expertise/i);
    fireEvent.focus(search);
    fireEvent.change(search, { target: { value: "mathematics" } });
    fireEvent.click(await screen.findByTestId("expertise-result"));

    fireEvent.click(screen.getByRole("button", { name: /post doubt/i }));

    expect(await screen.findByText(/server exploded/i)).toBeInTheDocument();
    expect(pushMock).not.toHaveBeenCalled();
  });
});
