import type { AgeGroup, Persona } from "@/lib/looks";
const API_BASE = process.env.NEXT_PUBLIC_API_BASE_URL ?? "";

// carries the HTTP status alongside the message so callers can branch on e.g. 409 without re-parsing
export class ApiError extends Error {
  status: number;
  // a machine-readable reason some services add (e.g. "parent_limit", "insufficient_credits")
  code?: string;

  constructor(message: string, status: number, code?: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
  }
}

// shared by the per-feature API modules (api-clips.ts, api-family.ts, ...)
export async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
  });

  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new ApiError(body.error ?? `request to ${path} failed with status ${res.status}`, res.status, body.code);
  }
  return body as T;
}

export function sendOtp(identifier: string) {
  return request<{ sent: boolean; otp?: string }>("/auth/otp/send", {
    method: "POST",
    body: JSON.stringify({ identifier }),
  });
}

export function verifyOtp(identifier: string, otp: string) {
  return request<{ token: string; isNewUser: boolean }>("/auth/otp/verify", {
    method: "POST",
    body: JSON.stringify({ identifier, otp }),
  });
}

export function loginWithPassword(identifier: string, password: string) {
  return request<{ token: string; mustResetPassword: boolean; isAdmin?: boolean }>("/auth/password/login", {
    method: "POST",
    body: JSON.stringify({ identifier, password }),
  });
}

export function changePassword(token: string, newPassword: string, currentPassword?: string) {
  return request<{ ok: boolean }>("/users/me/password", {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
    body: JSON.stringify({ currentPassword, newPassword }),
  });
}

export interface UserProfile {
  id: string;
  username: string;
  email: string | null;
  phone: string | null;
  name: string | null;
  photoUrl: string | null;
  bio: string | null;
  aiNotesAndTranscriptsEnabled: boolean;
  // off by default: let sessions become answer clips, and show a public profile page
  answerClipsEnabled?: boolean;
  publicProfileEnabled?: boolean;
  createdAt: string;
  // absent from an older API; null until the person tells us
  ageGroup?: AgeGroup | null;
  persona?: Persona | null;
  // null: picked for them from ageGroup and persona (lib/looks.ts)
  theme?: string | null;
  fontTheme?: string | null;
}

export function getMe(token: string) {
  return request<UserProfile>("/users/me", {
    headers: { Authorization: `Bearer ${token}` },
  });
}

export interface ProfileUpdate {
  name?: string;
  photoUrl?: string;
  bio?: string;
  aiNotesAndTranscriptsEnabled?: boolean;
  answerClipsEnabled?: boolean;
  publicProfileEnabled?: boolean;
  username?: string;
  ageGroup?: AgeGroup;
  persona?: Persona;
  // null puts it back to automatic
  theme?: string | null;
  fontTheme?: string | null;
}

export function updateMe(token: string, update: ProfileUpdate) {
  return request<UserProfile>("/users/me", {
    method: "PATCH",
    headers: { Authorization: `Bearer ${token}` },
    body: JSON.stringify(update),
  });
}

export function requestPhotoUploadUrl(token: string, contentType: string) {
  return request<{ uploadUrl: string; publicUrl: string }>("/users/me/photo-upload-url", {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
    body: JSON.stringify({ contentType }),
  });
}

export async function uploadFileToPresignedUrl(uploadUrl: string, file: File): Promise<void> {
  const res = await fetch(uploadUrl, {
    method: "PUT",
    headers: { "Content-Type": file.type },
    body: file,
  });
  if (!res.ok) {
    throw new Error(`upload failed with status ${res.status}`);
  }
}

export interface ExpertiseLevelOption {
  id: string;
  name: string;
  slug: string;
}

export interface ExpertiseTypeOption {
  id: string;
  type: string;
  name: string;
  slug: string;
  levels: ExpertiseLevelOption[];
}

export interface UserExpertiseEntry {
  id: string;
  expertiseTypeId: string;
  expertiseTypeName: string;
  expertiseLevelId: string;
  expertiseLevelName: string;
}

export function getExpertiseOptions() {
  return request<ExpertiseTypeOption[]>("/expertise-options");
}

