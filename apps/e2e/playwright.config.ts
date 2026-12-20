import { defineConfig, devices } from "@playwright/test";

const PORT = Number(process.env.PORT ?? 4173);
const LIVE_URL = process.env.LIVE_URL ?? "https://weather-truck-routing-ochre.vercel.app";
const isLive = process.env.LIVE === "1";

export default defineConfig({
  testDir: "./tests",
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  reporter: [["list"], ["html", { open: "never" }]],
  use: {
    baseURL: isLive ? LIVE_URL : `http://127.0.0.1:${PORT}`,
    trace: "retain-on-failure",
    // Not the origin's zone on purpose: times must follow the trip, not the browser.
    timezoneId: "Asia/Yerevan",
  },
  projects: [
    { name: "chromium", use: devices["Desktop Chrome"] },
    { name: "firefox", use: devices["Desktop Firefox"] },
    { name: "webkit", use: devices["Desktop Safari"] },
    { name: "android", use: devices["Pixel 7"] },
    { name: "iphone", use: devices["iPhone 15"] },
  ],
  // The tests run against the production build, not the dev server.
  webServer: isLive
    ? undefined
    : {
        command: `npm run build && npx vite preview --host 127.0.0.1 --port ${PORT} --strictPort`,
        cwd: "../web",
        url: `http://127.0.0.1:${PORT}`,
      },
});
