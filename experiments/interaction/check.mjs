import assert from "node:assert/strict";
import { context } from "esbuild";
import { chromium, expect } from "@playwright/test";
import { path, walls } from "./map.js";
for (let i = 0; i < 36; i++) {
  if (walls.has(i)) continue;
  for (let j = 0; j < 36; j++) {
    const steps = path(i, j);
    if (walls.has(j) || i === j) {
      assert.equal(steps.length, 0);
      continue;
    }
    assert.equal(steps.at(-1), j);
    let prev = i;
    for (const n of steps) {
      assert(!walls.has(n));
      assert.equal(
        Math.abs((n % 6) - (prev % 6)) +
          Math.abs(Math.floor(n / 6) - Math.floor(prev / 6)),
        1,
      );
      prev = n;
    }
  }
}
console.log("PASS 33 × 36 경로·장애물");
const server = await context({
  entryPoints: ["app.jsx"],
  bundle: true,
  jsx: "automatic",
  outdir: "dist",
});
let browser;
try {
  const { port } = await server.serve({
    host: "127.0.0.1",
    port: 0,
    servedir: ".",
  });
  browser = await chromium.launch(
    process.env.CHROMIUM_PATH
      ? { executablePath: process.env.CHROMIUM_PATH }
      : { channel: "chrome" },
  );
  const page = await browser.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("http://127.0.0.1:" + port);
  const frames = page.evaluate(
    () =>
      new Promise((resolve) => {
        const gaps = [];
        let last;
        function sample(t) {
          if (last !== undefined) gaps.push(t - last);
          last = t;
          if (gaps.length < 90) requestAnimationFrame(sample);
          else resolve(gaps.sort((a, b) => a - b)[85]);
        }
        requestAnimationFrame(sample);
      }),
  );
  const button = (name) => page.getByRole("button", { name, exact: true });
  await page.getByRole("textbox").fill("샘플");
  await expect(page.getByRole("textbox")).toHaveValue("샘플");
  await button("Guide 동행 요청").click();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  const avatar = page.locator("[data-sprite=employee]");
  await expect(avatar).toHaveAttribute("data-cell", "0");
  await button("Guide 동행 요청").click();
  await button("동행 시작").click();
  await expect(avatar).not.toHaveAttribute("data-cell", "0");
  await button("이동 중단").click();
  const stopped = await avatar.getAttribute("data-cell");
  await page.waitForTimeout(320);
  await expect(avatar).toHaveAttribute("data-cell", stopped);
  await button("Guide 동행 요청").click();
  await button("동행 시작").click();
  await expect(button("이동 중단")).toBeEnabled();
  await page.locator('[data-tile="5"] path').click();
  await button("동료와 대화").click();
  await button("확인").click();
  await button("Guide 동행 요청").click();
  await button("동행 시작").click();
  await button("게시판 열기").click();
  await expect(page.locator("[data-sprite=guide]")).toHaveAttribute(
    "data-cell",
    "35",
  );
  await button("학습 확인").click();
  await button("여정 지도").click();
  const progress = page.getByRole("progressbar");
  await expect(progress).toHaveAttribute("aria-valuenow", "100");
  const color = () =>
    page.locator("header").evaluate((el) => getComputedStyle(el).color);
  const barColor = () =>
    page
      .locator(".eli-progress-indicator__active")
      .evaluate((el) => getComputedStyle(el).backgroundColor);
  const firstBar = await barColor();
  const first = await color();
  await page.getByRole("combobox").selectOption("1");
  assert.notEqual(await color(), first);
  assert.notEqual(await barColor(), firstBar);
  await expect(page.getByRole("img", { name: "물결 로고" })).toBeVisible();
  await expect(progress).toHaveAttribute("aria-valuenow", "0");
  await page.getByRole("checkbox").uncheck();
  await button("일반 화면에서 환영 교육 열기").click();
  await button("학습 확인").click();
  await expect(progress).toHaveAttribute("aria-valuenow", "100");
  await page.reload();
  await page.getByRole("combobox").selectOption("1");
  await expect(progress).toHaveAttribute("aria-valuenow", "100");
  for (const width of [390, 1280]) {
    await page.setViewportSize({ width, height: 800 });
    assert(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
  }
  console.log("90 RAF intervals, p95 ms:", (await frames).toFixed(1));
  assert.deepEqual(errors, []);
  console.log(
    "PASS 입력·모달·동행 동의/취소/중단·클릭·NPC·게시판·양 경로 완료·브랜드 분리·390/1280px",
  );
} finally {
  await browser?.close();
  await server.dispose();
}
