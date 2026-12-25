import { describe, expect, it, beforeEach } from "vitest";
import { clearToken, getToken, isAdminToken, saveToken } from "./auth";

describe("token storage", () => {
  beforeEach(() => window.localStorage.clear());

  it("returns null when nothing is stored", () => {
    expect(getToken()).toBeNull();
  });

  it("saves and reads back a token", () => {
    saveToken("abc123");
    expect(getToken()).toBe("abc123");
  });

  it("clears a stored token", () => {
    saveToken("abc123");
    clearToken();
    expect(getToken()).toBeNull();
  });
});

describe("isAdminToken", () => {
  const token = (payload: object) => `h.${btoa(JSON.stringify(payload)).replace(/=+$/, "")}.s`;
  it("tells admin accounts from users by the role claim", () => {
    expect(isAdminToken(token({ sub: "a", role: "admin" }))).toBe(true);
    expect(isAdminToken(token({ sub: "a", role: "superadmin" }))).toBe(true);
    expect(isAdminToken(token({ sub: "u" }))).toBe(false);
    expect(isAdminToken("not-a-jwt")).toBe(false);
  });
});
