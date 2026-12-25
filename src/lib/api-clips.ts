import { ApiError, request } from "@/lib/api";

const API_BASE = process.env.NEXT_PUBLIC_API_BASE_URL ?? "";

export interface AnswerClip {
  id: string;
  title: string | null;
  summary: string | null;
  status: "processing" | "published" | "failed" | "withdrawn";
  durationSeconds: number | null;
  priceCents: number;
  helperName: string | null;
  // the viewer's part in the session the clip came from
  role: "helper" | "learner" | null;
  unlocked: boolean;
  // the clip replays the session's whiteboard alongside the audio
  hasBoard?: boolean;
  unlockCount?: number;
  failureReason?: string | null;
  createdAt: string;
}

const auth = (token: string) => ({ Authorization: `Bearer ${token}` });

export function shareSessionAsClip(token: string, bookingId: string) {
  return request<AnswerClip>("/clips", { method: "POST", headers: auth(token), body: JSON.stringify({ bookingId }) });
}

export function getMyClips(token: string) {
  return request<AnswerClip[]>("/clips/mine", { headers: auth(token) });
}

export function getClip(token: string, clipId: string) {
  return request<AnswerClip>(`/clips/${clipId}`, { headers: auth(token) });
}

export type SimilarClipsQuery = { doubtId: string } | { text: string; expertiseLevelIds: string[] };

export function findSimilarClips(token: string, query: SimilarClipsQuery) {
  return request<{ clips: AnswerClip[] }>("/clips/similar", { method: "POST", headers: auth(token), body: JSON.stringify(query) });
}

export function unlockClip(token: string, clipId: string) {
  return request<{ unlocked: true } | { paymentId: string }>(`/clips/${clipId}/unlock`, { method: "POST", headers: auth(token) });
}

export function withdrawClip(token: string, clipId: string) {
  return fetch(`${API_BASE}/clips/${clipId}`, { method: "DELETE", headers: auth(token) }).then((res) => {
    if (!res.ok) throw new ApiError("Couldn't withdraw that clip", res.status);
  });
}

// the audio needs the sign-in token, so it is fetched and played from a local object URL
export async function fetchClipAudio(token: string, clipId: string): Promise<Blob> {
  const res = await fetch(`${API_BASE}/clips/${clipId}/audio`, { headers: auth(token) });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new ApiError(body.error ?? "Couldn't load the audio", res.status, body.code);
  }
  return res.blob();
}

// the clip's whiteboard replay, with the same access rule as its audio
export async function fetchClipBoard(token: string, clipId: string): Promise<unknown> {
  const res = await fetch(`${API_BASE}/clips/${clipId}/board`, { headers: auth(token) });
  if (!res.ok) throw new ApiError("Couldn't load the whiteboard", res.status);
  return res.json();
}
