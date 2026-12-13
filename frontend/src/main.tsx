import { QueryClientProvider } from "@tanstack/react-query";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { createBrowserRouter, type RouteObject } from "react-router";
import { RouterProvider } from "react-router/dom";

import { createQueryClient } from "./api/query.ts";
import { App } from "./App.tsx";
import "./styles/fonts.css";
import "./styles/tokens.css";
import "./styles/base.css";
import "./styles/gel.css";
import "./styles/motion.css";
import { watchVisibility } from "./theme/visibility.ts";
import { ToastProvider } from "./ui/Toast.tsx";

const root = document.getElementById("root");
if (root === null) throw new Error("index.html has no #root");

// every animation stops on a hidden tab (styles/motion.css)
watchVisibility();

const queryClient = createQueryClient();
// library mode of React Router (D-108); the routes of the roles come with the login (5.1b)
const routes: RouteObject[] = [{ path: "*", element: <App /> }];
// the style sheet of the shell (/dev/kit): only in the dev server, never in the build (import.meta.env.DEV is false
// there, so the branch and its dynamic import are dropped)
if (import.meta.env.DEV) {
  routes.unshift({
    path: "/dev/kit",
    lazy: async () => ({ Component: (await import("./dev/kit/KitPage.tsx")).KitPage }),
  });
}
const router = createBrowserRouter(routes);

createRoot(root).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <ToastProvider>
        <RouterProvider router={router} />
      </ToastProvider>
    </QueryClientProvider>
  </StrictMode>,
);
