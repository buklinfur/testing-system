import { QueryClientProvider } from "@tanstack/react-query";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { createBrowserRouter } from "react-router";
import { RouterProvider } from "react-router/dom";

import { createQueryClient } from "./api/query.ts";
import { captureQrToken } from "./auth/qr-token.ts";
import { watchSignedOut } from "./auth/signed-out.ts";
import { routes } from "./routes.tsx";
import "./styles/fonts.css";
import "./styles/tokens.css";
import "./styles/base.css";
import "./styles/gel.css";
import "./styles/motion.css";
import { watchVisibility } from "./theme/visibility.ts";
import { ToastProvider } from "./ui/Toast.tsx";

const root = document.getElementById("root");
if (root === null) throw new Error("index.html has no #root");

// the token of /login/qr#… leaves the address bar before anything else runs (auth/qr-token.ts)
captureQrToken(window.location, window.history);
// every animation stops on a hidden tab (styles/motion.css)
watchVisibility();

const queryClient = createQueryClient();
// library mode of React Router (D-108); the routes of the roles: routes.tsx (D-112).
// The style sheet of the shell (/dev/kit): only in the dev server, never in the build (import.meta.env.DEV is false
// there, so the branch and its dynamic import are dropped).
const router = createBrowserRouter(
  import.meta.env.DEV
    ? [{ path: "/dev/kit", lazy: async () => ({ Component: (await import("./dev/kit/KitPage.tsx")).KitPage }) }, ...routes]
    : routes,
);
// a 401 outside /api/auth: forget the session and go to the login page (never from a login page to itself)
watchSignedOut(router, queryClient);

createRoot(root).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <ToastProvider>
        <RouterProvider router={router} />
      </ToastProvider>
    </QueryClientProvider>
  </StrictMode>,
);
