import { webkit, chromium } from "playwright";
import assert from "node:assert/strict";
const wk = process.env.WK;
const browser = wk
  ? await webkit.launch({ executablePath: process.env.WK_BIN })
  : await chromium.launch({
      executablePath: "/usr/bin/chromium",
      args: [
        "--no-sandbox",
        "--enable-unsafe-swiftshader",
        "--use-angle=swiftshader",
      ],
    });
try {
  const page = await browser.newPage({
    viewport: { width: 1024, height: 768 },
    hasTouch: true,
  });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  await page.addInitScript(() => {
    window.times = [];
    const schedule = window.requestAnimationFrame.bind(window);
    window.requestAnimationFrame = (fn) =>
      schedule((t) => {
        if (window.telemetry) window.times.push(t);
        fn(t);
      });
  });
  await page.goto(process.env.URL || "http://127.0.0.1:3000");
  await page.waitForFunction(() => window.telemetry?.frames >= 4, null, {
    timeout: 100000,
  });
  await page.screenshot({ path: "../alpine.jpg", quality: 94 });
  await page.keyboard.press("e");
  await page.keyboard.down("w");
  await page.waitForFunction(() => telemetry.speed > 0.8, null, {
    timeout: 80000,
  });
  await page.waitForTimeout(5000);
  await page.screenshot({ path: "../moving.jpg", quality: 94 });
  await page.evaluate(() => (times.length = 0));
  await page.waitForTimeout(30000);
  const output = await page.evaluate(() => {
    const intervals = times
      .slice(1)
      .map((t, i) => t - times[i])
      .sort((a, b) => a - b);
    const mean = (times.at(-1) - times[0]) / intervals.length;
    return {
      samples: intervals.length,
      mean,
      fps: 1000 / mean,
      p95: intervals[Math.floor(0.95 * intervals.length)],
      telemetry,
    };
  });
  console.log(JSON.stringify({ output, errors }, null, 2));
  assert.ok(output.samples > 0);
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
