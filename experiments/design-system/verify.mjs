import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { chromium } from "playwright";
import { preview } from "vite";

const server = await preview({ preview: { host: "127.0.0.1", port: 0 } });
const origin = "http://127.0.0.1:" + server.httpServer.address().port;
let browser;
const ids = [
  "EM-03",
  "EM-05",
  "EM-13",
  "EM-09",
  "CA-01",
  "CA-13",
  "CA-16",
  "CA-02",
  "PA-01",
  "PA-03",
  "gallery",
];
const errors = [];
const contrasts = [];
function luminance(css) {
  const parts = css
    .match(/[\d.]+/g)
    .slice(0, 3)
    .map(Number)
    .map((n) => n / 255)
    .map((n) => (n <= 0.04045 ? n / 12.92 : ((n + 0.055) / 1.055) ** 2.4));
  return parts[0] * 0.2126 + parts[1] * 0.7152 + parts[2] * 0.0722;
}
function ratio(a, b) {
  const values = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (values[0] + 0.05) / (values[1] + 0.05);
}
try {
  browser = await chromium.launch({
    channel: process.env.BROWSER_CHANNEL || "chrome",
  });
  const page = await browser.newPage({ reducedMotion: "reduce" });
  page.setDefaultTimeout(6000);
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  async function open(id) {
    await page.goto(origin + "/#" + id);
    await page.locator("h1").waitFor();
    await page.waitForFunction(
      (id) =>
        document.querySelector(".top code")?.textContent ===
        (id === "gallery" ? "ELI UI" : id),
      id,
    );
    await page.evaluate(() => document.fonts.ready);
  }
  const button = (name) => page.getByRole("button", { name, exact: true });
  await mkdir("screenshots", { recursive: true });
  await mkdir("screenshots/states", { recursive: true });
  const captured = [];
  async function capture(name) {
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({
      path: "screenshots/states/" + name + ".png",
      fullPage: true,
    });
    captured.push(name);
  }
  for (const width of [1280, 390, 320]) {
    await page.setViewportSize({ width, height: width === 1280 ? 850 : 844 });
    for (const id of ids) {
      await open(id);
      if (id === "CA-16") await button("모의 초안 생성").click();
      assert.equal(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
        true,
        id + " overflow " + width,
      );
      assert.ok(
        await page.evaluate(() =>
          document.fonts.check('16px "Pretendard Variable"', "여정"),
        ),
      );
      await page.evaluate(
        () =>
          document.activeElement instanceof HTMLElement &&
          document.activeElement.blur(),
      );
      if (id === "gallery") {
        for (const frame of page.frames().slice(1)) {
          await frame.locator("h1").waitFor();
          await frame.evaluate(() => document.fonts.ready);
        }
      }
      if (width !== 320)
        await page.screenshot({
          path: "screenshots/" + id + "-" + width + ".png",
          fullPage: true,
        });
    }
  }
  await page.setViewportSize({ width: 1280, height: 850 });
  await open("EM-05");
  await page
    .getByRole("button", { name: "팀 자료실 지도에서 이동" })
    .press("Enter");
  await button("전체 지도 보기").click();
  await button("실내로 돌아가기").click();
  await button("Guide 동행 요청").click();
  await button("함께 이동").click();
  assert.ok(await button("동행 중단").isVisible());
  await capture("EM-05-guided");
  await button("동행 중단").click();
  assert.ok(await page.getByText(/동행을 중단했어요/).isVisible());
  await capture("EM-05-stopped");
  await button("Guide 동행 요청").click();
  await button("함께 이동").click();
  await button("공용 라운지 이동").click();
  assert.ok(await button("Guide 동행 요청").isVisible());
  await open("EM-03");
  assert.ok(await page.getByText("선택 · 잠금").isVisible());
  await capture("EM-03-locked");
  await button("목록 보기").click();
  assert.ok(await page.locator(".stops.list").isVisible());
  await open("EM-13");
  assert.ok(await button("답변 확인").isDisabled());
  await page.getByLabel("개인 메모에만 기록한다").check();
  await button("답변 확인").click();
  assert.match(await page.getByRole("status").textContent(), /다시/);
  await capture("EM-13-retry");
  await page.getByLabel("공유 작업 보드에 남긴다").check();
  await button("답변 확인").click();
  await open("EM-03");
  assert.match(await page.locator(".big").textContent(), /2 \/ 3/);
  await open("EM-09");
  await page.getByLabel("샘플 확인서.pdf 선택").check();
  await button("검수 요청").click();
  await open("CA-02");
  await button("입사자 A 입사 준비 확인서 상세").click();
  await capture("CA-02-review");
  await button("보완 요청").click();
  await open("EM-09");
  await page.getByLabel("샘플 확인서.pdf 선택").check();
  await capture("EM-09-correction");
  await button("다시 제출").click();
  await open("CA-02");
  await button("입사자 A 입사 준비 확인서 상세").click();
  await button("승인").click();
  await page.getByLabel("입사자 검색").fill("ZZ");
  assert.ok(await page.getByRole("status").isVisible());
  await open("EM-03");
  assert.match(await page.locator(".big").textContent(), /3 \/ 3/);
  await capture("EM-03-completed");
  await open("CA-13");
  await page.getByLabel("필수 미션", { exact: true }).uncheck();
  assert.ok(await button("여정 게시").isDisabled());
  await capture("CA-13-blocked");
  await page.getByLabel("필수 미션", { exact: true }).check();
  await button("여정 게시").click();
  assert.ok(await page.getByText("게시됨", { exact: true }).isVisible());
  await open("CA-16");
  await button("모의 초안 생성").click();
  await page.getByLabel("검토 문항").fill("");
  assert.ok(await button("문항 승인").isDisabled());
  await page.getByLabel("검토 문항").fill("공유 보드는 어디에 있나요?");
  assert.ok(await button("콘텐츠 게시").isDisabled());
  await button("문항 승인").click();
  await capture("CA-16-approved");
  await button("콘텐츠 게시").click();
  assert.ok(await page.getByText("게시", { exact: true }).isVisible());
  await open("PA-01");
  await button("모스 랩 설정").click();
  await page.getByLabel("브랜드 팔레트").selectOption("blue");
  await page.getByLabel("신규 배정에 가상 회사 사용").check();
  await button("설정 저장").click();
  assert.equal(await page.locator(".app").getAttribute("data-theme"), "blue");
  await open("EM-03");
  assert.match(await page.locator(".big").textContent(), /1 \/ 3/);
  assert.equal(await page.locator('nav a[href="#EM-05"]').count(), 0);
  await open("PA-03");
  await page.getByLabel("브랜드 팔레트").selectOption("green");
  await button("설정 저장").click();
  await open("gallery");
  const trigger = button("모달 열기");
  await trigger.hover();
  await capture("gallery-hover");
  await page.mouse.move(0, 0);
  await trigger.focus();
  await page.keyboard.press("Shift+Tab");
  await page.keyboard.press("Tab");
  assert.ok(await trigger.evaluate((el) => el.matches(":focus-visible")));
  await capture("gallery-focus");
  await page.keyboard.press("Enter");
  await page.getByRole("dialog").waitFor();
  for (let i = 0; i < 4; i++) {
    await page.keyboard.press("Tab");
    assert.ok(
      await page.evaluate(
        () => document.activeElement.closest('[role="dialog"]') !== null,
      ),
    );
  }
  await page.keyboard.press("Escape");
  assert.ok(await trigger.evaluate((n) => n === document.activeElement));
  for (const mode of ["오류", "불러오는 중", "비어 있음", "기본"]) {
    await page.getByLabel("상태", { exact: true }).selectOption(mode);
    if (mode === "오류") assert.ok(await page.getByRole("alert").isVisible());
    if (mode === "불러오는 중")
      assert.ok(await page.getByRole("progressbar").isVisible());
    if (mode === "비어 있음")
      assert.ok(await page.getByRole("status").isVisible());
  }
  for (const theme of ["blue", "green"]) {
    await page.getByLabel("기업", { exact: true }).selectOption(theme);
    async function measure(label, locator, bg, threshold = 4.5) {
      const [fg, back] = await locator.evaluate(
        (el, background) => [
          getComputedStyle(el).color,
          getComputedStyle(background ? el.closest(background) : el)
            .backgroundColor,
        ],
        bg,
      );
      const n = ratio(fg, back);
      assert.ok(n >= threshold, label + " " + n);
      contrasts.push([theme, label, n.toFixed(2)]);
    }
    await page.mouse.move(0, 0);
    await measure("기본", trigger);
    await trigger.hover();
    await measure("호버", trigger);
    await page.mouse.down();
    await measure("누름", trigger);
    await page.mouse.move(0, 0);
    await page.mouse.up();
    await measure("비활성", button("비활성"));
    await measure("본문", page.locator(".typeSample"), "body");
    await measure("승인 배지", page.getByText("승인", { exact: true }));
    const swatches = await page
      .locator(".swatches i")
      .evaluateAll((nodes) =>
        nodes.map((n) => getComputedStyle(n).backgroundColor),
      );
    contrasts.push([
      theme,
      "브랜드 원색 / 흰색",
      ratio(swatches[0], "rgb(255,255,255)").toFixed(2),
    ]);
    const helper = ratio(swatches[3], "rgb(245,247,247)");
    assert.ok(helper >= 4.5);
    contrasts.push([theme, "보조 텍스트 / 바탕", helper.toFixed(2)]);
    await trigger.focus();
    const focus = await trigger.evaluate(
      (n) => getComputedStyle(n).outlineColor,
    );
    assert.ok(ratio(focus, "rgb(245,247,247)") >= 3);
  }
  assert.deepEqual(errors, []);
  const report = [
    "# 브라우저 검증 결과",
    "",
    "Chrome " +
      browser.version() +
      " · Playwright · 로컬 프로덕션 빌드 · 가상 데이터",
    "",
    "대표 화면 10개와 갤러리를 1280·390·320 CSS px에서 확인했다. 문서 가로 넘침, 런타임 오류, 콘솔 오류 0건. Pretendard 로딩 확인.",
    "학습 오답·재시도·이수 반영, 동행 동의·직접 이동, 서류 보완·재제출·승인, 검색 빈 상태, 필수 미션 0개 게시 차단, 모의 콘텐츠 검수, 기업별 테마 격리 및 기존 배정 유지, 갤러리 로딩·오류 상태, 모달 키보드 진입·포커스 순환·Esc 복귀를 확인했다.",
    "",
    "| 기업 팔레트 | 측정 조합 | 명암비 |",
    "|---|---|---:|",
    ...contrasts.map((row) => "| " + row.join(" | ") + " |"),
    "",
    "WCAG 상대 휘도 계산. 일반 텍스트 목표 4.5:1, 포커스 링과 주변 바탕 목표 3:1. 원색은 식별용이며 버튼에는 어두운 행동 토큰을 적용했다. 표는 소수 둘째 자리까지 반올림했다.",
    "",
    "| 화면 | 1280 px | 390 px |",
    "|---|---|---|",
    ...ids.map(
      (id) =>
        "| " +
        id +
        " | [PC](screenshots/" +
        id +
        "-1280.png) | [모바일](screenshots/" +
        id +
        "-390.png) |",
    ),
    "",
  ];
  report.push(
    "## v0.2 상태 캡처",
    "",
    ...captured.map((n) => "- [" + n + "](screenshots/states/" + n + ".png)"),
    "",
    "[v0.1 기준 캡처](screenshots/v0.1/) · 기준 커밋 59023ca",
    "",
  );
  await writeFile("VERIFICATION.md", report.join("\n"));
  console.log(
    "PASS",
    browser.version(),
    ids.length * 3,
    "layouts",
    contrasts.length,
    "contrast readings",
  );
} finally {
  await browser?.close();
  await server.close();
}
