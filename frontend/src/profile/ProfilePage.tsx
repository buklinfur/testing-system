/** /profile for both roles: who I am, the time zone, the password, the theme (the only place for it on a phone). */
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState, type SubmitEvent } from "react";

import { data, studentApi } from "../api/client.ts";
import { ApiError } from "../api/errors.ts";
import { AccountBox } from "../auth/RoleGate.tsx";
import { failureKind, formatWait } from "../auth/login-machine.ts";
import { ME_KEY, meFromSession, useMe, type UserOut } from "../auth/session.ts";
import { usePageTitle } from "../layout/usePageTitle.ts";
import { AUTH, NAV, PROFILE } from "../strings.ts";
import { clockIn, effectiveZone, browserZone, searchZones, ZONE_NAMES_RU } from "../time/time.ts";
import { Button } from "../ui/Button.tsx";
import { TextInput } from "../ui/Field.tsx";
import { ModuleBlock } from "../ui/ModuleBlock.tsx";
import { ThemeSwitch } from "../ui/ThemeSwitch.tsx";
import { useToast } from "../ui/Toast.tsx";
import { MIN_LENGTH, policyMessage, precheck } from "./password-policy.ts";
import styles from "./Profile.module.css";

function initials(name: string): string {
  const words = name.trim().split(/\s+/).filter((w) => w !== "");
  return words.slice(0, 2).map((w) => w[0]?.toUpperCase() ?? "").join("") || "?";
}

export function ProfilePage() {
  usePageTitle(NAV.profile);
  const me = useMe();
  if (me.data?.state !== "active") return null; // RoleGate shows the page only to an active session
  const { user } = me.data;
  return (
    <div className={styles.page}>
      <div className={styles.column}>
        <ModuleBlock title={NAV.profile}>
          <div className={styles.card}>
            <div className={styles.avatar} aria-hidden="true">
              {initials(user.display_name)}
            </div>
            <p className={styles.name}>{user.display_name}</p>
            <span className={styles.login}>{user.login}</span>
            <span>{user.role === "admin" ? PROFILE.admin : PROFILE.student}</span>
          </div>
        </ModuleBlock>
        <ModuleBlock title={PROFILE.appearanceTitle} color="green">
          <ThemeSwitch />
        </ModuleBlock>
        <ModuleBlock title={PROFILE.accountTitle} color="orange">
          <div className={styles.actions}>
            <AccountBox user={user} />
          </div>
        </ModuleBlock>
      </div>
      <div className={styles.column}>
        <ZoneBlock user={user} />
        <PasswordBlock user={user} />
      </div>
    </div>
  );
}

const FAILURE_TEXT = { network: AUTH.network, server: AUTH.server, refused: AUTH.refused } as const;

function problemText(error: unknown): string {
  return error instanceof ApiError ? FAILURE_TEXT[failureKind(error)] : AUTH.server;
}

function ZoneBlock({ user }: { user: UserOut }) {
  const queryClient = useQueryClient();
  const toast = useToast();
  const browser = browserZone();
  const [query, setQuery] = useState("");
  const [choice, setChoice] = useState<string | null>(user.timezone);
  const save = useMutation({
    mutationFn: (timezone: string | null) => data(studentApi.PUT("/api/auth/profile", { body: { timezone } })),
    onSuccess: (session) => {
      queryClient.setQueryData(ME_KEY, meFromSession(session));
      toast.show(PROFILE.zoneSaved, "success");
    },
  });
  const shown = effectiveZone(user, browser);
  const found = searchZones(query);
  const options = choice !== null && !found.includes(choice) ? [choice, ...found] : found;
  const error =
    save.error instanceof ApiError && save.error.code === "timezone_invalid" ? PROFILE.zoneInvalid : save.isError ? problemText(save.error) : null;

  const label = (zone: string) => {
    const ru = ZONE_NAMES_RU[zone];
    return ru === undefined || ru === zone ? zone : ru;
  };

  return (
    <ModuleBlock title={PROFILE.zoneTitle}>
      <div className={styles.form}>
        <p className={styles.note}>{PROFILE.zoneNow(shown, clockIn(shown))}</p>
        {error === null ? null : (
          <p className={styles.alert} role="alert">
            {error}
          </p>
        )}
        <TextInput
          label={PROFILE.zoneSearch}
          hint={PROFILE.zoneSearchHint}
          type="search"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
          }}
          autoComplete="off"
          spellCheck={false}
        />
        <fieldset className={styles.zones}>
          <legend className="visually-hidden">{PROFILE.zoneTitle}</legend>
          <label className={styles.zone}>
            <input
              type="radio"
              name="zone"
              checked={choice === null}
              onChange={() => {
                setChoice(null);
              }}
            />
            <span className={styles.zoneName}>{PROFILE.zoneBrowser(browser)}</span>
            <span className={styles.zoneClock}>{clockIn(browser)}</span>
          </label>
          {options.map((zone) => (
            <label key={zone} className={styles.zone}>
              <input
                type="radio"
                name="zone"
                checked={choice === zone}
                onChange={() => {
                  setChoice(zone);
                }}
              />
              <span className={styles.zoneName}>
                {label(zone)} {label(zone) === zone ? null : <span className={styles.zoneId}>{zone}</span>}
              </span>
              <span className={styles.zoneClock}>{clockIn(zone)}</span>
            </label>
          ))}
          {options.length === 0 ? <p className={styles.note}>{PROFILE.zoneNone}</p> : null}
        </fieldset>
        <div className={styles.actions}>
          <Button
            kind="primary"
            disabled={save.isPending || choice === user.timezone}
            onClick={() => {
              save.mutate(choice);
            }}
          >
            {PROFILE.zoneSave}
          </Button>
        </div>
      </div>
    </ModuleBlock>
  );
}

