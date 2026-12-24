import { describe, expect, it, vi, beforeEach } from "vitest";
import { act } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { hydrateRoot } from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AuthProvider } from "@/lib/auth-context";
import { ToastProvider } from "@/components/ui/Toast";
import { I18nProvider } from "@/lib/i18n/context";
import * as api from "@/lib/api";
import { saveToken } from "@/lib/auth";
import OnboardingPage from "./page";

const replaceMock = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: replaceMock, push: vi.fn() }),
  usePathname: () => "/onboarding",
}));

function tree() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return (
    <QueryClientProvider client={client}>
      <I18nProvider>
        <AuthProvider>
          <ToastProvider>
            <OnboardingPage />
          </ToastProvider>
        </AuthProvider>
      </I18nProvider>
    </QueryClientProvider>
  );
}

describe("OnboardingPage auth guard", () => {
  beforeEach(() => {
    window.localStorage.clear();
    replaceMock.mockClear();
    vi.spyOn(api, "getMe").mockResolvedValue({
      id: "user-1",
      username: "asha",
      email: null,
      phone: "9876543210",
      name: null,
      photoUrl: null,
      bio: null,
      aiNotesAndTranscriptsEnabled: true,
      createdAt: new Date().toISOString(),
    });
  });

  async function hydrate() {
    // server markup is rendered without localStorage, like a real page load
    const container = document.createElement("div");
    container.innerHTML = renderToString(tree());
    document.body.appendChild(container);
    await act(async () => {
      hydrateRoot(container, tree());
    });
  }

  it("keeps a logged-in user on the page after a reload", async () => {
    saveToken("test-token");
    await hydrate();
    expect(replaceMock).not.toHaveBeenCalledWith("/login");
  });

  it("sends a logged-out user to /login", async () => {
    await hydrate();
    expect(replaceMock).toHaveBeenCalledWith("/login");
  });
});
