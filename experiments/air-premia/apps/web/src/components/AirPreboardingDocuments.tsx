import {
  AIR_PREMIA_HQ_ARRIVAL,
  AIR_PREMIA_PRIVACY_NOTICE,
} from "../demo/air-premia-content";
import type { HireDocument, ReviewStatus } from "../demo/contracts";
import { derivePreboardingStatus } from "../demo/preboarding-status";
import { useDemo } from "../demo/store";
import { AirDocumentSubmission } from "./AirDocumentSubmission";

/** Employee-facing wording: what the state means for *me*. */
function employeeStatus(status: ReviewStatus): { label: string; tone: string } {
  switch (status) {
    case "not_submitted":
      return { label: "미제출", tone: "todo" };
    case "pending_review":
      return { label: "검수 대기", tone: "waiting" };
    case "approved":
      return { label: "승인 완료", tone: "done" };
    case "changes_requested":
      return { label: "보완 요청", tone: "action" };
    case "scan_failed":
      return { label: "다시 제출 필요", tone: "action" };
  }
}

function SubmissionRow({ doc }: { doc: HireDocument }) {
  const correction =
    doc.reviewStatus === "scan_failed" ||
    doc.reviewStatus === "changes_requested";
  const received = doc.latestReceivedVersion > 0;
  const status = employeeStatus(doc.reviewStatus);
  const latest = doc.submissions[doc.submissions.length - 1];

  return (
    <details
      className={`apb-doc apb-tone-${status.tone}`}
      open={correction || !received ? true : undefined}
    >
      <summary>
        <span className="apb-doc-name">
          <strong>{doc.title}</strong>
          <span>
            {doc.triggerCondition ? `${doc.triggerCondition} · ` : ""}
            {doc.dueLabel}
          </span>
        </span>
        <span className={`apb-pill apb-tone-${status.tone}`}>{status.label}</span>
        <span className="apb-doc-chevron" aria-hidden="true">⌄</span>
      </summary>
      {correction && (
        <p className="apb-doc-alert" role="note">
          <strong>
            {doc.reviewStatus === "scan_failed"
              ? "파일을 확인할 수 없었어요"
              : "인사팀 보완 요청"}
          </strong>
          {doc.reviewStatus === "scan_failed"
            ? "제출한 파일을 열 수 없어 확인하지 못했어요. 다른 서식으로 다시 제출해 주세요."
            : doc.revisionReason || "요청 내용을 확인하고 다시 제출해 주세요."}
        </p>
      )}
      <div className="apb-doc-panel">
        <div className="apb-doc-info">
          <p>{doc.materialGuide}</p>
          <dl>
            <div>
              <dt>확인 담당</dt>
              <dd>{doc.ownerLabel}</dd>
            </div>
            <div>
              <dt>제출 기한</dt>
              <dd>{doc.dueLabel}</dd>
            </div>
            {received && latest && (
              <div>
                <dt>최근 제출</dt>
                <dd>
                  {latest.submittedAt} · {doc.latestReceivedVersion}번째 제출
                  {doc.latestApprovedVersion
                    ? ` · ${doc.latestApprovedVersion}번째 제출본 승인`
                    : ""}
                </dd>
              </div>
            )}
          </dl>
        </div>
        {doc.reviewStatus === "approved" &&
        doc.latestApprovedVersion === doc.latestReceivedVersion ? (
          <p className="apb-doc-done">
            인사팀 확인이 완료됐어요. 추가로 제출할 필요가 없어요.
          </p>
        ) : (
          <AirDocumentSubmission
            doc={doc}
            showScanExample={doc.category === "core"}
          />
        )}
      </div>
    </details>
  );
}

