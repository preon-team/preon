import assert from "node:assert/strict";
import { chromium } from "playwright";
import { preview } from "vite";
import {
  DocumentContractError,
  createDocumentReviewMock,
  reviewerActors,
} from "./src/review-desk/documentReviewMock.ts";

// 1. Unit contract verification against #59 API_SPEC / ERD rules.
const [caAAssigned, caAUnassigned, caBAssigned, caARevoked] = reviewerActors;
const { port, simulateIncomingSubmission } = createDocumentReviewMock();

// 401 session_required for revoked session (0 protected bytes).
assert.throws(
  () => port.listDocuments(caARevoked),
  (err) => err instanceof DocumentContractError && err.status === 401 && err.code === "session_required",
);
assert.throws(
  () => port.readDocument(caARevoked, "doc-a-01"),
  (err) => err instanceof DocumentContractError && err.status === 401 && err.code === "session_required",
);

// 403 access_denied + 0 metadata enumeration for same-tenant unassigned Company Admin (DOC64-02).
assert.deepEqual(port.listDocuments(caAUnassigned), []);
assert.throws(
  () => port.readDocument(caAUnassigned, "doc-a-01"),
  (err) => err instanceof DocumentContractError && err.status === 403 && err.code === "access_denied",
);
assert.throws(
  () =>
    port.submitReview(
      caAUnassigned,
      "doc-a-01",
      { submissionVersion: 1, decision: "approve", reason: "" },
      "unassigned-key",
    ),
  (err) => err instanceof DocumentContractError && err.status === 403 && err.code === "access_denied",
);
assert.throws(
  () =>
    port.sendResubmitNotice(caAUnassigned, "doc-a-02", {
      failedSubmissionVersion: 2,
      reasonCode: "scan_failed_retry",
    }),
  (err) => err instanceof DocumentContractError && err.status === 403 && err.code === "access_denied",
);

// 404 not_found non-disclosure & tenant-scoped listing for cross-tenant actor (DOC64-02).
const tenantBList = port.listDocuments(caBAssigned);
assert.deepEqual(
  tenantBList.map((item) => item.documentId),
  ["doc-b-01"],
);
assert.throws(
  () => port.readDocument(caBAssigned, "doc-a-01"),
  (err) => err instanceof DocumentContractError && err.status === 404 && err.code === "not_found",
);
assert.throws(
  () =>
    port.submitReview(
      caBAssigned,
      "doc-a-01",
      { submissionVersion: 1, decision: "approve", reason: "" },
      "cross-tenant-review",
    ),
  (err) => err instanceof DocumentContractError && err.status === 404 && err.code === "not_found",
);
assert.throws(
  () =>
    port.sendResubmitNotice(caBAssigned, "doc-a-02", {
      failedSubmissionVersion: 2,
      reasonCode: "scan_failed_retry",
    }),
  (err) => err instanceof DocumentContractError && err.status === 404 && err.code === "not_found",
);

// Unscanned / failed submissions never expose raw bytes or scanner internals.
const failedDoc = port.readDocument(caAAssigned, "doc-a-02");
assert.equal(failedDoc.latestReceivedVersion, 2);
assert.equal(failedDoc.latestReviewableVersion, 1);
assert.equal(failedDoc.latestApprovedVersion, 1);
assert.equal(failedDoc.submissions[1].safePreviewText, null);

// Reviewing v1 while v2 is scan_failed -> 409 stale_version.
assert.throws(
  () =>
    port.submitReview(
      caAAssigned,
      "doc-a-02",
      { submissionVersion: 1, decision: "approve", reason: "" },
      "stale-v1",
    ),
  (err) => err instanceof DocumentContractError && err.status === 409 && err.code === "stale_version",
);

// Reviewing v2 while v2 is scan_failed -> 409 invalid_state.
assert.throws(
  () =>
    port.submitReview(
      caAAssigned,
      "doc-a-02",
      { submissionVersion: 2, decision: "approve", reason: "" },
      "failed-v2",
    ),
  (err) => err instanceof DocumentContractError && err.status === 409 && err.code === "invalid_state",
);

