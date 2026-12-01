import { defineConfig, devices } from "@playwright/test";
import base from "./playwright.config";

// The core task, the rate limit, the first visit, Wikipedia spoilers, the shelf and signing up
// from a phone, against the live site, after a deploy: `npm run test:live`.
// Same test readers as the local tests (.env.local); no dev server. LIVE_URL points it at a
// preview deploy.
export default defineConfig({
  ...base,
  use: { ...base.use, baseURL: process.env.LIVE_URL ?? "https://marginalia-fullstack-eight.vercel.app" },
  webServer: undefined,
  projects: [
    { name: "setup", testMatch: /global\.setup\.ts/ },
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
      dependencies: ["setup"],
      testMatch: /(explain|rate-limit|first-visit|wiki-spoilers|books|phone-sign-up)\.spec\.ts/,
    },
  ],
});
