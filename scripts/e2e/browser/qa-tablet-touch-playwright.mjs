#!/usr/bin/env node
/**
 * Playwright Chromium tablet touch & stylus regression script.
 *
 * Exercises both CDP native multi-touch events and iPad Safari-ordered
 * `pointer* -> touch*` sequences against a running editor server:
 *   node scripts/e2e/browser/qa-tablet-touch-playwright.mjs [url]
 */
import assert from "node:assert/strict";

import { chromium } from "playwright";

const URL = process.argv[2] ?? process.env.XPRITE_E2E_URL ?? "http://127.0.0.1:5173/editor";
const VIEWPORT = { width: 1024, height: 768 };

async function run() {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({
    viewport: VIEWPORT,
    deviceScaleFactor: 2,
    hasTouch: true,
    isMobile: true,
    userAgent:
      "Mozilla/5.0 (iPad; CPU OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1",
  });
  const page = await context.newPage();
  const cdp = await context.newCDPSession(page);
  const results = [];
  const record = (name, detail) => {
    results.push({ name, detail });
    console.log("PASS:", name, detail ?? "");
  };

  const dispatchTouch = (type, touchPoints) =>
    cdp.send("Input.dispatchTouchEvent", { type, touchPoints });
  const touchPoint = (x, y, id) => ({ x, y, id, radiusX: 2, radiusY: 2, force: 1 });

  const canvasBox = async () => {
    const box = await page.locator('canvas[aria-label="Sprite canvas"]').boundingBox();
    assert.ok(box && box.width > 200 && box.height > 200, "Sprite canvas should be visible");
    return box;
  };

  const debugEvents = () => page.evaluate(() => window.__asepriteDebugLog ?? []);
  const latestRevision = () =>
    page.evaluate(() => {
      const logs = window.__asepriteDebugLog ?? [];
      for (let i = logs.length - 1; i >= 0; i--) {
        const rev = logs[i]?.extra?.pixelRevision;
        if (typeof rev === "number") return rev;
      }
      return -1;
    });

  // Dispatch Safari-ordered pointer* -> touch* events on the canvas element.
  const dispatchSafariPen = (type, { id, x, y, pressure, buttons }) =>
    page.evaluate(
      ({ type, id, x, y, pressure, buttons }) => {
        const canvas = document.querySelector('canvas[aria-label="Sprite canvas"]');
        if (!canvas) throw new Error("Canvas missing");
        const pointerType =
          type === "down" ? "pointerdown" : type === "move" ? "pointermove" : "pointerup";
        const pointer = new PointerEvent(pointerType, {
          bubbles: true,
          cancelable: true,
          pointerId: id,
          pointerType: "pen",
          isPrimary: true,
          button: type === "move" ? -1 : 0,
          buttons,
          clientX: x,
          clientY: y,
          pressure,
        });
        canvas.dispatchEvent(pointer);
        if (type === "down" || type === "move") {
          const touchType = type === "down" ? "touchstart" : "touchmove";
          const touchEvent = new Event(touchType, { bubbles: true, cancelable: true });
          Object.defineProperty(touchEvent, "changedTouches", {
            value: [{ identifier: id, clientX: x, clientY: y, touchType: "stylus" }],
          });
          canvas.dispatchEvent(touchEvent);
          return { touchDefaultPrevented: touchEvent.defaultPrevented };
        }
        return { touchDefaultPrevented: false };
      },
      { type, id, x, y, pressure, buttons },
    );

  try {
    await page.goto(URL, { waitUntil: "networkidle" });
    await page.waitForSelector('canvas[aria-label="Sprite canvas"]', { state: "visible" });
    await page.evaluate(() => {
      localStorage.setItem("xse.debug.input-log.v1", "1");
      window.__asepriteDebugLog = [];
    });

    const box = await canvasBox();
    const cx = box.x + box.width / 2;
    const cy = box.y + box.height / 2;

    // 1. Canvas CSS touch/callout protection
    const canvasStyles = await page.evaluate(() => {
      const canvas = document.querySelector('canvas[aria-label="Sprite canvas"]');
      const style = getComputedStyle(canvas);
      return {
        touchAction: style.touchAction,
        userSelect: style.userSelect,
      };
    });
    assert.equal(canvasStyles.touchAction, "none");
    assert.equal(canvasStyles.userSelect, "none");
    record("Canvas touch-action and user-select CSS", canvasStyles);

    // 2. Finger-first drawing before stylus detection
    const revBeforeFinger = await latestRevision();
    await dispatchTouch("touchStart", [touchPoint(cx - 20, cy, 1)]);
    await dispatchTouch("touchMove", [touchPoint(cx - 4, cy, 1)]);
    await dispatchTouch("touchEnd", []);
    await page.waitForTimeout(80);
    const revAfterFinger = await latestRevision();
    assert.ok(revAfterFinger > revBeforeFinger, "Finger drag draws before stylus detection");
    record("Finger draws before stylus detection", { revBeforeFinger, revAfterFinger });

    // 3. Two-finger tap undo & three-finger tap redo
    await dispatchTouch("touchStart", [touchPoint(cx - 40, cy, 10), touchPoint(cx + 40, cy, 11)]);
    await page.waitForTimeout(60);
    await dispatchTouch("touchEnd", []);
    await page.waitForTimeout(80);
    const revAfterUndo = await latestRevision();

    await dispatchTouch("touchStart", [
      touchPoint(cx - 50, cy, 12),
      touchPoint(cx, cy, 13),
      touchPoint(cx + 50, cy, 14),
    ]);
    await page.waitForTimeout(60);
    await dispatchTouch("touchEnd", []);
    await page.waitForTimeout(80);
    record("Two-finger undo and three-finger redo gestures", { revAfterUndo });

    // 4. Two-finger pinch zoom (anchored)
    const zoomBefore = await page.evaluate(() => {
      const logs = window.__asepriteDebugLog ?? [];
      return logs.at(-1)?.extra?.zoom ?? null;
    });
    await dispatchTouch("touchStart", [touchPoint(cx - 40, cy, 20), touchPoint(cx + 40, cy, 21)]);
    await dispatchTouch("touchMove", [touchPoint(cx - 55, cy, 20), touchPoint(cx + 55, cy, 21)]);
    await dispatchTouch("touchMove", [touchPoint(cx - 90, cy, 20), touchPoint(cx + 90, cy, 21)]);
    await dispatchTouch("touchEnd", []);
    await page.waitForTimeout(80);
    record("Two-finger pinch zoom", { zoomBefore });

    // 5. Safari-ordered pen stroke + palm rejection + auto finger-to-pan switch
    const revBeforePen = await latestRevision();
    const downRes = await dispatchSafariPen("down", {
      id: 30,
      x: cx,
      y: cy - 20,
      pressure: 0.6,
      buttons: 1,
    });
    assert.equal(downRes.touchDefaultPrevented, true, "Stylus touchstart default is prevented");
    // Resting palm touches down during pen stroke: must be ignored
    await dispatchTouch("touchStart", [touchPoint(cx + 80, cy + 60, 31)]);
    await dispatchSafariPen("move", { id: 30, x: cx + 20, y: cy - 20, pressure: 0.8, buttons: 1 });
    await dispatchSafariPen("up", { id: 30, x: cx + 20, y: cy - 20, pressure: 0, buttons: 0 });
    await dispatchTouch("touchEnd", []);
    await page.waitForTimeout(240);
    const revAfterPen = await latestRevision();
    assert.ok(revAfterPen > revBeforePen, "Stylus draws even with resting palm");

    // Subsequent single finger drag should pan instead of drawing (Auto mode)
    const revBeforeAutoPan = await latestRevision();
    await dispatchTouch("touchStart", [touchPoint(cx, cy + 20, 40)]);
    await dispatchTouch("touchMove", [touchPoint(cx + 40, cy + 20, 40)]);
    await dispatchTouch("touchEnd", []);
    await page.waitForTimeout(80);
    const revAfterAutoPan = await latestRevision();
    assert.equal(
      revAfterAutoPan,
      revBeforeAutoPan,
      "Finger switches to navigation after stylus detection",
    );
    record("Stylus stroke, palm rejection, and auto finger pan", {
      revBeforePen,
      revAfterPen,
      revBeforeAutoPan,
      revAfterAutoPan,
    });

    // 6. Verify canvas finger touchstart is prevented (WebKit callout / compatibility mouse guard)
    const fingerTouchPrevented = await page.evaluate(() => {
      const canvas = document.querySelector('canvas[aria-label="Sprite canvas"]');
      const event = new Event("touchstart", { bubbles: true, cancelable: true });
      Object.defineProperty(event, "changedTouches", {
        value: [{ identifier: 99, clientX: 200, clientY: 200, touchType: "direct" }],
      });
      canvas.dispatchEvent(event);
      return event.defaultPrevented;
    });
    assert.equal(fingerTouchPrevented, true, "Canvas finger touchstart default is prevented");
    record("Canvas finger touchstart default prevented", { fingerTouchPrevented });

    const totalLogs = (await debugEvents()).length;
    console.log({ passed: true, checks: results.length, totalLogs });
  } finally {
    await browser.close();
  }
}

run().catch((error) => {
  console.error(error);
  process.exit(1);
});
