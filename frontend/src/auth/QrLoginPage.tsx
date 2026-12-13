import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router";

import { data, studentApi } from "../api/client.ts";
import { ApiError } from "../api/errors.ts";
import { usePageTitle } from "../layout/usePageTitle.ts";
import { AUTH } from "../strings.ts";
import { Button } from "../ui/Button.tsx";
import { ServerDownView } from "../pages/problems.tsx";
import { ErrorState } from "../ui/ErrorState.tsx";
import { Spinner } from "../ui/Spinner.tsx";
import styles from "./Auth.module.css";
import { AuthFrame } from "./AuthFrame.tsx";
import { DEFAULT_LOCK_S, failureKind, formatWait } from "./login-machine.ts";
import { logoutRequest } from "./logout.ts";
import { HOME, LOGIN_PATH } from "./next.ts";
import { captureQrToken, capturedQrToken, forgetQrToken } from "./qr-token.ts";
import { homeFor, ME_KEY, meFromSession, useMe, type Me } from "./session.ts";

const FAILURE_TEXT = { network: AUTH.network, server: AUTH.server, refused: AUTH.refused } as const;

/** The lockout of a 429 as moments (called from the error callback, never during render). */
function lockFrom(retryAfterS: number | null): { now: number; until: number } {
  const now = Date.now();
  return { now, until: now + (retryAfterS ?? DEFAULT_LOCK_S) * 1000 };
}

interface QrLogin {
  token: string;
  /** Somebody is signed in: end that session first (POST /qr would quietly start a second one next to it). */
  signOutFirst: boolean;
}

/**
 * /login/qr#<token>: the token was taken out of the address at the start (main.tsx → captureQrToken) and lives only
 * in this page. A guest is logged in at once; someone already signed in is asked first.
 */
export function QrLoginPage() {
  usePageTitle(AUTH.qrTitle);
  const location = useLocation();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const me = useMe();
  const [lockedUntil, setLockedUntil] = useState<number | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const sent = useRef(false);

  // a fragment that came with an in-app navigation (the start of the page caught the one of the address bar)
  if (location.hash !== "") captureQrToken(window.location, window.history);
  const token = capturedQrToken();

  const qr = useMutation({
    mutationFn: async ({ token: value, signOutFirst }: QrLogin) => {
      if (signOutFirst) {
        await logoutRequest();
        queryClient.removeQueries();
        queryClient.setQueryData(ME_KEY, { state: "guest" } satisfies Me);
      }
      return data(studentApi.POST("/api/auth/qr", { body: { token: value } }));
    },
    onSuccess: async (session) => {
      forgetQrToken();
      queryClient.setQueryData(ME_KEY, meFromSession(session));
      await navigate(HOME, { replace: true });
    },
    onError: (error) => {
      if (!(error instanceof ApiError)) return;
      if (error.status === 401) forgetQrToken();
      if (error.status === 429) {
        const lock = lockFrom(error.retryAfterS);
        setNow(lock.now);
        setLockedUntil(lock.until);
      }
      if (error.status === 409) {
        // signed in meanwhile (another tab): ask again with the fresh name
        qr.reset();
        void queryClient.invalidateQueries({ queryKey: ME_KEY });
      }
    },
  });

  const meState = me.data?.state;
  useEffect(() => {
    if (token === null || sent.current) return;
    // a guest goes straight in; a half-done admin login is dropped (it has no name to ask about)
    if (meState === "guest" || meState === "mfa_pending") {
      sent.current = true;
      qr.mutate({ token, signOutFirst: meState === "mfa_pending" });
    }
  }, [token, meState, qr]);

  useEffect(() => {
    if (lockedUntil === null) return;
    const timer = window.setInterval(() => {
      setNow(Date.now());
    }, 1000);
    return () => {
      window.clearInterval(timer);
    };
  }, [lockedUntil]);

  const error = qr.error instanceof ApiError ? qr.error : null;
  const retry = (value: string) => {
    setLockedUntil(null);
    qr.mutate({ token: value, signOutFirst: false });
  };

  if ((error?.status === 401 && token === null) || (token === null && qr.isIdle)) {
    return (
      <AuthFrame title={AUTH.qrTitle}>
        <ErrorState title={AUTH.qrTitle}>
          <p>{error?.status === 401 ? AUTH.qrInvalid : AUTH.qrMissing}</p>
          <p>
            <Link to={LOGIN_PATH} replace>
              {AUTH.toLogin}
            </Link>
          </p>
        </ErrorState>
      </AuthFrame>
    );
  }
  if (token !== null && error?.status === 429 && lockedUntil !== null) {
    const left = Math.ceil((lockedUntil - now) / 1000);
    return (
      <AuthFrame title={AUTH.qrTitle}>
        <div className={styles.form}>
          {left > 0 ? (
            <p className={styles.alert} role="alert">
              {AUTH.lockedLead} <span className={styles.wait}>{formatWait(left)}</span>.
            </p>
          ) : null}
          <div className={styles.actions}>
            <Button kind="primary" disabled={left > 0} onClick={() => { retry(token); }}>
              {AUTH.submit}
            </Button>
          </div>
        </div>
      </AuthFrame>
    );
  }
  if (token !== null && qr.isError) {
    return (
      <AuthFrame title={AUTH.qrTitle}>
        <ErrorState onRetry={() => { retry(token); }}>{error === null ? AUTH.server : FAILURE_TEXT[failureKind(error)]}</ErrorState>
      </AuthFrame>
    );
  }
  if (me.isError && qr.isIdle) {
    return (
      <AuthFrame title={AUTH.qrTitle}>
        <ServerDownView onRetry={() => void me.refetch()} />
      </AuthFrame>
    );
  }
  if (me.data?.state === "active" && qr.isIdle && token !== null) {
    const { user } = me.data;
    return (
      <AuthFrame title={AUTH.qrTitle}>
        <div className={styles.center}>
          <p>{AUTH.qrAsk(user.display_name)}</p>
          <div className={styles.actions}>
            <Button kind="primary" onClick={() => { qr.mutate({ token, signOutFirst: true }); }}>
              {AUTH.qrSwitch}
            </Button>
            <Button
              onClick={() => {
                forgetQrToken();
                void navigate(homeFor(user.role), { replace: true });
              }}
            >
              {AUTH.qrStay}
            </Button>
          </div>
        </div>
      </AuthFrame>
    );
  }
  return (
    <AuthFrame title={AUTH.qrTitle}>
      <div className={styles.center}>
        <Spinner label={AUTH.qrSending} />
      </div>
    </AuthFrame>
  );
}
