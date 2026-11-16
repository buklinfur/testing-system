/// <reference types="vitest/config" />
// Vite: the dev server on localhost:5173 proxies /api to the public app (python -m app.public_main, 127.0.0.1:8000),
// so the browser sees one origin, http://localhost:5173 = JUDGE_PUBLIC_ORIGIN of the dev stack (docs/FRONTEND.md).
// The proxy keeps the browser's Origin header as it is (changeOrigin only rewrites Host) and adds no X-Forwarded-For.
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// 127.0.0.1, not localhost: Node resolves localhost to ::1 first, and uvicorn listens on 127.0.0.1 only
const BACKEND = "http://127.0.0.1:8000";

export default defineConfig({
  plugins: [react()],
  server: {
    host: "localhost",
    port: 5173,
    strictPort: true,
    proxy: { "/api": { target: BACKEND } },
  },
  build: {
    target: "es2022",
    // no data: URIs: everything is a file under assets/, so the CSP needs no data: (D-108)
    assetsInlineLimit: 0,
    manifest: true,
    sourcemap: false,
  },
  test: {
    include: ["src/**/*.test.ts", "src/**/*.test.tsx"],
    environment: "node",
  },
});
