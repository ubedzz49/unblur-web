import { useSyncExternalStore } from "react";

function noopSubscribe() {
  return () => {};
}

/** True once past the client's first render. Server/first-paint snapshot is false,
 * every snapshot after that is true. useAuth() reports isLoggedIn=false on that first
 * render (it can't see localStorage yet), so auth redirects must wait for this. */
export function useHydrated(): boolean {
  return useSyncExternalStore(noopSubscribe, () => true, () => false);
}