export function getMyExpertise(token: string) {
  return request<UserExpertiseEntry[]>("/users/me/expertise", {
    headers: { Authorization: `Bearer ${token}` },
  });
}

export function addMyExpertise(token: string, expertiseTypeId: string, expertiseLevelId: string) {
  return request<UserExpertiseEntry>("/users/me/expertise", {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
    body: JSON.stringify({ expertiseTypeId, expertiseLevelId }),
  });
}

export async function removeMyExpertise(token: string, userExpertiseId: string): Promise<void> {
  await request(`/users/me/expertise/${userExpertiseId}`, {
    method: "DELETE",
    headers: { Authorization: `Bearer ${token}` },
  });
}

export interface CustomExpertiseResult {
  expertiseTypeId: string;
  expertiseLevelId: string;
  typeName: string;
  levelName: string;
}

export function createCustomExpertise(token: string, subjectName: string, levelName?: string) {
  return request<CustomExpertiseResult>("/expertise-options/custom", {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
    body: JSON.stringify({ subjectName, levelName }),
  });
}

export interface SuggestedExpertise {
  expertiseLevelId: string;
  expertiseTypeId: string;
  label: string;
  similarity: number;
}

export function getSuggestedExpertise(token: string, title: string, description?: string, limit?: number) {
  return request<{ suggestions: SuggestedExpertise[] }>("/match/suggest-expertise", {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
    body: JSON.stringify({ title, description, limit }),
  }).then((body) => body.suggestions);
}

export type DoubtStatus = "open" | "resolved" | "closed";
export type DoubtMatchType = "exact" | "related";

export interface Doubt {
  id: string;
  authorUserId: string;
  title: string;
  description: string;
  expertiseLevelIds: string[];
  status: DoubtStatus;
  createdAt: string;
  updatedAt: string;
  resolvedAt: string | null;
  matchType: DoubtMatchType;
}

export function getFeed(token: string, expertiseLevelIds: string[], limit?: number) {
  const params = new URLSearchParams({ expertiseLevelIds: expertiseLevelIds.join(",") });
  if (limit) params.set("limit", String(limit));
  return request<Doubt[]>(`/feed?${params.toString()}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
}

export interface CreateDoubtInput {
  authorUserId: string;
  title: string;
  description?: string;
  expertiseLevelIds: string[];
}

export function createDoubt(token: string, input: CreateDoubtInput) {
  return request<Doubt>("/doubts", {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
    body: JSON.stringify(input),
  });
}

export function getDoubt(token: string, doubtId: string) {
  return request<Doubt>(`/doubts/${doubtId}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
}

export function getMyDoubts(token: string, authorUserId: string) {
  const params = new URLSearchParams({ authorUserId });
  return request<Doubt[]>(`/doubts?${params.toString()}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
}

export type ResolutionRequestStatus = "pending" | "accepted" | "rejected";

// money: amountCents is paise. credits: amountCents is a number of teach-to-learn credits.
export type PaymentMethod = "money" | "credits";

export interface ResolutionRequest {
  id: string;
  doubtId: string;
  resolverUserId: string;
  durationMins: number;
  amountCents: number;
  paymentMethod?: PaymentMethod;
  proposedSlots: string[];
  status: ResolutionRequestStatus;
  acceptedSlotAt: string | null;
  createdAt: string;
}

export interface CreateResolutionRequestInput {
  doubtId: string;
  durationMins: number;
  // ignored for credits: the server prices those at one credit a minute
  amountCents: number;
  paymentMethod?: PaymentMethod;
  proposedSlots: string[];
}

export function createResolutionRequest(token: string, input: CreateResolutionRequestInput) {
  return request<ResolutionRequest>("/resolution-requests", {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
    body: JSON.stringify(input),
  });
}

export interface ResolutionRequestFilters {
  doubtId?: string;
  resolverUserId?: string;
  status?: ResolutionRequestStatus;
}

export function getResolutionRequests(token: string, filters: ResolutionRequestFilters) {
  const params = new URLSearchParams();
  if (filters.doubtId) params.set("doubtId", filters.doubtId);
  if (filters.resolverUserId) params.set("resolverUserId", filters.resolverUserId);
  if (filters.status) params.set("status", filters.status);
  return request<ResolutionRequest[]>(`/resolution-requests?${params.toString()}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
}

// missed: the slot passed and the resolver didn't attend enough of it; the poster was refunded
export type BookingStatus = "scheduled" | "completed" | "cancelled" | "missed";

export interface Booking {
  id: string;
  doubtId: string;
  resolutionRequestId: string;
  posterUserId: string;
  resolverUserId: string;
  slotAt: string;
  durationMins: number;
  amountCents: number;
  paymentMethod?: PaymentMethod;
  paymentId: string;
  status: BookingStatus;
  completedAt: string | null;
  createdAt: string;
  joinUrl: string | null;
  // the caller's own rating of this session; null (or absent from an older API) when not rated
  viewerRating?: number | null;
  // when the session can be marked complete: once 90% of its booked time has passed
  completableAt?: string;
}

export function acceptResolutionRequest(token: string, requestId: string, chosenSlot: string) {
  return request<Booking>(`/resolution-requests/${requestId}/accept`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
    body: JSON.stringify({ chosenSlot }),
  });
}

export function rejectResolutionRequest(token: string, requestId: string) {
  return request<ResolutionRequest>(`/resolution-requests/${requestId}/reject`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
  });
}

