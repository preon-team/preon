import assert from "node:assert/strict";
import { chromium } from "playwright";
import { preview } from "vite";
import { createLearningMock, fixtures } from "./src/experience/learningMock.ts";
import { path, walls } from "./src/experience/spaceMap.ts";

const route = path(0, 35);
assert.equal(route.length, 10);
assert.equal(route.at(-1), 35);
assert.ok(route.every((cell) => !walls.has(cell)));
assert.deepEqual(path(0, 8), []);

const { port, simulateNextSaveFailure } = createLearningMock();
const [first, second] = fixtures;
const ids = [first.id, first.activityId];
const attempt = {
  contentVersion: first.contentVersion,
  expectedRevision: 0,
  answer: "shared-board",
};
assert.throws(
  () =>
    port.submitAttempt(
      ...ids,
      { ...attempt, contentVersion: 2 },
      "wrong-version",
    ),
  /stale_version/,
);
simulateNextSaveFailure();
assert.throws(
  () => port.submitAttempt(...ids, attempt, "same-key"),
  /저장 실패/,
);
assert.equal(port.readActivity(...ids).completed, false);
const saved = port.submitAttempt(...ids, attempt, "same-key");
assert.equal(saved.completed, true);
assert.equal(saved.checkpointRevision, 1);
assert.deepEqual(port.submitAttempt(...ids, attempt, "same-key"), saved);
assert.throws(
  () =>
    port.submitAttempt(
      ...ids,
      { ...attempt, answer: "private-note" },
      "same-key",
    ),
  /idempotency_conflict/,
);
assert.equal(port.readActivity(second.id, second.activityId).completed, false);

const server = await preview({ preview: { host: "127.0.0.1", port: 0 } });
const origin = "http://127.0.0.1:" + server.httpServer.address().port;
const button = (page, name) => page.getByRole("button", { name, exact: true });
let browser;
try {
  browser = await chromium.launch({
    channel: process.env.BROWSER_CHANNEL || "chrome",
  });
  const page = await browser.newPage({
    viewport: { width: 1280, height: 850 },
  });
  const errors = [];
  const external = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("request", (request) => {
    if (!request.url().startsWith(origin + "/")) external.push(request.url());
  });

  await page.goto(origin + "/?preview=experience#EM-03");
  await page.getByText("필수 미션 0/1 완료").waitFor();
  await page.keyboard.press("Tab");
  assert.equal(
    await page
      .locator("a.skip")
      .evaluate((link) => link === document.activeElement),
    true,
  );
  await page.keyboard.press("Enter");
  await page.waitForFunction(
    () => document.activeElement?.id === "experience-heading",
  );
  await page.getByRole("link", { name: "가상 회사 열기" }).click();
  await page.getByRole("heading", { level: 1, name: "가상 회사" }).waitFor();
  await page.waitForFunction(
    () => document.activeElement?.id === "experience-heading",
  );
  await button(page, "Guide 동행 요청").click();
  await page.getByRole("dialog").waitFor();
  assert.equal(
    await page.getByRole("dialog").getByText("내용을 작성합니다").count(),
    0,
  );
  await button(page, "취소").click();
  await page.getByRole("dialog").waitFor({ state: "hidden" });
  await button(page, "Guide 동행 요청").click();
  await button(page, "함께 이동").click();
  await button(page, "동행 중단").click();
  await page.getByText(/동행을 중단했어요/).waitFor();

  await page.emulateMedia({ reducedMotion: "reduce" });
  await button(page, "팀 자료실 이동").focus();
  await page.keyboard.press("Enter");
  await button(page, "교육 게시판 미션 열기").click();
  await page.getByRole("radio", { name: "나만 보는 개인 메모" }).check();
  await page
    .getByRole("checkbox", { name: "다른 경로의 저장 충돌 한 번 발생시키기" })
    .check();
  await button(page, "답변 저장").click();
  await page.getByText(/최신 진행 상태를 불러왔어요/).waitFor();
  await page.getByText("현재 모의 체크포인트 1").waitFor();
  await button(page, "답변 저장").click();
  await page.getByText("현재 모의 체크포인트 2").waitFor();
  await page.getByText(/개인 메모는 본인만/).waitFor();
  await page.getByText("현재 모의 체크포인트 2").waitFor();
  await page.getByRole("radio", { name: "공유 작업 보드" }).check();
  await page
    .getByRole("checkbox", { name: "다음 저장을 한 번 실패시키기" })
    .check();
  await button(page, "답변 저장").click();
  await page.getByText(/모의 저장 실패/).waitFor();
  await page.getByText("현재 모의 체크포인트 2").waitFor();
  await button(page, "다시 저장").click();
  await page.getByText("이수 완료 · 복습").waitFor();
  await page.getByRole("link", { name: "여정에서 진행률 확인" }).click();
  await page.getByText("필수 미션 1/1 완료").waitFor();

  await page.getByLabel("미리보기 기업").selectOption("mock-tenant-b");
  await page.getByText("필수 미션 0/1 완료").waitFor();
  await page.getByRole("link", { name: "가상 회사", exact: true }).click();
  await page.getByRole("heading", { name: "일반 학습으로 이동" }).waitFor();
  await button(page, "협업 미션 열기").click();
  await page.getByText("현재 모의 체크포인트 0").waitFor();
  await page.getByRole("radio", { name: "공유 작업 보드" }).check();
  await button(page, "답변 저장").click();
  await page.getByText("이수 완료 · 복습").waitFor();
  await page.getByRole("link", { name: "여정에서 진행률 확인" }).click();
  await page.getByText("필수 미션 1/1 완료").waitFor();

  await page.getByLabel("미리보기 기업").selectOption("mock-tenant-a");
  await page.getByText("필수 미션 1/1 완료").waitFor();
  for (const width of [1280, 390, 320]) {
    await page.setViewportSize({ width, height: 850 });
    for (const name of ["나의 여정", "가상 회사", "협업 미션"]) {
      await page
        .getByRole("navigation", { name: "입사자 여정" })
        .getByRole("link", { name })
        .click();
      await page.getByRole("heading", { level: 1, name }).waitFor();
      assert.equal(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
        true,
        name + " overflow at " + width,
      );
    }
  }
  await page.goto(origin + "/#EM-03");
  await page
    .getByRole("heading", { level: 1, name: "나의 온보딩 여정" })
    .waitFor();
  assert.deepEqual(errors, []);
  assert.deepEqual(external, []);
  console.log(
    "Experience mock checks and Chrome journeys passed at 1280px, 390px and 320px.",
  );
} finally {
  await browser?.close();
  await new Promise((resolve) => server.httpServer.close(resolve));
}
