/**
 * The routes of the app (D-112). The login pages are in the main chunk (the first screen of a guest); the student's
 * sections and the admin part are lazy chunks of their own, behind RoleGate.
 */
import { Navigate, type RouteObject } from "react-router";

import { RoleGate, WaitingShell } from "./auth/RoleGate.tsx";
import { LoginPage } from "./auth/LoginPage.tsx";
import { QrLoginPage } from "./auth/QrLoginPage.tsx";
import { loginUrl } from "./auth/next.ts";
import { homeFor, useMe } from "./auth/session.ts";
import { AppShell } from "./layout/AppShell.tsx";
import { navFor } from "./layout/nav.ts";
import { NotFoundView, RouteError, ServerDownView } from "./pages/problems.tsx";

/** «/»: the home of the role, or the login. */
function Home() {
  const me = useMe();
  if (me.isError) {
    return (
      <AppShell nav={[]}>
        <ServerDownView onRetry={() => void me.refetch()} />
      </AppShell>
    );
  }
  if (me.isPending) return <WaitingShell />;
  return <Navigate to={me.data.state === "active" ? homeFor(me.data.user.role) : loginUrl(window.location)} replace />;
}

/** An unknown address: the sections of the role when someone is signed in, none for a guest. */
function NotFound() {
  const me = useMe();
  const nav = me.data?.state === "active" ? navFor(me.data.user.role) : [];
  return (
    <AppShell nav={nav}>
      <NotFoundView />
    </AppShell>
  );
}

const student = (name: "ContestStubPage" | "FeedPage" | "WorksPage" | "MaterialsPage") => async () => ({
  Component: (await import("./student/pages.tsx"))[name],
});

export const routes: RouteObject[] = [
  {
    path: "/",
    HydrateFallback: WaitingShell,
    ErrorBoundary: RouteError,
    children: [
      { index: true, element: <Home /> },
      { path: "login", element: <LoginPage /> },
      { path: "login/qr", element: <QrLoginPage /> },
      {
        element: <RoleGate area="student" />,
        children: [
          {
            path: "contests",
            lazy: async () => ({ Component: (await import("./student/contests/ContestsPage.tsx")).ContestsPage }),
          },
          { path: "contests/:slug", lazy: student("ContestStubPage") },
          { path: "feed", lazy: student("FeedPage") },
          { path: "works", lazy: student("WorksPage") },
          { path: "materials", lazy: student("MaterialsPage") },
        ],
      },
      {
        element: <RoleGate area="any" />,
        children: [
          {
            path: "profile",
            lazy: async () => ({ Component: (await import("./profile/ProfilePage.tsx")).ProfilePage }),
          },
        ],
      },
      {
        path: "admin",
        element: <RoleGate area="admin" />,
        children: [
          {
            index: true,
            lazy: async () => ({ Component: (await import("./admin/pages.tsx")).AdminHomePage }),
          },
          { path: "*", element: <NotFoundView /> },
        ],
      },
      { path: "*", element: <NotFound /> },
    ],
  },
];