export function AirPreboardingDocuments({
  documents,
}: {
  documents: HireDocument[];
}) {
  const { state, activeHire } = useDemo();
  const status = derivePreboardingStatus(state, activeHire);
  const stats = status.docs;
  const coreDocs = documents.filter((doc) => doc.category === "core");
  const conditionalDocs = documents.filter((doc) => doc.category !== "core");

  return (
    <section className="apb-section" aria-labelledby="apb-docs-title">
      <header className="apb-section-head">
        <span className="apb-eyebrow">STEP 04 · 입사 서류</span>
        <h1 id="apb-docs-title">입사에 필요한 서류를 준비해 주세요.</h1>
        <p>
          입사 준비에 필요한 항목과 현재 처리 상태를 확인해 주세요. 보완이 필요한
          서류는 안내 내용을 확인한 후 다시 제출할 수 있습니다.
        </p>
      </header>

      <p className="apb-privacy-banner" role="note">
        <strong>개인정보 보호 안내</strong>
        <span>
          {AIR_PREMIA_PRIVACY_NOTICE} 준비된 확인 서식을 선택해 제출·검수·보완
          절차를 진행할 수 있습니다.
        </span>
      </p>

      <dl className="apb-doc-stats" aria-label="서류 진행 현황">
        <div>
          <dt>기본 서류 접수</dt>
          <dd>
            {stats.coreSubmitted}/{stats.coreTotal}
          </dd>
        </div>
        <div>
          <dt>승인 완료</dt>
          <dd>
            {stats.coreApproved}/{stats.coreTotal}
          </dd>
        </div>
        <div className={stats.actionRequiredCount > 0 ? "is-action" : ""}>
          <dt>보완 요청</dt>
          <dd>{stats.actionRequiredCount}건</dd>
        </div>
      </dl>

      <ol className="apb-doc-flow" aria-label="서류 처리 순서">
        <li>제출</li>
        <li>담당자 검수</li>
        <li>승인 완료</li>
        <li className="is-branch">보완 요청 시 재제출</li>
      </ol>

      <div className="apb-doc-group">
        <h2>
          기본 항목 <span>{coreDocs.length + 1}건</span>
        </h2>
        <div
          className={`apb-doc-linked apb-tone-${activeHire.offerAccepted ? "done" : "action"}`}
        >
          <div>
            <strong>입사 제안 확인</strong>
            <span>입사 제안 내용 및 합류 의사를 확인합니다. (2단계 연동)</span>
          </div>
          <span
            className={`apb-pill apb-tone-${activeHire.offerAccepted ? "done" : "action"}`}
          >
            {activeHire.offerAccepted ? "확인 완료" : "확인 필요"}
          </span>
        </div>
        {coreDocs.map((doc) => (
          <SubmissionRow key={doc.id} doc={doc} />
        ))}
      </div>

      {conditionalDocs.length > 0 && (
        <div className="apb-doc-group">
          <h2>
            조건부 항목 <span>{conditionalDocs.length}건</span>
          </h2>
          <p className="apb-doc-group-note">
            해당 조건에 적용되는 경우에만 준비해 주세요. 기본 서류 진행률에는 포함되지 않습니다.
          </p>
          {conditionalDocs.map((doc) => (
            <SubmissionRow key={doc.id} doc={doc} />
          ))}
        </div>
      )}

      <p className="apb-doc-contract">
        <strong>근로계약 안내</strong> 근로계약서는 이 화면에서 받지 않습니다. 인사팀 안내에 따라 별도로 체결합니다.
      </p>
    </section>
  );
}

export function AirFirstDayBringList({
  prepItems,
}: {
  prepItems?: string | undefined;
}) {
  return (
    <section className="apb-card apb-bring" aria-labelledby="apb-bring-title">
      <header>
        <h2 id="apb-bring-title">첫 출근 준비사항</h2>
        {prepItems && <p>{prepItems}</p>}
      </header>
      <ul>
        {AIR_PREMIA_HQ_ARRIVAL.prepItems.map((item) => (
          <li key={item.title}>
            <span className="apb-bring-check" aria-hidden="true" />
            <div>
              <strong>{item.title}</strong>
              <p>{item.description}</p>
            </div>
            <span className="apb-pill apb-tone-info">{item.tag}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
