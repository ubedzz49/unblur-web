import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  createParentInvite,
  getChildOverview,
  getMyChildren,
  getMyParents,
  linkChild,
  removeChild,
  removeParent,
  setMonthlyLimit,
  setShareNotes,
} from "@/lib/api-family";
import { useAuth } from "@/lib/auth-context";

const PARENTS_KEY = ["family", "parents"];
const CHILDREN_KEY = ["family", "children"];
const OVERVIEW_KEY = ["family", "overview"];

export function useMyParents() {
  const { token } = useAuth();
  return useQuery({ queryKey: PARENTS_KEY, queryFn: () => getMyParents(token!), enabled: token !== null });
}

export function useMyChildren() {
  const { token } = useAuth();
  return useQuery({ queryKey: CHILDREN_KEY, queryFn: () => getMyChildren(token!), enabled: token !== null });
}

export function useChildOverview(linkId: string) {
  const { token } = useAuth();
  return useQuery({ queryKey: [...OVERVIEW_KEY, linkId], queryFn: () => getChildOverview(token!, linkId), enabled: token !== null });
}

function useFamilyMutation<A, R>(fn: (token: string, args: A) => Promise<R>) {
  const { token } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (args: A) => fn(token!, args),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["family"] }),
  });
}

export const useCreateParentInvite = () => useFamilyMutation((t, _: void) => createParentInvite(t));
export const useSetShareNotes = () => useFamilyMutation((t, a: { linkId: string; shareNotes: boolean }) => setShareNotes(t, a.linkId, a.shareNotes));
export const useRemoveParent = () => useFamilyMutation((t, linkId: string) => removeParent(t, linkId));
export const useLinkChild = () => useFamilyMutation((t, code: string) => linkChild(t, code));
export const useSetMonthlyLimit = () => useFamilyMutation((t, a: { linkId: string; limitCents: number | null }) => setMonthlyLimit(t, a.linkId, a.limitCents));
export const useRemoveChild = () => useFamilyMutation((t, linkId: string) => removeChild(t, linkId));
