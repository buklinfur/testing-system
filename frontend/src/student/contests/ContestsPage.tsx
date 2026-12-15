/** /contests: the student's contests — running, upcoming, over — with entering by code and the personal start. */
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState, type SubmitEvent } from "react";
import { Link } from "react-router";

import { ApiError } from "../../api/errors.ts";
import { useMe } from "../../auth/session.ts";
import { usePageTitle } from "../../layout/usePageTitle.ts";
import { CONTESTS, NAV } from "../../strings.ts";
import { formatCountdown, formatDuration, serverNow } from "../../time/clock.ts";
import { effectiveZone, formatDateTime } from "../../time/time.ts";
import { useServerTick } from "../../time/useServerTick.ts";
import { Button } from "../../ui/Button.tsx";
import { Capsule } from "../../ui/Capsule.tsx";
import { ConfirmDialog } from "../../ui/ConfirmDialog.tsx";
import { EmptyState } from "../../ui/EmptyState.tsx";
import { ErrorState } from "../../ui/ErrorState.tsx";
import { TextInput } from "../../ui/Field.tsx";
import { ModuleBlock } from "../../ui/ModuleBlock.tsx";
import { Skeleton } from "../../ui/Skeleton.tsx";
import { useToast } from "../../ui/Toast.tsx";
import { CONTESTS_KEY, contestKey, enterContest, refusalText, startContest, useContests } from "./api.ts";
import styles from "./Contests.module.css";
import { byPhase, cleanCode, countdownTo, deadlines, rowAction, rowTime, type ContestRow } from "./model.ts";

const PARTS = [
  { phase: "running", title: CONTESTS.running, color: "orange" },
  { phase: "before", title: CONTESTS.before, color: "blue" },
  { phase: "over", title: CONTESTS.over, color: "green" },
] as const;

export function ContestsPage() {
  usePageTitle(NAV.contests);
  const list = useContests();
  const queryClient = useQueryClient();
  const items = list.data?.items ?? [];
  // one refetch per tick in which a start or an end passed, however many; a failure — the usual retries, no loop
  const now = useServerTick(deadlines(items), () => {
    void queryClient.invalidateQueries({ queryKey: CONTESTS_KEY });
  });
  if (list.isPending) {
    return (
      <ModuleBlock title={NAV.contests} color="orange">
        <Skeleton lines={4} />
      </ModuleBlock>
    );
  }
  if (list.isError) {
    return (
      <ModuleBlock title={NAV.contests} color="orange">
        <ErrorState onRetry={() => void list.refetch()}>{refusalText(list.error)}</ErrorState>
      </ModuleBlock>
    );
  }
  if (items.length === 0) {
    return (
      <ModuleBlock title={NAV.contests} color="orange">
        <EmptyState title={CONTESTS.emptyTitle}>{CONTESTS.empty}</EmptyState>
      </ModuleBlock>
    );
  }
  const parts = byPhase(items);
  return (
    <div className={styles.page}>
      {PARTS.map(({ phase, title, color }) =>
        parts[phase].length === 0 ? null : (
          <ModuleBlock key={phase} title={title} color={color}>
            <ul className={styles.list}>
              {parts[phase].map((row) => (
                <li key={row.slug}>
                  <ContestRowView row={row} now={now} />
                </li>
              ))}
            </ul>
          </ModuleBlock>
        ),
      )}
    </div>
  );
}

function useZone(): string {
  const me = useMe();
  return effectiveZone(me.data?.state === "active" ? me.data.user : null);
}

function Chips({ row }: { row: ContestRow }) {
  const chips: { text: string; gel: "default" | "primary" | "success" | "muted" }[] = [];
  if (row.access_mode === "code" || (row.access_mode === "code_or_groups" && !row.has_access)) {
    chips.push({ text: CONTESTS.byCode, gel: "default" });
  }
  if (row.access_mode === "groups" || (row.access_mode === "code_or_groups" && row.has_access)) {
    chips.push({ text: CONTESTS.forGroup, gel: "default" });
  }
  if (row.timing_mode === "personal" && row.personal_duration !== null) {
    chips.push({ text: CONTESTS.personal(formatDuration(row.personal_duration)), gel: "primary" });
  }
  if (row.mode === "own_results") chips.push({ text: CONTESTS.ownResults, gel: "muted" });
  else if (row.joined && row.has_access) chips.push({ text: CONTESTS.joined, gel: "success" });
  if (chips.length === 0) return null;
  return (
    <div className={styles.chips}>
      {chips.map((c) => (
        <Capsule key={c.text} gel={c.gel}>
          {c.text}
        </Capsule>
      ))}
    </div>
  );
}

function TimeLine({ row, now }: { row: ContestRow; now: number }) {
  const zone = useZone();
  const at = (iso: string) => formatDateTime(iso, zone, new Date(now));
  const time = rowTime(row, now);
  const left = countdownTo(time, now);
  const count = left === null ? null : <span className={styles.countdown}>{formatCountdown(left)}</span>;
  switch (time.kind) {
    case "starts":
      return (
        <p className={styles.time}>
          {CONTESTS.starts(at(time.at))}
          {count === null ? null : <> · {CONTESTS.startsIn} {count}</>}
        </p>
      );
    case "ends":
      return (
        <p className={styles.time}>
          {CONTESTS.ends(at(time.at))}
          {count === null ? null : <> · {CONTESTS.endsIn} {count}</>}
        </p>
      );
    case "no_end":
      return <p className={styles.time}>{CONTESTS.noEnd}</p>;
    case "start_until":
      return <p className={styles.time}>{time.at === null ? CONTESTS.startAnytime : CONTESTS.startUntil(at(time.at))}</p>;
    case "my_time":
      return (
        <p className={styles.time}>
          {CONTESTS.myTime} {count}
        </p>
      );
    case "my_time_over":
      return <p className={styles.time}>{CONTESTS.myTimeOver}</p>;
    case "ended":
      return <p className={styles.time}>{time.at === null ? CONTESTS.endedNoDate : CONTESTS.ended(at(time.at))}</p>;
  }
}

