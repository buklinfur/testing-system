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
import { usePageTitle } from "./layout/usePageTitle.ts";
import { ACCESS } from "./strings.ts";
import { EmptyState } from "./ui/EmptyState.tsx";

/** «/»: the home of the role, or the login. */
function Home() {
  const me = useMe();
  if (me.isPending || me.isError) return <WaitingShell />;
  return <Navigate to={me.data.state === "active" ? homeFor(me.data.user.role) : loginUrl(window.location)} replace />;
}

/** Stage 6 makes it a page of its own; for now the shell with a short note. */
function NotFound() {
  usePageTitle(ACCESS.notFoundTitle);
  const me = useMe();
  const nav = me.data?.state === "active" ? navFor(me.data.user.role) : [];
  return (
    <AppShell nav={nav}>
      <EmptyState title={ACCESS.notFoundTitle}>{ACCESS.notFound}</EmptyState>
    </AppShell>
  );
}

const student = (name: "ContestsPage" | "FeedPage" | "WorksPage" | "MaterialsPage") => async () => ({
  Component: (await import("./student/pages.tsx"))[name],
});

export const routes: RouteObject[] = [
  {
    path: "/",
    HydrateFallback: WaitingShell,
    children: [
      { index: true, element: <Home /> },
      { path: "login", element: <LoginPage /> },
      { path: "login/qr", element: <QrLoginPage /> },
      {
        element: <RoleGate area="student" />,
        children: [
          { path: "contests", lazy: student("ContestsPage") },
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
          { path: "*", element: <EmptyState>{ACCESS.adminSoon}</EmptyState> },
        ],
      },
      { path: "*", element: <NotFound /> },
    ],
  },
];
