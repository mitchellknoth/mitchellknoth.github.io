import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "test",
  testMatch: "spectator.spec.ts",
  workers: 2,
  reporter: "list",
  use: {
    baseURL: "http://127.0.0.1:3000",
    browserName: "chromium",
    screenshot: "only-on-failure",
    trace: "retain-on-failure",
  },
  webServer: {
    command: "npm run dungeon:dev",
    cwd: "../..",
    url: "http://127.0.0.1:3000",
    reuseExistingServer: true,
  },
  projects: [
    { name: "phone", use: { viewport: { width: 320, height: 844 } } },
    { name: "tablet", use: { viewport: { width: 768, height: 1024 } } },
    { name: "desktop", use: { viewport: { width: 1440, height: 1000 } } },
    { name: "ultrawide", use: { viewport: { width: 3440, height: 1440 } } },
  ],
});
