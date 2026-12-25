import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { SimilarClipsQuery, findSimilarClips, getClip, getMyClips, shareSessionAsClip, unlockClip, withdrawClip } from "@/lib/api-clips";
import { useAuth } from "@/lib/auth-context";

const MY_CLIPS_KEY = ["my-clips"];
const CLIP_KEY = ["clip"];

export function useMyClips() {
  const { token } = useAuth();
  return useQuery({ queryKey: MY_CLIPS_KEY, queryFn: () => getMyClips(token!), enabled: token !== null });
}

export function useClip(clipId: string | undefined) {
  const { token } = useAuth();
  return useQuery({ queryKey: [...CLIP_KEY, clipId], queryFn: () => getClip(token!, clipId!), enabled: token !== null && Boolean(clipId) });
}

// null query: nothing to search yet (e.g. a doubt with no title or subject so far)
export function useSimilarClips(query: SimilarClipsQuery | null) {
  const { token } = useAuth();
  return useQuery({
    queryKey: ["similar-clips", query],
    queryFn: () => findSimilarClips(token!, query!).then((r) => r.clips),
    enabled: token !== null && query !== null,
    staleTime: 60_000,
  });
}

export function useShareSessionAsClip() {
  const { token } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (bookingId: string) => shareSessionAsClip(token!, bookingId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: MY_CLIPS_KEY }),
  });
}

export function useUnlockClip() {
  const { token } = useAuth();
  return useMutation({ mutationFn: (clipId: string) => unlockClip(token!, clipId) });
}

export function useWithdrawClip() {
  const { token } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (clipId: string) => withdrawClip(token!, clipId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: MY_CLIPS_KEY }),
  });
}
