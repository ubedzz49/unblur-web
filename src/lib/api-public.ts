import { request } from "@/lib/api";

export interface PublicProfile {
  username: string;
  name: string | null;
  photoUrl: string | null;
  bio: string | null;
  memberSince: string;
  expertise: { subject: string; level: string }[];
  helping: { minutesResolved: number; avgRating: number; ratingCount: number };
  gd: { discussions: number; organised: number; topThreeFinishes: number; firstPlaces: number; spokenSeconds: number; points: number } | null;
  generatedAt: string;
}

// no sign-in: the person chose to make this page public
export function getPublicProfile(username: string) {
  return request<PublicProfile>(`/public/profiles/${encodeURIComponent(username)}`);
}
