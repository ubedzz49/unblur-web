import { useQuery } from "@tanstack/react-query";
import { getCredits } from "@/lib/api-credits";
import { useAuth } from "@/lib/auth-context";

export const CREDITS_KEY = ["credits"];

export function useCredits() {
  const { token } = useAuth();
  return useQuery({ queryKey: CREDITS_KEY, queryFn: () => getCredits(token!), enabled: token !== null });
}
