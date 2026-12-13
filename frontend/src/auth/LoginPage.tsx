import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useReducer, useState, type SubmitEvent } from "react";
import { Navigate, useSearchParams } from "react-router";

import { data, studentApi } from "../api/client.ts";
import { usePageTitle } from "../layout/usePageTitle.ts";
import { AUTH } from "../strings.ts";
import { Button } from "../ui/Button.tsx";
import { ServerDownView } from "../pages/problems.tsx";
import { TextInput } from "../ui/Field.tsx";
import { Spinner } from "../ui/Spinner.tsx";
import styles from "./Auth.module.css";
import { AuthFrame } from "./AuthFrame.tsx";
import { formatWait, initialLogin, loginReducer, type LoginProblem } from "./login-machine.ts";
import { logoutRequest } from "./logout.ts";
import { safeNext } from "./next.ts";
import { afterLogin, ME_KEY, meFromSession, useMe, type Me } from "./session.ts";

const PROBLEM_TEXT: Readonly<Record<LoginProblem, string>> = {
  invalid_password: AUTH.invalidPassword,
  invalid_code: AUTH.invalidCode,
  mfa_expired: AUTH.mfaExpired,
  network: AUTH.network,
  server: AUTH.server,
  refused: AUTH.refused,
};

/** /login: password, then the TOTP code for an admin (also after a reload in the middle: me says mfa_pending). */
export function LoginPage() {
  usePageTitle(AUTH.title);
  const me = useMe();
  const [params] = useSearchParams();
  const next = safeNext(params.get("next"), window.location.origin);
  if (me.isPending) {
    return (
      <AuthFrame title={AUTH.title}>
        <Spinner />
      </AuthFrame>
    );
  }
  if (me.isError) {
    return (
      <AuthFrame title={AUTH.title}>
        <ServerDownView onRetry={() => void me.refetch()} />
      </AuthFrame>
    );
  }
  if (me.data.state === "active") return <Navigate to={afterLogin(me.data.user.role, next)} replace />;
  return <LoginForm startAtCode={me.data.state === "mfa_pending"} />;
}

function LoginForm({ startAtCode }: { startAtCode: boolean }) {
  const queryClient = useQueryClient();
  const [state, dispatch] = useReducer(loginReducer, startAtCode ? "totp" : "password", initialLogin);
  const [login, setLogin] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const locked = state.lockedUntil !== null;

  useEffect(() => {
    if (!locked) return;
    const timer = window.setInterval(() => {
      dispatch({ type: "tick", now: Date.now() });
    }, 1000);
    return () => {
      window.clearInterval(timer);
    };
  }, [locked]);

  useEffect(() => {
    // another tab finished the login (409): ask the server who we are now
    if (state.step === "done") void queryClient.invalidateQueries({ queryKey: ME_KEY });
  }, [state.step, queryClient]);

  function signedIn(me: Me) {
    queryClient.setQueryData(ME_KEY, me);
    dispatch({ type: "session", state: me.state === "active" ? "active" : "mfa_pending" });
  }

  async function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (state.busy || locked) return;
    dispatch({ type: "submit" });
    try {
      const session =
        state.step === "totp"
          ? await data(studentApi.POST("/api/auth/totp", { body: { code } }))
          : await data(studentApi.POST("/api/auth/login", { body: { login, password } }));
      signedIn(meFromSession(session));
    } catch (error) {
      if (state.step === "totp") setCode("");
      dispatch({ type: "failed", error, now: Date.now() });
    }
  }

  async function back() {
    try {
      await logoutRequest();
    } catch {
      // the half-done session expires by itself
    }
    queryClient.setQueryData(ME_KEY, { state: "guest" } satisfies Me);
    setCode("");
    dispatch({ type: "back" });
  }

  const alert = locked ? (
    <p className={styles.alert} role="alert">
      {AUTH.lockedLead} <span className={styles.wait}>{formatWait(state.lockedS)}</span>.
    </p>
  ) : state.problem === null ? null : (
    <p className={styles.alert} role="alert">
      {PROBLEM_TEXT[state.problem]}
    </p>
  );

  if (state.step === "totp") {
    return (
      <AuthFrame title={AUTH.totpTitle}>
        <form className={styles.form} onSubmit={(e) => void submit(e)} noValidate>
          {alert}
          <TextInput
            label={AUTH.code}
            hint={AUTH.codeHint}
            className={styles.code}
            value={code}
            onChange={(e) => {
              setCode(e.target.value.replace(/\D/g, "").slice(0, 6));
            }}
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="[0-9]*"
            maxLength={6}
            required
            autoFocus
          />
          <div className={styles.actions}>
            <Button kind="primary" type="submit" disabled={state.busy || locked || code.length !== 6}>
              {state.busy ? AUTH.checking : AUTH.confirm}
            </Button>
            <Button onClick={() => void back()} disabled={state.busy}>
              {AUTH.back}
            </Button>
          </div>
        </form>
      </AuthFrame>
    );
  }

  return (
    <AuthFrame title={AUTH.title}>
      <form className={styles.form} onSubmit={(e) => void submit(e)} noValidate>
        {alert}
        <TextInput
          label={AUTH.login}
          value={login}
          onChange={(e) => {
            setLogin(e.target.value);
          }}
          name="username"
          autoComplete="username"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          required
          autoFocus
        />
        <TextInput
          label={AUTH.password}
          type="password"
          value={password}
          onChange={(e) => {
            setPassword(e.target.value);
          }}
          name="password"
          autoComplete="current-password"
          required
        />
        <div className={styles.actions}>
          <Button kind="primary" type="submit" disabled={state.busy || locked || login === "" || password === ""}>
            {state.busy ? AUTH.busy : AUTH.submit}
          </Button>
        </div>
        <p className={styles.note}>{AUTH.qrHint}</p>
      </form>
    </AuthFrame>
  );
}