// CA-10 latest failed resubmit notice: idempotent noticeId, 3 pointers & approved/mission unchanged.
const notice1 = port.sendResubmitNotice(caAAssigned, "doc-a-02", {
  failedSubmissionVersion: 2,
  reasonCode: "scan_failed_retry",
});
const notice2 = port.sendResubmitNotice(caAAssigned, "doc-a-02", {
  failedSubmissionVersion: 2,
  reasonCode: "scan_failed_retry",
});
assert.equal(notice1.noticeId, notice2.noticeId);
const afterNotice = port.readDocument(caAAssigned, "doc-a-02");
assert.equal(afterNotice.resubmitNotices.length, 1);
assert.equal(afterNotice.latestReceivedVersion, 2);
assert.equal(afterNotice.latestReviewableVersion, 1);
assert.equal(afterNotice.latestApprovedVersion, 1);
assert.equal(afterNotice.missionCompleted, true);

// After a newer v3 arrives, retrying the older v2 notice -> 409 stale_version.
simulateIncomingSubmission("mock-tenant-a", "doc-a-02", "scan_passed");
assert.throws(
  () =>
    port.sendResubmitNotice(caAAssigned, "doc-a-02", {
      failedSubmissionVersion: 2,
      reasonCode: "scan_failed_retry",
    }),
  (err) => err instanceof DocumentContractError && err.status === 409 && err.code === "stale_version",
);

// Revision request without reason -> 422 validation_failed.
assert.throws(
  () =>
    port.submitReview(
      caAAssigned,
      "doc-a-01",
      { submissionVersion: 1, decision: "request_revision", reason: "   " },
      "empty-reason",
    ),
  (err) => err instanceof DocumentContractError && err.status === 422 && err.code === "validation_failed",
);

// Normal approval + same-key idempotent retry + idempotency conflict.
const approved = port.submitReview(
  caAAssigned,
  "doc-a-01",
  { submissionVersion: 1, decision: "approve", reason: "" },
  "approve-a01-v1",
);
assert.equal(approved.reviewStatus, "approved");
assert.equal(approved.approvedVersion, 1);
assert.equal(approved.missionCompleted, true);
assert.deepEqual(
  port.submitReview(
    caAAssigned,
    "doc-a-01",
    { submissionVersion: 1, decision: "approve", reason: "" },
    "approve-a01-v1",
  ),
  approved,
);
assert.throws(
  () =>
    port.submitReview(
      caAAssigned,
      "doc-a-01",
      { submissionVersion: 1, decision: "request_revision", reason: "conflict" },
      "approve-a01-v1",
    ),
  (err) => err instanceof DocumentContractError && err.status === 409 && err.code === "idempotency_conflict",
);

// DOC64-01: After v1 approval, a new key cannot contradict (request_revision) or re-approve v1.
assert.throws(
  () =>
    port.submitReview(
      caAAssigned,
      "doc-a-01",
      { submissionVersion: 1, decision: "request_revision", reason: "contradict" },
      "approve-then-revise-v1-new-key",
    ),
  (err) => err instanceof DocumentContractError && err.status === 409 && err.code === "invalid_state",
);
assert.throws(
  () =>
    port.submitReview(
      caAAssigned,
      "doc-a-01",
      { submissionVersion: 1, decision: "approve", reason: "" },
      "approve-again-v1-new-key",
    ),
  (err) => err instanceof DocumentContractError && err.status === 409 && err.code === "invalid_state",
);
const docA01AfterBlocked = port.readDocument(caAAssigned, "doc-a-01");
assert.equal(docA01AfterBlocked.reviewStatus, "approved");
assert.equal(docA01AfterBlocked.latestApprovedVersion, 1);
assert.equal(docA01AfterBlocked.missionCompleted, true);

// DOC64-01: New scan_passed v2 on already-approved doc allows reviewing v2 while preserving prior v1 approval & mission completion.
simulateIncomingSubmission("mock-tenant-a", "doc-a-01", "scan_passed");
const v2Revision = port.submitReview(
  caAAssigned,
  "doc-a-01",
  { submissionVersion: 2, decision: "request_revision", reason: "서명란 보완 필요" },
  "revise-a01-v2",
);
assert.equal(v2Revision.reviewStatus, "revision_requested");
assert.equal(v2Revision.approvedVersion, 1);
assert.equal(v2Revision.missionCompleted, true);