export function getBooking(token: string, bookingId: string) {
  return request<Booking>(`/bookings/${bookingId}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
}

export type BookingRole = "poster" | "resolver";

export function getMyBookings(token: string, role: BookingRole, status?: BookingStatus) {
  const params = new URLSearchParams({ role });
  if (status) params.set("status", status);
  return request<Booking[]>(`/bookings/my?${params.toString()}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
}

export function completeBooking(token: string, bookingId: string) {
  return request<Booking>(`/bookings/${bookingId}/complete`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
  });
}

export function cancelBooking(token: string, bookingId: string) {
  return request<Booking>(`/bookings/${bookingId}/cancel`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
  });
}

export interface Rating {
  id: string;
  bookingId: string;
  rating: number;
  feedbackText: string | null;
  createdAt: string;
}

export function submitRating(token: string, bookingId: string, rating: number, feedbackText?: string) {
  return request<Rating>(`/bookings/${bookingId}/rate`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
    body: JSON.stringify({ rating, feedbackText }),
  });
}

export type ComplaintStatus = "open" | "resolved";
export type ComplaintOutcome = "upheld" | "dismissed";

export interface Complaint {
  id: string;
  bookingId: string;
  complainantUserId: string;
  reason: string;
  status: ComplaintStatus;
  outcome: ComplaintOutcome | null;
  createdAt: string;
  resolvedAt: string | null;
}

export function fileComplaint(token: string, bookingId: string, reason: string) {
  return request<Complaint>("/complaints", {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
    body: JSON.stringify({ bookingId, reason }),
  });
}