function PasswordBlock({ user }: { user: UserOut }) {
  const queryClient = useQueryClient();
  const toast = useToast();
  const isAdmin = user.role === "admin";
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [repeat, setRepeat] = useState("");
  const [code, setCode] = useState("");
  const [problem, setProblem] = useState<string | null>(null);
  const change = useMutation({
    mutationFn: () =>
      data(
        studentApi.POST("/api/auth/password", {
          body: { current_password: current, new_password: next, ...(isAdmin ? { totp_code: code } : {}) },
        }),
      ),
    onSuccess: (session) => {
      queryClient.setQueryData(ME_KEY, meFromSession(session));
      setCurrent("");
      setNext("");
      setRepeat("");
      setCode("");
      toast.show(PROFILE.changed, "success");
    },
    onError: (error) => {
      setCode("");
      if (!(error instanceof ApiError)) {
        setProblem(AUTH.server);
      } else if (error.status === 422 && error.code === "password_policy") {
        setProblem(policyMessage(error.message));
      } else if (error.status === 403 && error.code === "invalid_credentials") {
        setProblem(isAdmin ? PROFILE.wrongCurrentOrCode : PROFILE.wrongCurrent);
      } else if (error.status === 429) {
        setProblem(`${AUTH.lockedLead} ${formatWait(error.retryAfterS ?? 60)}.`);
      } else if (error.status === 401) {
        setProblem(PROFILE.sessionGone);
        void queryClient.invalidateQueries({ queryKey: ME_KEY });
      } else {
        setProblem(problemText(error));
      }
    },
  });

  function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const early = precheck(next, user.login, user.role) ?? (next === repeat ? null : PROFILE.mismatch);
    setProblem(early);
    if (early === null) change.mutate();
  }

  const ready = current !== "" && next !== "" && repeat !== "" && (!isAdmin || code.length === 6);
  return (
    <ModuleBlock title={PROFILE.passwordTitle} color="orange">
      <form className={styles.form} onSubmit={submit} noValidate>
        {problem === null ? null : (
          <p className={styles.alert} role="alert">
            {problem}
          </p>
        )}
        {/* lets password managers tie the new password to the account */}
        <input type="text" name="username" autoComplete="username" value={user.login} readOnly hidden />
        <TextInput
          label={PROFILE.current}
          type="password"
          autoComplete="current-password"
          value={current}
          onChange={(e) => {
            setCurrent(e.target.value);
          }}
        />
        <TextInput
          label={PROFILE.next}
          hint={PROFILE.nextHint(MIN_LENGTH[user.role])}
          type="password"
          autoComplete="new-password"
          value={next}
          onChange={(e) => {
            setNext(e.target.value);
          }}
        />
        <TextInput
          label={PROFILE.repeat}
          type="password"
          autoComplete="new-password"
          value={repeat}
          onChange={(e) => {
            setRepeat(e.target.value);
          }}
        />
        {isAdmin ? (
          <TextInput
            label={PROFILE.code}
            hint={AUTH.codeHint}
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
            value={code}
            onChange={(e) => {
              setCode(e.target.value.replace(/\D/g, "").slice(0, 6));
            }}
          />
        ) : null}
        <div className={styles.actions}>
          <Button kind="primary" type="submit" disabled={change.isPending || !ready}>
            {change.isPending ? PROFILE.changing : PROFILE.change}
          </Button>
        </div>
      </form>
    </ModuleBlock>
  );
}