// DOC64-01: On Tenant B doc-b-01, revision_requested v1 blocks approving v1 under a new key;
// only a newer scan_passed v2 resumes review and can be approved.
const bRev = port.submitReview(
  caBAssigned,
  "doc-b-01",
  { submissionVersion: 1, decision: "request_revision", reason: "확인 항목 누락" },
  "revise-b01-v1",
);
assert.equal(bRev.reviewStatus, "revision_requested");
assert.equal(bRev.approvedVersion, null);
assert.equal(bRev.missionCompleted, false);
assert.throws(
  () =>
    port.submitReview(
      caBAssigned,
      "doc-b-01",
      { submissionVersion: 1, decision: "approve", reason: "" },
      "revise-then-approve-b01-v1-new-key",
    ),
  (err) => err instanceof DocumentContractError && err.status === 409 && err.code === "invalid_state",
);
// Same key retry for revision request still returns cached result.
assert.deepEqual(
  port.submitReview(
    caBAssigned,
    "doc-b-01",
    { submissionVersion: 1, decision: "request_revision", reason: "확인 항목 누락" },
    "revise-b01-v1",
  ),
  bRev,
);
simulateIncomingSubmission("mock-tenant-b", "doc-b-01", "scan_passed");
const bApprovedV2 = port.submitReview(
  caBAssigned,
  "doc-b-01",
  { submissionVersion: 2, decision: "approve", reason: "" },
  "approve-b01-v2",
);
assert.equal(bApprovedV2.reviewStatus, "approved");
assert.equal(bApprovedV2.approvedVersion, 2);
assert.equal(bApprovedV2.missionCompleted, true);

