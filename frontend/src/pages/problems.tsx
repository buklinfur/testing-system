/** The pages of «something is wrong»: not found, no access, the server is down, and the error boundary of routes. */
import { isRouteErrorResponse, Link, useRouteError } from "react-router";

import { AppShell } from "../layout/AppShell.tsx";
import { usePageTitle } from "../layout/usePageTitle.ts";
import { ACCESS, AUTH, PROBLEM } from "../strings.ts";
import { Button } from "../ui/Button.tsx";
import { EmptyState } from "../ui/EmptyState.tsx";
import { ErrorState } from "../ui/ErrorState.tsx";

export function NotFoundView() {
  usePageTitle(ACCESS.notFoundTitle);
  return (
    <EmptyState title={ACCESS.notFoundTitle} action={<Link to="/">{ACCESS.home}</Link>}>
      {ACCESS.notFound}
    </EmptyState>
  );
}

export function ForbiddenView() {
  usePageTitle(ACCESS.forbiddenTitle);
  return (
    <ErrorState title={ACCESS.forbiddenTitle}>
      <p>{ACCESS.forbidden}</p>
      <p>
        <Link to="/">{ACCESS.home}</Link>
      </p>
    </ErrorState>
  );
}

/** status 0 or 5xx where the page cannot go on without the server. */
export function ServerDownView({ onRetry }: { onRetry: () => void }) {
  usePageTitle(PROBLEM.serverDownTitle);
  return (
    <ErrorState title={PROBLEM.serverDownTitle} onRetry={onRetry}>
      {AUTH.serverDown}
    </ErrorState>
  );
}

/** A chunk of an older build is gone from the server (a new version was installed while the tab was open). */
function isStaleChunk(error: unknown): boolean {
  return (
    error instanceof Error &&
    /dynamically imported module|Importing a module script failed|error loading dynamically imported/i.test(error.message)
  );
}

function reload() {
  window.location.reload();
}

/** The error boundary of the routes: a render error or a lazy chunk that failed to load. */
export function RouteError() {
  const error = useRouteError();
  usePageTitle(PROBLEM.crashedTitle);
  if (isRouteErrorResponse(error) && error.status === 404) {
    return (
      <AppShell nav={[]}>
        <NotFoundView />
      </AppShell>
    );
  }
  return (
    <AppShell nav={[]}>
      <ErrorState title={PROBLEM.crashedTitle}>
        <p>{isStaleChunk(error) ? PROBLEM.newVersion : PROBLEM.crashed}</p>
        <p>
          <Button kind="primary" onClick={reload}>
            {PROBLEM.reload}
          </Button>
        </p>
      </ErrorState>
    </AppShell>
  );
}