// null when this booking has no complaint filed yet -- a 404 here is a normal, expected state,
// not an error
export async function getComplaint(token: string, bookingId: string): Promise<Complaint | null> {
  try {
    return await request<Complaint>(`/complaints/${bookingId}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
  } catch (err) {
    if (err instanceof ApiError && err.status === 404) return null;
    throw err;
  }
}

export type PaymentStatus = "pending" | "completed" | "failed" | "refunded";

export interface Payment {
  id: string;
  userId: string;
  amountCents: number;
  currency: string;
  type: string;
  referenceType: string;
  referenceId: string;
  platformFeeCents: number;
  recipientAmountCents: number;
  status: PaymentStatus;
  createdAt: string;
  updatedAt: string;
}

export function getPayment(token: string, paymentId: string) {
  return request<Payment>(`/payments/${paymentId}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
}

export function confirmPayment(token: string, paymentId: string) {
  return request<Payment>(`/payments/${paymentId}/confirm`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
  });
}

export function getMyPayments(token: string) {
  return request<Payment[]>("/payments", {
    headers: { Authorization: `Bearer ${token}` },
  });
}

export interface Payout {
  id: string;
  userId: string;
  amountCents: number;
  currency: string;
  type: string;
  referenceType: string;
  referenceId: string;
  status: PaymentStatus;
  createdAt: string;
  updatedAt: string;
}

export function getMyPayouts(token: string) {
  return request<Payout[]>("/payouts", {
    headers: { Authorization: `Bearer ${token}` },
  });
}

export interface Eligibility {
  canHostSeminar: boolean;
  canOrganizeGD: boolean;
  canAttendGD: boolean;
}

export interface PublicUserStats {
  minutesResolved: number;
  avgRating: number;
  ratingCount: number;
  minutesListener: number;
  gdPoints: number;
  eligibility: Eligibility;
}

export interface PublicUserExpertiseEntry {
  id: string;
  expertiseTypeName: string;
  expertiseLevelName: string;
}

export interface PublicUser {
  id: string;
  username: string;
  name: string | null;
  photoUrl: string | null;
  bio: string | null;
  stats: PublicUserStats;
  expertise: PublicUserExpertiseEntry[];
}

export function getPublicUser(token: string, userId: string) {
  return request<PublicUser>(`/users/${userId}/public`, {
    headers: { Authorization: `Bearer ${token}` },
  });
}

// Typeahead result for the searchable user picker -- backs every place that used to need a raw
// user-id UUID typed by hand (GD vote form, admin "send notification"). No email/phone, same
// privacy bar as the public profile above.
export interface UserSearchResult {
  id: string;
  username: string;
  name: string | null;
  photoUrl: string | null;
}

export function searchUsers(token: string, query: string) {
  return request<UserSearchResult[]>(`/users/search?q=${encodeURIComponent(query)}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
}

export interface UserStats {
  minutesResolved: number;
  avgRating: number;
  ratingCount: number;
  minutesListener: number;
  gdPoints: number;
  updatedAt: string;
  eligibility: Eligibility;
}

export function getMyStats(token: string) {
  return request<UserStats>("/users/me/stats", {
    headers: { Authorization: `Bearer ${token}` },
  });
}

export type NotificationReferenceType = "booking" | "resolution_request" | "doubt" | string;

export interface AppNotification {
  id: string;
  type: string;
  referenceType: NotificationReferenceType;
  referenceId: string;
  title: string;
  body: string;
  readAt: string | null;
  createdAt: string;
}

export interface GetNotificationsOptions {
  unread?: boolean;
  limit?: number;
}

export function getNotifications(token: string, opts: GetNotificationsOptions = {}) {
  const params = new URLSearchParams();
  if (opts.unread) params.set("unread", "true");
  if (opts.limit) params.set("limit", String(opts.limit));
  const qs = params.toString();
  return request<AppNotification[]>(`/notifications${qs ? `?${qs}` : ""}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
}

export function getUnreadNotificationCount(token: string) {
  return request<{ count: number }>("/notifications/unread-count", {
    headers: { Authorization: `Bearer ${token}` },
  });
}

export function markNotificationRead(token: string, id: string) {
  return request<{ ok: boolean }>(`/notifications/${id}/read`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
  });
}

export function markAllNotificationsRead(token: string) {
  return request<{ markedCount: number }>("/notifications/read-all", {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
  });
}

// ---- Admin dashboard ----

export interface AdminUser {
  id: string;
  email: string | null;
  phone: string | null;
  name: string | null;
  photoUrl: string | null;
  bio: string | null;
  aiNotesAndTranscriptsEnabled: boolean;
  blockedAt: string | null;
  createdAt: string;
}

export function getAdminUsers(token: string, limit = 50, offset = 0) {
  const params = new URLSearchParams({ limit: String(limit), offset: String(offset) });
  return request<AdminUser[]>(`/admin/users?${params.toString()}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
}

export function blockAdminUser(token: string, email: string) {
  return request<AdminUser>("/admin/users/block", {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
    body: JSON.stringify({ email }),
  });
}

export function unblockAdminUser(token: string, email: string) {
  return request<AdminUser>("/admin/users/unblock", {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
    body: JSON.stringify({ email }),
  });
}

export interface AdminExpertiseResult {
  expertiseTypeId: string;
  expertiseLevelId: string;
  typeName: string;
  levelName: string;
}

export function addAdminExpertise(token: string, subjectName: string, levelName?: string) {
  return request<AdminExpertiseResult>("/admin/expertise", {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
    body: JSON.stringify({ subjectName, levelName }),
  });
}

export interface AdminExpertiseImportResult {
  created: AdminExpertiseResult[];
  failed: { subjectName?: string; error: string }[];
}

export function importAdminExpertise(token: string, nodes: { subjectName: string; levelName?: string }[]) {
  return request<AdminExpertiseImportResult>("/admin/expertise/import", {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
    body: JSON.stringify({ nodes }),
  });
}

export async function removeAdminExpertise(token: string, expertiseLevelId: string): Promise<void> {
  await request(`/admin/expertise/${expertiseLevelId}`, {
    method: "DELETE",
    headers: { Authorization: `Bearer ${token}` },
  });
}

export type AiNotesReferenceType = "booking" | "seminar" | "gd";
export type AiNotesDeliveryStatus = "pending" | "generated" | "sent" | "failed";

export interface AiNotesDelivery {
  id: string;
  userId: string;
  referenceType: AiNotesReferenceType;
  referenceId: string;
  transcriptText: string | null;
  notesText: string | null;
  status: AiNotesDeliveryStatus;
  sentAt: string | null;
  createdAt: string;
}

export function getMyAiNotes(token: string) {
  return request<AiNotesDelivery[]>("/ai-notes/my", {
    headers: { Authorization: `Bearer ${token}` },
  });
}

// null when the delivery doesn't exist or isn't the caller's own -- ai-notes-service collapses
// both to a plain 404/403, treated the same way here as getComplaint treats a missing complaint
export async function getAiNotesDelivery(token: string, id: string): Promise<AiNotesDelivery | null> {
  try {
    return await request<AiNotesDelivery>(`/ai-notes/${id}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
  } catch (err) {
    if (err instanceof ApiError && (err.status === 404 || err.status === 403)) return null;
    throw err;
  }
}

export function getAdminAiNotes(token: string, status?: AiNotesDeliveryStatus) {
  const qs = status ? `?status=${status}` : "";
  return request<AiNotesDelivery[]>(`/admin/ai-notes${qs}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
}

export function retryAdminAiNotes(token: string, id: string) {
  return request<{ deliveryId: string }>(`/admin/ai-notes/${id}/retry`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
  });
}

export function getAdminComplaints(token: string, status?: ComplaintStatus) {
  const qs = status ? `?status=${status}` : "";
  return request<Complaint[]>(`/admin/complaints${qs}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
}

export function resolveAdminComplaint(token: string, complaintId: string, outcome: ComplaintOutcome) {
  return request<Complaint>(`/admin/complaints/${complaintId}/resolve`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
    body: JSON.stringify({ outcome }),
  });
}

// one person's audio from a session; userId is null when the whole call is one file
export interface RecordingTrack {
  userId: string | null;
  startedAt: string | null;
  url: string;
}

export function getAdminComplaintRecording(token: string, complaintId: string) {
  return request<{ url: string; tracks?: RecordingTrack[] }>(`/admin/complaints/${complaintId}/recording`, {
    headers: { Authorization: `Bearer ${token}` },
  });
}

export function refundBookingAsAdmin(token: string, bookingId: string) {
  return request<{ ok: boolean; paymentId: string }>(`/admin/payments/refund-by-booking/${bookingId}`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
  });
}

