import { useDemo } from "../demo/store";
import type { HireDocument, ReviewStatus } from "../demo/contracts";
import { derivePreboardingStatus } from "../demo/preboarding-status";
import { AirDocumentSubmission } from "./AirDocumentSubmission";

const bringItems = [
  { title: "신분증 원본", tag: "본인 확인", description: "리셉션에서 출입증을 받을 때 제시할 수 있도록 지참해요." },
  { title: "별도로 요청받은 원본 서류", tag: "요청 시", description: "피플팀 안내에서 원본 대조가 필요한 항목을 확인해요." },
  { title: "업무 장비 수령 안내", tag: "첫 출근", description: "업무 장비는 첫날 안내에 따라 수령해요." },
] as const;

/** Employee-facing wording: what the state means for *me*. */
function employeeStatus(status: ReviewStatus): { label: string; tone: string } {
  switch (status) {
    case "not_submitted":
      return { label: "제출 전", tone: "todo" };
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
            {doc.reviewStatus === "scan_failed" ? "파일을 확인할 수 없었어요" : "피플팀 보완 요청"}
          </strong>
          {doc.reviewStatus === "scan_failed"
            ? "제출한 파일을 열 수 없어 검수하지 못했어요. 다른 파일로 다시 제출해 주세요."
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
                  {doc.latestApprovedVersion ? ` · ${doc.latestApprovedVersion}번째 제출본 승인` : ""}
                </dd>
              </div>
            )}
          </dl>
        </div>
        {doc.reviewStatus === "approved" && doc.latestApprovedVersion === doc.latestReceivedVersion ? (
          <p className="apb-doc-done">피플팀 검수가 끝났어요. 다시 제출할 필요가 없어요.</p>
        ) : (
          <AirDocumentSubmission doc={doc} showScanExample={doc.category === "core"} />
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
        <span className="apb-eyebrow">STEP 04 · 행정 업무</span>
        <h1 id="apb-docs-title">입사 서류 제출</h1>
        <p>
          입사 전에 온라인으로 제출할 서류예요. 제출한 서류는 피플팀이 검수하고, 결과는
          이 화면의 상태로 알려 드려요.
        </p>
      </header>

      <dl className="apb-doc-stats" aria-label="서류 진행 현황">
        <div>
          <dt>필수 서류 접수</dt>
          <dd>
            {stats.coreSubmitted}/{stats.coreTotal}
          </dd>
        </div>
        <div>
          <dt>승인 완료</dt>
          <dd>{stats.coreApproved}/{stats.coreTotal}</dd>
        </div>
        <div className={stats.actionRequiredCount > 0 ? "is-action" : ""}>
          <dt>보완 필요</dt>
          <dd>{stats.actionRequiredCount}건</dd>
        </div>
      </dl>

      <ol className="apb-doc-flow" aria-label="서류 처리 순서">
        <li>제출</li>
        <li>피플팀 검수</li>
        <li>승인 완료</li>
        <li className="is-branch">보완 요청 시 다시 제출</li>
      </ol>

      {documents.length === 0 ? (
        <p className="apb-empty">피플팀이 제출 서류를 요청하면 이곳에 표시돼요.</p>
      ) : (
        <>
          {coreDocs.length > 0 && (
            <div className="apb-doc-group">
              <h2>필수 서류 <span>{coreDocs.length}건</span></h2>
              {coreDocs.map((doc) => (
                <SubmissionRow key={doc.id} doc={doc} />
              ))}
            </div>
          )}
          {conditionalDocs.length > 0 && (
            <div className="apb-doc-group">
              <h2>해당하는 경우에만 제출 <span>{conditionalDocs.length}건</span></h2>
              <p className="apb-doc-group-note">
                아래 조건에 해당하지 않으면 제출하지 않아도 돼요. 필수 서류 진행률에는 포함되지 않아요.
              </p>
              {conditionalDocs.map((doc) => (
                <SubmissionRow key={doc.id} doc={doc} />
              ))}
            </div>
          )}
        </>
      )}
      <p className="apb-doc-contract">
        <strong>근로계약</strong> 근로계약서는 이 화면에서 받지 않아요. 피플팀 안내에 따라 별도로 작성해요.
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
        <h2 id="apb-bring-title">첫날 챙길 것</h2>
        {prepItems && <p>{prepItems}</p>}
      </header>
      <ul>
        {bringItems.map((item) => (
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
