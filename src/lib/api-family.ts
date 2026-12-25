import { request } from "@/lib/api";

export interface PersonSummary {
  id: string;
  username: string;
  name: string | null;
  photoUrl: string | null;
}

export interface FamilyLink {
  id: string;
  parentUserId: string;
  childUserId: string;
  shareNotes: boolean;
  monthlyLimitCents: number | null;
  createdAt: string;
  parent: PersonSummary | null;
  child: PersonSummary | null;
}

export interface ChildSession {
  id: string;
  scheduledAt: string;
  durationMins: number;
  amountCents: number;
  paymentMethod: "money" | "credits";
  status: string;
  resolverUserId: string;
  resolverName: string | null;
  doubtTitle: string | null;
}

export interface ChildOverview {
  link: FamilyLink;
  // each part is null when its service couldn't be reached; the rest still shows
  sessions: ChildSession[] | null;
  spend: { monthCents: number; limitCents: number | null } | null;
  notes: { id: string; referenceType: string; sentAt: string | null; summary: string | null }[] | null;
  notesShared: boolean;
}

const auth = (token: string) => ({ Authorization: `Bearer ${token}` });

// learner side
export function createParentInvite(token: string) {
  return request<{ code: string; expiresAt: string }>("/users/me/parent-invite", { method: "POST", headers: auth(token) });
}
export function getMyParents(token: string) {
  return request<FamilyLink[]>("/users/me/parents", { headers: auth(token) });
}
export function setShareNotes(token: string, linkId: string, shareNotes: boolean) {
  return request<FamilyLink>(`/users/me/parents/${linkId}`, { method: "PATCH", headers: auth(token), body: JSON.stringify({ shareNotes }) });
}
export function removeParent(token: string, linkId: string) {
  return request<{ removed: true }>(`/users/me/parents/${linkId}`, { method: "DELETE", headers: auth(token) });
}

// parent side
export function linkChild(token: string, code: string) {
  return request<FamilyLink>("/users/me/children", { method: "POST", headers: auth(token), body: JSON.stringify({ code }) });
}
export function getMyChildren(token: string) {
  return request<FamilyLink[]>("/users/me/children", { headers: auth(token) });
}
export function getChildOverview(token: string, linkId: string) {
  return request<ChildOverview>(`/users/me/children/${linkId}/overview`, { headers: auth(token) });
}
export function setMonthlyLimit(token: string, linkId: string, monthlyLimitCents: number | null) {
  return request<FamilyLink>(`/users/me/children/${linkId}`, { method: "PATCH", headers: auth(token), body: JSON.stringify({ monthlyLimitCents }) });
}
export function removeChild(token: string, linkId: string) {
  return request<{ removed: true }>(`/users/me/children/${linkId}`, { method: "DELETE", headers: auth(token) });
}
