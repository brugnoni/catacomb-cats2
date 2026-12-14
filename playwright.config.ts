import { existsSync } from "node:fs";
import { chromium, defineConfig } from "@playwright/test";
// Cloud sessions preinstall a Chromium that differs from the pinned Playwright's build.
// Use it only when the pinned browser is missing; CI installs the pinned one and never falls back.
const FALLBACK_CHROMIUM = "/opt/pw-browsers/chromium";
const executablePath =
  !existsSync(chromium.executablePath()) && existsSync(FALLBACK_CHROMIUM)
    ? FALLBACK_CHROMIUM
    : undefined;
// E2E_PORT lets two checkouts run the browser tests side by side.
// Default port derives from the checkout path so parallel chats never share a preview server.
const hash = [...process.cwd()].reduce(
  (h, c) => (h * 31 + c.charCodeAt(0)) % 1000,
  7,
);
// 8100-9099 holds no port Chromium blocks (5060, 5061) and not the dev server's 5173.
const port = process.env.E2E_PORT ?? String(8100 + hash);
export default defineConfig({
  testDir: "tests",
  // Many workers starve the preview server and cause timeouts.
  workers: 4,
  use: {
    baseURL: `http://127.0.0.1:${port}`,
    browserName: "chromium",
    trace: "retain-on-failure",
    launchOptions: executablePath ? { executablePath } : {},
  },
  webServer: {
    command: `pnpm preview --port ${port}`,
    url: `http://127.0.0.1:${port}`,
    reuseExistingServer: !process.env.CI,
  },
  reporter: process.env.CI ? "github" : "list",
});