// one row per payment in [from, to] (days, inclusive), for the revenue analysis
export interface RevenueFacts {
  from: string;
  to: string;
  truncated: boolean;
  rows: import("./revenue-analytics").RevenueFact[];
}

export function getAdminRevenueFacts(token: string, from: string, to: string) {
  return request<RevenueFacts>(`/admin/revenue/facts?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
}

export interface AdminPayout {
  id: string;
  userId: string;
  amountCents: number;
  paymentId: string;
  status: string;
  holdUntil: string | null;
  createdAt: string;
}

export function getAdminPayouts(token: string, status?: string) {
  const qs = status ? `?status=${status}` : "";
  return request<AdminPayout[]>(`/admin/payouts${qs}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
}

export function getAdminDoubts(token: string, status?: string) {
  const qs = status ? `?status=${status}` : "";
  return request<Doubt[]>(`/admin/doubts${qs}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
}

export interface ResolverLeaderboardRow {
  userId: string;
  name: string | null;
  minutesResolved: number;
  avgRating: number;
  ratingCount: number;
  gdPoints: number;
}

export function getAdminResolverLeaderboard(token: string, limit = 20) {
  return request<ResolverLeaderboardRow[]>(`/admin/reports/resolver-leaderboard?limit=${limit}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
}

export interface ServiceLogLevel {
  service: string;
  level: string | null;
  error?: string;
}

export function getAdminLogLevels(token: string) {
  return request<ServiceLogLevel[]>("/admin/log-level", {
    headers: { Authorization: `Bearer ${token}` },
  });
}

export function setAdminLogLevel(token: string, service: string, level: string) {
  return request<{ service: string; level: string }>("/admin/log-level", {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
    body: JSON.stringify({ service, level }),
  });
}

export function sendAdminNotification(token: string, userId: string, title: string, body?: string) {
  return request<AppNotification>("/admin/notifications", {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
    body: JSON.stringify({ userId, title, body }),
  });
}

// --- Seminars (Version 7) ---

export interface Seminar {
  id: string;
  hostUserId: string;
  title: string;
  description: string | null;
  scheduledAt: string;
  durationMins: number;
  entryFeeCents: number;
  // whether a meeting room exists yet; each user's own link comes from the join-url endpoint
  hasRoom: boolean;
  // only on the detail endpoint: whether the signed-in user is registered
  viewerRegistered?: boolean;
  status: "scheduled" | "live" | "completed" | "cancelled";
  createdAt: string;
}

export interface SeminarRegistration {
  id: string;
  seminarId: string;
  userId: string;
  paymentId: string | null;
  status: "registered" | "attended";
}

export function getSeminarEligibility(token: string) {
  return request<{ canHostSeminar: boolean }>("/seminars/eligibility", {
    headers: { Authorization: `Bearer ${token}` },
  });
}

export function createSeminar(
  token: string,
  input: { title: string; description?: string; scheduledAt: string; durationMins: number; entryFeeCents: number },
) {
  return request<Seminar>("/seminars", {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
    body: JSON.stringify(input),
  });
}

export function getSeminars(token: string, params: { upcoming?: boolean } = {}) {
  const qs = params.upcoming ? "?upcoming=true" : "";
  return request<Seminar[]>(`/seminars${qs}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
}

export function getSeminar(token: string, id: string) {
  return request<Seminar>(`/seminars/${id}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
}

export function registerForSeminar(token: string, id: string) {
  return request<SeminarRegistration>(`/seminars/${id}/register`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
  });
}

export function getSeminarJoinUrl(token: string, id: string) {
  return request<{ joinUrl: string }>(`/seminars/${id}/join-url`, {
    headers: { Authorization: `Bearer ${token}` },
  });
}

// --- Group Discussions / GDs (Version 8) ---

export interface Gd {
  id: string;
  organizerUserId: string;
  topic: string;
  scheduledAt: string;
  durationMins: number;
  entryFeeCents: number;
  // whether a meeting room exists yet; each user's own link comes from the join-url endpoint
  hasRoom: boolean;
  // only on the detail endpoint: whether the signed-in user has joined (and wasn't removed)
  viewerJoined?: boolean;
  status: "scheduled" | "live" | "completed" | "cancelled";
  createdAt: string;
}

export interface GdParticipant {
  id: string;
  gdId: string;
  userId: string;
  paymentId: string | null;
  spokenSeconds: number;
  status: "joined" | "removed" | "completed";
}

export function getGdEligibility(token: string) {
  return request<{ canOrganizeGD: boolean; canAttendGD: boolean }>("/gds/eligibility", {
    headers: { Authorization: `Bearer ${token}` },
  });
}

export function createGd(token: string, input: { topic: string; scheduledAt: string; durationMins: number; entryFeeCents: number }) {
  return request<Gd>("/gds", {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
    body: JSON.stringify(input),
  });
}

export function getGds(token: string, params: { upcoming?: boolean } = {}) {
  const qs = params.upcoming ? "?upcoming=true" : "";
  return request<Gd[]>(`/gds${qs}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
}

export function getGd(token: string, id: string) {
  return request<Gd>(`/gds/${id}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
}

export function joinGd(token: string, id: string) {
  return request<GdParticipant>(`/gds/${id}/join`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
  });
}

export function getGdJoinUrl(token: string, id: string) {
  return request<{ joinUrl: string }>(`/gds/${id}/join-url`, {
    headers: { Authorization: `Bearer ${token}` },
  });
}

// ranked picks, best first: 1st is required, 2nd and 3rd optional for small groups
export function voteInGd(token: string, id: string, rankedUserIds: string[]) {
  const [firstUserId, secondUserId, thirdUserId] = rankedUserIds;
  return request<{ voted: boolean }>(`/gds/${id}/vote`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
    body: JSON.stringify({ firstUserId, secondUserId, thirdUserId }),
  });
}

export interface GdMembers {
  organizerUserId: string;
  participants: { userId: string; spokenSeconds: number }[];
  viewerVoted: boolean;
}

// who took part (members only), for the ballot
export function getGdParticipants(token: string, id: string) {
  return request<GdMembers>(`/gds/${id}/participants`, {
    headers: { Authorization: `Bearer ${token}` },
  });
}

export function getGdResults(token: string, id: string) {
  return request<{ results: { userId: string; points: number }[] }>(`/gds/${id}/results`, {
    headers: { Authorization: `Bearer ${token}` },
  });
}

// --- Admin: Seminars/GDs (Version 7/8 admin extension) ---

export function getAdminSeminars(token: string) {
  return request<Seminar[]>("/admin/seminars", {
    headers: { Authorization: `Bearer ${token}` },
  });
}

export function cancelSeminarAsAdmin(token: string, id: string) {
  return request<Seminar>(`/admin/seminars/${id}/cancel`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
  });
}

