// One way to start Chromium for Tripwire's browser tests and tools (28 Nov 2026). Playwright's own browser in CI; the browser at
// CHROMIUM_PATH where one is installed outside Playwright (the cloud sandbox: /opt/pw-browsers/chromium). Options pass through.
import { chromium } from 'playwright';
export const launchChromium = (opts = {}) => chromium.launch(process.env.CHROMIUM_PATH ? { ...opts, executablePath: process.env.CHROMIUM_PATH } : opts);
