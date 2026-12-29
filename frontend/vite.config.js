import path from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { seoFiles } from "./seo/plugin.js";

const root = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig(({ command, mode }) => {
  const env = { ...loadEnv(mode, root, ""), ...process.env };
  // The address used in link previews and the sitemap. Set VITE_SITE_URL to change it.
  const vercel = env.VERCEL_PROJECT_PRODUCTION_URL;
  const site = (env.VITE_SITE_URL || (vercel ? `https://${vercel}` : "https://www.mypowerbd.com")).replace(/\/$/, "");
  if (command === "build") process.env.VITE_SITE_URL = site;
  // The Laravel backend. The browser always asks /api and /uploads on this same address, and this passes them on.
  const backend = (env.BACKEND_URL || "http://127.0.0.1:8010").replace(/\/$/, "");
  const proxy = Object.fromEntries(["/api", "/uploads"].map((p) => [p, { target: backend, changeOrigin: true }]));
  return {
    plugins: [react(), tailwindcss(), seoFiles(site, backend)],
    resolve: { alias: { "@": path.resolve(root, "src") } },
    server: { proxy },
    preview: { proxy },
    build: { chunkSizeWarningLimit: 900 },
  };
});
