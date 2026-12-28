import { execSync } from "node:child_process";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { VitePWA } from "vite-plugin-pwa";

function getAppVersion(): string {
  const sha =
    process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7) ||
    (() => {
      try {
        return execSync("git rev-parse --short HEAD", {
          stdio: ["ignore", "pipe", "ignore"],
        })
          .toString()
          .trim();
      } catch {
        return "";
      }
    })();

  const date = (() => {
    try {
      return execSync("git log -1 --format=%cd --date=format:%Y.%m.%d", {
        stdio: ["ignore", "pipe", "ignore"],
      })
        .toString()
        .trim();
    } catch {
      return new Date().toISOString().slice(0, 10).replace(/-/g, ".");
    }
  })();

  return sha ? `v${date} · ${sha}` : `v${date}`;
}

export default defineConfig({
  define: {
    __APP_VERSION__: JSON.stringify(getAppVersion()),
  },
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: "autoUpdate",
      includeAssets: ["logo.png"],
      workbox: {
        maximumFileSizeToCacheInBytes: 4 * 1024 * 1024,
      },
      manifest: {
        name: "LadderX — Job Application Tracker",
        short_name: "LadderX",
        description:
          "Local-first job application tracker, JD fit scorer, and career pipeline dashboard.",
        theme_color: "#15140f",
        background_color: "#15140f",
        display: "standalone",
        start_url: "/",
        share_target: {
          action: "/",
          method: "GET",
          params: {
            title: "title",
            text: "text",
            url: "url",
          },
        },
        icons: [
          {
            src: "/logo.png",
            sizes: "512x512",
            type: "image/png",
            purpose: "any maskable",
          },
        ],
      },
    }),
  ],
});