export function getAdminGds(token: string) {
  return request<Gd[]>("/admin/gds", {
    headers: { Authorization: `Bearer ${token}` },
  });
}

export function cancelGdAsAdmin(token: string, id: string) {
  return request<Gd>(`/admin/gds/${id}/cancel`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
  });
}

// --- Admin: RBAC, audit log, gateway routes (Version 9) ---

export type AdminRole = "admin" | "superadmin";

export interface AdminUserSummary {
  id: string;
  username: string;
  role: AdminRole;
  createdAt: string;
}

export function getAdminUsersList(token: string) {
  return request<AdminUserSummary[]>("/admin/admin-users", {
    headers: { Authorization: `Bearer ${token}` },
  });
}

export function createAdminUser(token: string, username: string, password: string, role: AdminRole) {
  return request<AdminUserSummary>("/admin/admin-users", {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
    body: JSON.stringify({ username, password, role }),
  });
}

export async function revokeAdminUser(token: string, id: string): Promise<void> {
  await request(`/admin/admin-users/${id}`, {
    method: "DELETE",
    headers: { Authorization: `Bearer ${token}` },
  });
}

export interface AuditLogEntry {
  id: string;
  adminUserId: string;
  adminUsername: string;
  action: string;
  targetType: string;
  targetId: string;
  metadata: Record<string, unknown>;
  createdAt: string;
}

export function getAuditLog(token: string, limit = 100) {
  return request<AuditLogEntry[]>(`/admin/audit-log?limit=${limit}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
}

export interface GatewayRoute {
  prefix: string;
  upstream: string;
}

export function getGatewayRoutes(token: string) {
  return request<GatewayRoute[]>("/admin/gateway-routes", {
    headers: { Authorization: `Bearer ${token}` },
  });
}

export function updateGatewayRoutes(token: string, routes: GatewayRoute[]) {
  return request<GatewayRoute[]>("/admin/gateway-routes", {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
    body: JSON.stringify(routes),
  });
}
