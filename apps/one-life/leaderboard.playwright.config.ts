import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "test",
  outputDir: "generated/leaderboard-test-results",
  testMatch: "leaderboard.spec.ts",
  workers: 2,
  reporter: "list",
  use: {
    baseURL: "http://127.0.0.1:3005",
    browserName: "chromium",
    actionTimeout: 8000,
    screenshot: "only-on-failure",
    trace: "retain-on-failure",
  },
  webServer: {
    command:
      "node_modules/.bin/wrangler dev --config apps/one-life/wrangler.static.jsonc --ip 127.0.0.1 --port 3005 --show-interactive-dev-session=false",
    cwd: "../..",
    url: "http://127.0.0.1:3005",
    reuseExistingServer: true,
    timeout: 120000,
    env: {
      XDG_CONFIG_HOME: "/tmp/one-life-leaderboard-xdg",
      WRANGLER_SEND_METRICS: "false",
    },
  },
  projects: [
    { name: "phone390", use: { viewport: { width: 390, height: 844 } } },
    { name: "desktop", use: { viewport: { width: 1440, height: 1000 } } },
    { name: "phone320", use: { viewport: { width: 320, height: 844 } } },
    { name: "tablet", use: { viewport: { width: 768, height: 1024 } } },
    { name: "ultrawide", use: { viewport: { width: 3440, height: 1440 } } },
  ],
});
