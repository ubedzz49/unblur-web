import { useMutation, useQueries, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  getMe,
  getMyStats,
  getPublicUser,
  ProfileUpdate,
  requestPhotoUploadUrl,
  searchUsers,
  updateMe,
  uploadFileToPresignedUrl,
  UserProfile,
} from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { isAdminToken } from "@/lib/auth";

const ME_QUERY_KEY = ["me"];
export const PUBLIC_USER_KEY = ["public-user"];
const MY_STATS_KEY = ["my-stats"];
const USER_SEARCH_KEY = ["user-search"];

// backs the searchable user-picker dropdown -- only fires once the query is long enough to be
// worth a round trip (matches the backend's own 2-character minimum, so this never fires a
// request that's just going to come back 400)
const MIN_SEARCH_QUERY_LENGTH = 2;

export function useSearchUsers(query: string) {
  const { token } = useAuth();
  const trimmed = query.trim();
  return useQuery({
    queryKey: [...USER_SEARCH_KEY, trimmed],
    queryFn: () => searchUsers(token!, trimmed),
    enabled: token !== null && trimmed.length >= MIN_SEARCH_QUERY_LENGTH,
  });
}

export function useMe() {
  const { token } = useAuth();
  return useQuery({
    queryKey: ME_QUERY_KEY,
    queryFn: () => getMe(token!),
    enabled: token !== null && !isAdminToken(token),
  });
}

export function useUpdateProfile() {
  const { token } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (update: ProfileUpdate) => updateMe(token!, update),
    onSuccess: (updated: UserProfile) => {
      queryClient.setQueryData(ME_QUERY_KEY, updated);
    },
  });
}

export function useUploadProfilePhoto() {
  const { token } = useAuth();

  return useMutation({
    mutationFn: async (file: File) => {
      const { uploadUrl, publicUrl } = await requestPhotoUploadUrl(token!, file.type);
      await uploadFileToPresignedUrl(uploadUrl, file);
      return publicUrl;
    },
  });
}

export function usePublicUser(userId: string | undefined) {
  const { token } = useAuth();
  return useQuery({
    queryKey: [...PUBLIC_USER_KEY, userId],
    queryFn: () => getPublicUser(token!, userId!),
    enabled: token !== null && Boolean(userId),
  });
}

export function useMyStats() {
  const { token } = useAuth();
  return useQuery({
    queryKey: MY_STATS_KEY,
    queryFn: () => getMyStats(token!),
    enabled: token !== null,
  });
}

// names for a list of people at once (chart labels, tables), sharing the cache with usePublicUser;
// an id without a name yet maps to its first eight characters
export function usePublicUserNames(userIds: readonly string[]): Map<string, string> {
  const { token } = useAuth();
  const results = useQueries({
    queries: userIds.map((id) => ({
      queryKey: [...PUBLIC_USER_KEY, id],
      queryFn: () => getPublicUser(token!, id),
      enabled: token !== null && Boolean(id),
      staleTime: 5 * 60_000,
    })),
  });
  return new Map(userIds.map((id, i) => [id, results[i]?.data?.name || results[i]?.data?.username || id.slice(0, 8)]));
}
