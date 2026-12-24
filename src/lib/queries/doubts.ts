import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CreateDoubtInput, createDoubt, getDoubt, getFeed, getMyDoubts } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";

const FEED_KEY = ["feed"];
export const FEED_REFRESH_MS = 20_000;
const MY_DOUBTS_KEY = ["my-doubts"];
const DOUBT_KEY = ["doubt"];

export function useFeed(expertiseLevelIds: string[]) {
  const { token } = useAuth();
  return useQuery({
    queryKey: [...FEED_KEY, ...expertiseLevelIds.slice().sort()],
    queryFn: () => getFeed(token!, expertiseLevelIds),
    enabled: token !== null && expertiseLevelIds.length > 0,
    // resolvers sit on the feed waiting for work, and a new doubt is matched a few seconds after
    // it is posted, so poll rather than wait for a reload or a window refocus
    refetchInterval: FEED_REFRESH_MS,
  });
}

export function useCreateDoubt() {
  const { token } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: CreateDoubtInput) => createDoubt(token!, input),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: FEED_KEY });
      queryClient.invalidateQueries({ queryKey: MY_DOUBTS_KEY });
    },
  });
}

export function useMyDoubts(authorUserId: string | undefined) {
  const { token } = useAuth();
  return useQuery({
    queryKey: [...MY_DOUBTS_KEY, authorUserId],
    queryFn: () => getMyDoubts(token!, authorUserId!),
    enabled: token !== null && Boolean(authorUserId),
  });
}

export function useDoubt(doubtId: string | undefined) {
  const { token } = useAuth();
  return useQuery({
    queryKey: [...DOUBT_KEY, doubtId],
    queryFn: () => getDoubt(token!, doubtId!),
    enabled: token !== null && Boolean(doubtId),
    // a doubt's title never changes, so one fetch per page visit is plenty
    staleTime: Infinity,
  });
}
