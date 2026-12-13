/**
 * The answer of the shell to «the session is gone» (a 401 outside /api/auth, api/session-events.ts): forget every
 * cached answer and the CSRF token, then go to the login page with the way back. On a login page itself nothing
 * navigates, so a late 401 there can never send the user from /login to /login?next=/login….
 */
import type { QueryClient } from "@tanstack/react-query";

import { setCsrfToken } from "../api/csrf.ts";
import { onSignedOut } from "../api/session-events.ts";
import { isLoginPath, loginUrl } from "./next.ts";
import type { Place } from "./place.ts";
import { ME_KEY, type Me } from "./session.ts";

export function signedOutTarget(here: Place): string | null {
  return isLoginPath(here.pathname) ? null : loginUrl(here);
}

const GUEST: Me = { state: "guest" };

/** Forgets the answers of the old session; «me» becomes a guest without asking the server again. */
export function forgetSession(queryClient: QueryClient): void {
  setCsrfToken(null);
  queryClient.clear();
  queryClient.setQueryData(ME_KEY, GUEST);
}

interface Navigator {
  state: { location: Place };
  navigate: (to: string, options: { replace: boolean }) => Promise<void>;
}

/** Subscribes the router; returns the unsubscribe. Navigation first, so the old pages do not refetch into 401s. */
export function watchSignedOut(router: Navigator, queryClient: QueryClient): () => void {
  return onSignedOut(() => {
    setCsrfToken(null);
    const target = signedOutTarget(router.state.location);
    if (target === null) {
      forgetSession(queryClient);
      return;
    }
    void router.navigate(target, { replace: true }).then(() => {
      forgetSession(queryClient);
    });
  });
}
