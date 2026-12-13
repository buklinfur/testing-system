import { GRADE, SUBMISSION_STATUS, VERDICT, VERDICT_SHORT, type VerdictCode } from "../strings.ts";
import { Capsule, Code, type GelKind } from "./Capsule.tsx";

const CODES = new Set<string>(Object.keys(VERDICT_SHORT));
/** Verdicts shown as a code (mono) with the number of the failed test; the rest are words. */
const AS_CODE = new Set<string>(["WA", "PE", "TL", "ML", "RE", "CE", "OL"]);

/** The colour of a verdict: passed — green, partial — orange, not run — grey, the system's fault — slate, else red. */
export function verdictGel(code: string): GelKind {
  switch (code) {
    case "OK":
      return "success";
    case "PARTIAL":
      return "partial";
    case "SKIPPED":
      return "muted";
    case "IE":
      return "sys";
    default:
      return CODES.has(code) ? "danger" : "sys";
  }
}

export interface VerdictBadgeProps {
  /** A verdict code of the server; an unknown one is shown as is. */
  verdict: string;
  /** The number of the first failed test, when the feedback shows it. */
  testNo?: number | null;
  /** Points of a partial solution, in the points of the contest. */
  score?: number | null;
  maxScore?: number | null;
  /** verdict_text of the server, for the tooltip. */
  title?: string;
  /** A sparkle on a passed verdict (once, when it has just arrived). */
  celebrate?: boolean;
}

/** The verdict of a submission as a gel capsule. Colour is never the only carrier: the label always says it. */
export function VerdictBadge({ verdict, testNo, score, maxScore, title, celebrate = false }: VerdictBadgeProps) {
  const known = CODES.has(verdict);
  const label = known ? VERDICT_SHORT[verdict as VerdictCode] : verdict;
  const withTest = AS_CODE.has(verdict) && testNo !== null && testNo !== undefined;
  const withPoints =
    verdict === "PARTIAL" && score !== null && score !== undefined && maxScore !== null && maxScore !== undefined;
  return (
    <Capsule gel={verdictGel(verdict)} sparkle={celebrate && verdict === "OK"} {...(title === undefined ? {} : { title })}>
      {AS_CODE.has(verdict) || !known ? <Code>{label}</Code> : label}
      {withTest ? <span>&nbsp;·&nbsp;{VERDICT.test(testNo)}</span> : null}
      {withPoints ? <span>&nbsp;{VERDICT.points(score, maxScore)}</span> : null}
    </Capsule>
  );
}

/** A submission without a verdict yet: in the queue, or being judged (a running highlight). */
export function StatusBadge({ status }: { status: "queued" | "judging" }) {
  return (
    <Capsule gel="wait" running={status === "judging"}>
      {SUBMISSION_STATUS[status]}
    </Capsule>
  );
}

export type GradeProps =
  | { kind: "points"; score: number; max: number }
  | { kind: "passed"; passed: boolean };

/** The grade of a manual work: the same capsule with the points or «passed». */
export function GradeBadge(props: GradeProps & { celebrate?: boolean }) {
  if (props.kind === "points") {
    return (
      <Capsule gel="grade" title={GRADE.label}>
        <Code>{GRADE.points(props.score, props.max)}</Code>
      </Capsule>
    );
  }
  return (
    <Capsule gel={props.passed ? "success" : "danger"} sparkle={props.passed && props.celebrate === true}>
      {props.passed ? GRADE.passed : GRADE.failed}
    </Capsule>
  );
}

/** A place in the standings: the first three in gold, silver and bronze gel; the rest a plain mono number. */
export function PlaceBadge({ place }: { place: number }) {
  const gel: GelKind | null = place === 1 ? "gold" : place === 2 ? "silver" : place === 3 ? "bronze" : null;
  if (gel === null) return <Code>{String(place)}</Code>;
  return (
    <Capsule gel={gel}>
      <Code>{String(place)}</Code>
    </Capsule>
  );
}