function ContestRowView({ row, now }: { row: ContestRow; now: number }) {
  const action = rowAction(row);
  return (
    <article className={styles.row}>
      <div className={styles.main}>
        <h3 className={styles.title}>
          <Link to={`/contests/${encodeURIComponent(row.slug)}`}>{row.title}</Link>
        </h3>
        <Chips row={row} />
        <TimeLine row={row} now={now} />
      </div>
      {action === "none" ? null : (
        <div className={styles.action}>
          {action === "code" ? <CodeForm row={row} now={now} /> : null}
          {action === "join" ? <JoinButton row={row} /> : null}
          {action === "start" ? <StartButton row={row} /> : null}
        </div>
      )}
    </article>
  );
}

/** After entering or starting: the page the server gave back, a fresh list, a word to the student. */
function useAfter() {
  const queryClient = useQueryClient();
  const toast = useToast();
  return (page: { slug: string }, message: string) => {
    queryClient.setQueryData(contestKey(page.slug), page);
    void queryClient.invalidateQueries({ queryKey: CONTESTS_KEY, exact: true });
    toast.show(message, "success");
  };
}

function CodeForm({ row, now }: { row: ContestRow; now: number }) {
  const after = useAfter();
  const [code, setCode] = useState("");
  const [lockedUntil, setLockedUntil] = useState<number | null>(null);
  const enter = useMutation({
    mutationFn: (typed: string) => enterContest(row.slug, typed),
    onSuccess: (page) => {
      after(page, page.entered === "rejoin_with_code" ? CONTESTS.rejoined : CONTESTS.entered);
    },
    onError: (error) => {
      if (error instanceof ApiError && error.code === "rate_limited" && error.retryAfterS !== null) {
        setLockedUntil(serverNow() + error.retryAfterS * 1000);
      }
    },
  });
  const leftS = lockedUntil === null ? 0 : Math.max(0, Math.ceil((lockedUntil - now) / 1000));
  const locked = leftS > 0;
  const shownError = enter.isError && !(enter.error instanceof ApiError && enter.error.code === "rate_limited" && !locked)
    ? refusalText(enter.error, locked ? leftS : null)
    : undefined;
  const submit = (e: SubmitEvent<HTMLFormElement>) => {
    e.preventDefault();
    const typed = cleanCode(code);
    if (typed === "" || locked || enter.isPending) return;
    enter.mutate(typed);
  };
  return (
    <form className={styles.codeForm} onSubmit={submit} noValidate>
      <TextInput
        label={CONTESTS.codeLabel}
        hint={CONTESTS.codeHint}
        error={shownError}
        value={code}
        onChange={(e) => {
          setCode(e.target.value);
        }}
        name="invite-code"
        autoComplete="off"
        autoCapitalize="off"
        autoCorrect="off"
        spellCheck={false}
        enterKeyHint="go"
        maxLength={64}
      />
      <Button type="submit" kind="primary" disabled={locked || enter.isPending || cleanCode(code) === ""}>
        {CONTESTS.codeEnter}
      </Button>
    </form>
  );
}

function JoinButton({ row }: { row: ContestRow }) {
  const after = useAfter();
  const join = useMutation({
    mutationFn: () => enterContest(row.slug),
    onSuccess: (page) => {
      after(page, CONTESTS.entered);
    },
  });
  return (
    <div className={styles.buttonAction}>
      <Button kind="primary" onClick={() => { join.mutate(); }} disabled={join.isPending}>
        {CONTESTS.join}
      </Button>
      {join.isError ? <p className={styles.error}>{refusalText(join.error)}</p> : null}
    </div>
  );
}

export function StartDialogText({ row, zone }: { row: ContestRow; zone: string }) {
  return (
    <>
      <p>{CONTESTS.startWindow(formatDuration(row.personal_duration ?? 0))}</p>
      {row.ends_at === null ? null : <p>{CONTESTS.startLimit(formatDateTime(row.ends_at, zone))}</p>}
      <p className={styles.warning}>{CONTESTS.startWarning}</p>
    </>
  );
}

function StartButton({ row }: { row: ContestRow }) {
  const after = useAfter();
  const zone = useZone();
  const [asking, setAsking] = useState(false);
  const start = useMutation({
    mutationFn: () => startContest(row.slug, row.joined),
    onSuccess: (page) => {
      setAsking(false);
      after(page, CONTESTS.started);
    },
  });
  return (
    <div className={styles.buttonAction}>
      <Button kind="primary" onClick={() => { start.reset(); setAsking(true); }}>
        {CONTESTS.start}
      </Button>
      <ConfirmDialog
        open={asking}
        title={CONTESTS.startTitle(row.title)}
        confirmLabel={CONTESTS.startConfirm}
        busy={start.isPending}
        onConfirm={() => { start.mutate(); }}
        onCancel={() => { setAsking(false); }}
      >
        <StartDialogText row={row} zone={zone} />
        {start.isError ? <p className={styles.error} role="alert">{refusalText(start.error)}</p> : null}
      </ConfirmDialog>
    </div>
  );
}
