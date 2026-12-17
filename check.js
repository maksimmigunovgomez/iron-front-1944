import assert from "node:assert/strict";
import { chromium, webkit } from "playwright";
const wk = !!process.env.WK;
const browser = await (wk ? webkit : chromium).launch({
  executablePath: process.env.WK_BIN,
  ...(wk
    ? {}
    : {
        executablePath: "/usr/bin/chromium",
        args: [
          "--no-sandbox",
          "--enable-unsafe-swiftshader",
          "--use-angle=swiftshader",
          "--enable-precise-memory-info",
        ],
      }),
});
try {
  const p = await browser.newPage({
    viewport: { width: 1024, height: 768 },
    hasTouch: true,
    isMobile: true,
    deviceScaleFactor: wk ? 2 : 1,
  });
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
    if (m.type() !== "debug") console.log(m.text().slice(0, 1300));
  });
  console.log(
    "WebGL",
    await p.evaluate(
      () => !!document.createElement("canvas").getContext("webgl2"),
    ),
  );
  await p.goto(process.env.URL || "http://127.0.0.1:4173");
  await p.waitForFunction(() => window.telemetry?.frames >= 3, null, {
    timeout: 90000,
  });
  const start = Date.now(),
    report = async () =>
      console.log(
        JSON.stringify({
          sec: (Date.now() - start) / 1000,
          ...(await p.evaluate(() => ({
            ...window.telemetry,
            heap: performance.memory?.usedJSHeapSize,
          }))),
        }),
      );
  await report();
  if (process.env.SOAK) {
    await p.keyboard.down("w");
    for (let i = 0; Date.now() - start < 1200000; i++) {
      if (i % 4 === 0) await p.keyboard.down("d");
      if (i % 4 === 2) await p.keyboard.up("d");
      await p.waitForTimeout(10000);
      await report();
    }
  } else {
    await p.screenshot({
      path: "../" + (wk ? "wk" : "scene") + ".jpg",
      quality: 94,
    });
    await report();
    if (process.env.INPUT) {
      const wait = async (fn) =>
        p.waitForFunction(fn, null, { timeout: 90000 });
      const tap = async (id) => p.locator("#" + id).tap({ timeout: 60000 });
      await tap("more");
      await wait(() => telemetry.gear === 2);
      if (wk) {
        await p.keyboard.down("w");
        await wait(() => telemetry.speed > 0.5);
        await p.keyboard.up("w");
      } else {
        const client = await p.context().newCDPSession(p);
        const point = async (id, i, dy = 0) => {
          const b = await p.locator("#" + id).boundingBox();
          return { x: b.x + b.width / 2, y: b.y + b.height / 2 + dy, id: i };
        };
        const fingers = [
          await point("drivePad", 0, -44),
          await point("look", 1, -25),
          await point("gas", 2),
        ];
        await client.send("Input.dispatchTouchEvent", {
          type: "touchStart",
          touchPoints: fingers,
        });
        await wait(() => telemetry.speed > 0.5 && telemetry.pitch < 0.09);
        await client.send("Input.dispatchTouchEvent", {
          type: "touchCancel",
          touchPoints: [],
        });
        await wait(() => telemetry.gas === 0);
      }
      await report();
      await tap("pause");
      assert.ok(await p.isVisible("#pauseMenu"));
      await tap("reset");
      await wait(() => telemetry.gear === 1 && Math.abs(telemetry.speed) < 0.2);
      await tap("less");
      await tap("less");
      await wait(() => telemetry.gear === -1);
      await report();
      console.log("INPUT OK");
    }
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