// 2. Chrome Playwright E2E verification across 1280/390/320px.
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

  // CA-02 queue + search + keyboard open CA-10.
  await page.goto(origin + "/review-desk.html#CA-02");
  await page.getByRole("heading", { level: 1, name: "서류 검수 목록" }).waitFor();
  await page.keyboard.press("Tab");
  assert.equal(
    await page.locator("a.skip").evaluate((link) => link === document.activeElement),
    true,
  );
  await page.keyboard.press("Enter");
  await page.waitForFunction(() => document.activeElement?.id === "rd-heading");
  await page.getByLabel("입사자 · 서류 검색").fill("A-1");
  await button(page, "합성 입사자 A-1 검수 상세 열기").focus();
  await page.keyboard.press("Enter");
  await page.getByRole("heading", { level: 1, name: "서류 검수 상세" }).waitFor();
  await page.waitForFunction(() => document.activeElement?.id === "rd-heading");

  // Verify Modal opens without ELI placeholder text and closes on Escape.
  await button(page, "최신본 승인").click();
  const dialog = page.getByRole("dialog");
  await dialog.waitFor();
  const dialogText = await dialog.innerText();
  assert.ok(
    !dialogText.includes("내용을 작성합니다"),
    "Unexpected ELI default placeholder in Modal: " + dialogText,
  );
  await page.keyboard.press("Escape");
  await dialog.waitFor({ state: "hidden" });

  // Inject concurrent v2 resubmission -> attempting v1 approve hits 409 stale_version & refreshes to v2.
  await button(page, "새 정상본 접수 주입").click();
  await button(page, "최신본 승인").click();
  await button(page, "승인 확정").click();
  await page.getByRole("status").filter({ hasText: /409 stale_version/ }).waitFor();
  await page.getByText("v2 (검사 통과)").waitFor();

  // Approve fresh v2 -> succeeds, reflects mission completion, and locks v2 against duplicate re-review.
  await button(page, "최신본 승인").click();
  await button(page, "승인 확정").click();
  await page.getByText(/v2 승인을 저장했습니다/).waitFor();
  await page.getByText("연결 미션 이수 완료").waitFor();
  assert.equal(await button(page, "최신본 승인").isDisabled(), true);
  assert.equal(await button(page, "보완 요청").isDisabled(), true);

  // Open doc-a-02 (v2 scan_failed) -> send idempotent resubmit notice twice.
  await page.getByRole("link", { name: "서류 검수 목록으로 돌아가기" }).click();
  await page.getByLabel("입사자 · 서류 검색").fill("");
  await button(page, "합성 입사자 A-2 검수 상세 열기").click();
  await page.getByText(/보안 검사 원문을 노출하지 않습니다/).waitFor();
  await button(page, "최신 실패본 재제출 안내 발송").click();
  await page.getByText(/noticeId: mock-notice-doc-a-02-v2-1/).waitFor();
  await button(page, "최신 실패본 재제출 안내 발송").click();
  await page.getByText("재제출 안내 이력 (1건)").waitFor();

  // Switch to same-tenant unassigned admin on CA-10 -> 403 access_denied (0 protected bytes),
  // and on CA-02 -> 0 rows & 0 search metadata leaks (DOC64-02).
  await page.getByLabel("검수자 · 세션").selectOption("mock-ca-a-unassigned");
  await page.getByRole("alert").filter({ hasText: /403 access_denied/ }).waitFor();
  assert.equal(await page.getByText(/\[합성 서류 원문\]/).count(), 0);
  await page.getByRole("link", { name: "서류 검수 목록으로 돌아가기" }).click();
  await page.getByText(/지정 검수 범위\(document_reviewer_scope\)에 배정된 서류가 없습니다/).waitFor();
  assert.equal(await page.getByText(/합성 입사자 A-/).count(), 0);
  await page.getByLabel("입사자 · 서류 검색").fill("A-1");
  assert.equal(await page.getByText(/합성 입사자 A-1/).count(), 0);

  // Switch to revoked session -> 401 session_required.
  await page.getByLabel("검수자 · 세션").selectOption("mock-ca-a-revoked");
  await page.getByRole("alert").filter({ hasText: /401 session_required/ }).waitFor();

  // Switch to Tenant B -> isolated queue, revision_requested excluded from "검수 가능" filter (DOC64-01/02).
  await page.getByLabel("검수자 · 세션").selectOption("mock-ca-b-assigned");
  await page.getByText("합성 입사자 B-1 · 입사 확인서").waitFor();
  assert.equal(await page.getByText(/합성 입사자 A-/).count(), 0);
  await button(page, "합성 입사자 B-1 검수 상세 열기").click();
  await page.getByLabel("보완 요청 사유").fill("확인 항목 보완 필요");
  await button(page, "보완 요청").click();
  await button(page, "보완 요청 확정").click();
  await page.getByText(/v1 보완 요청을 저장했습니다/).waitFor();
  assert.equal(await button(page, "최신본 승인").isDisabled(), true);
  await page.getByRole("link", { name: "서류 검수 목록으로 돌아가기" }).click();
  await button(page, "검수 가능").click();
  await page.getByText("조건에 맞는 합성 서류가 없습니다.").waitFor();
  await button(page, "보완 대기").click();
  await page.getByText("합성 입사자 B-1 · 입사 확인서").waitFor();
  await button(page, "전체 (1)").click();

  // Responsive overflow checks at 1280, 390, 320px across both views.
  for (const width of [1280, 390, 320]) {
    await page.setViewportSize({ width, height: 850 });
    for (const name of ["서류 검수 목록", "서류 검수 상세"]) {
      await page
        .getByRole("navigation", { name: "관리자 서류 검수" })
        .getByRole("link", { name })
        .click();
      await page.getByRole("heading", { level: 1, name }).waitFor();
      assert.equal(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
        true,
        `${name} overflow at ${width}px`,
      );
    }
  }

  // Existing index.html preview remains intact.
  await page.goto(origin + "/#CA-02");
  await page.getByRole("heading", { level: 2, name: "서류 검수 목록" }).waitFor();

  assert.deepEqual(errors, []);
  assert.deepEqual(external, []);
  console.log(
    "CA-02/CA-10 review desk contract checks and Chrome E2E passed at 1280px, 390px and 320px.",
  );
} finally {
  await browser?.close();
  await new Promise((resolve) => server.httpServer.close(resolve));
}
