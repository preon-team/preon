import { useDemo } from "../demo/store";
import type { HireDocument } from "../demo/contracts";
import {
  docStatusBadgeClass,
  docStatusLabel,
  summarizePreboardingDocs,
} from "../demo/helpers";
import { AirDocumentSubmission } from "./AirDocumentSubmission";

const bringItems = [
  { title: "신분증 원본", tag: "본인 확인", description: "리셉션에서 출입증을 받을 때 제시할 수 있도록 지참해요." },
  { title: "별도로 요청받은 원본 서류", tag: "요청 시", description: "피플팀 안내에서 원본 대조가 필요한 항목을 확인해요." },
  { title: "업무 장비 수령 안내", tag: "첫 출근", description: "업무 장비는 첫날 안내에 따라 수령해요." },
] as const;

function SubmissionRow({ doc }: { doc: HireDocument }) {
  const correction =
    doc.reviewStatus === "scan_failed" ||
    doc.reviewStatus === "changes_requested";
  const received = doc.latestReceivedVersion > 0;
  const latestFailedNotice =
    doc.reviewStatus === "scan_failed"
      ? doc.resubmitNotices[String(doc.latestReceivedVersion)]
      : undefined;
  const title = doc.title;

  return (
    <details
      className={`gc-prep-document${correction ? " gc-prep-document-correction" : ""}`}
    >
      <summary>
        <span className="gc-prep-doc-name">
          <strong>{title}</strong>
          <span>{doc.triggerCondition || doc.dueLabel}</span>
        </span>
        <span className={`pill ${docStatusBadgeClass(doc.reviewStatus)}`}>
          {docStatusLabel(doc.reviewStatus)}
        </span>
        <span
          className={`gc-prep-document-action${!received || correction ? " gc-prep-document-action-primary" : ""}`}
        >
          {correction ? "다시 제출" : received ? "접수 내역" : "제출하기"}
          <span aria-hidden="true">⌄</span>
        </span>
      </summary>
      <div className="gc-prep-document-panel">
        <div>
          <p>{doc.materialGuide}</p>
          <dl className="gc-prep-doc-meta">
            <div>
              <dt>담당</dt>
              <dd>{doc.ownerLabel}</dd>
            </div>
            <div>
              <dt>기한</dt>
              <dd>{doc.dueLabel}</dd>
            </div>
            {received && (
              <div>
                <dt>접수본</dt>
                <dd>
                  v{doc.latestReceivedVersion}
                  {doc.latestApprovedVersion
                    ? ` · 승인 v${doc.latestApprovedVersion}`
                    : ""}
                </dd>
              </div>
            )}
          </dl>
          {doc.revisionReason && (
            <p className="pb-doc-alert pb-doc-alert-warn">
              보완 요청 · {doc.revisionReason}
            </p>
          )}
          {doc.reviewStatus === "scan_failed" && (
            <p className="pb-doc-alert pb-doc-alert-danger">
              최신 접수본이 보안 검사를 통과하지 못했어요. 정상 파일로 다시
              제출해 주세요.
              {latestFailedNotice &&
                ` · 재제출 안내 ${latestFailedNotice.sentAt}`}
            </p>
          )}
        </div>
        <AirDocumentSubmission
          doc={doc}
          showScanExample={doc.category === "core"}
        />
      </div>
    </details>
  );
}

export function AirPreboardingDocuments({
  documents,
  firstDayLocation = "피플팀 안내 확인",
  firstDayPrepItems,
}: {
  documents: HireDocument[];
  firstDayLocation?: string | undefined;
  firstDayPrepItems?: string | undefined;
}) {
  const { state, activeHire } = useDemo();
  const stats = summarizePreboardingDocs(state, activeHire.id);
  const coreDocs = documents.filter((doc) => doc.category === "core");
  const conditionalDocs = documents.filter((doc) => doc.category !== "core");
  const orderedDocs = [...coreDocs, ...conditionalDocs];

  return (
    <>
      <div className="gc-prep-heading">
        <h1>입사 서류 준비</h1>
        <p>
          사전 온라인 제출 서류와 첫 출근 현장 지참 서류를 함께 정리했어요.
          예시 제출 내역은 피플팀 검수 화면에 표시됩니다.
        </p>
      </div>
      <div className="gc-doc-timeline">
        <section className="gc-doc-moment" aria-labelledby="preboarding-online">
          <span className="gc-doc-marker" aria-hidden="true" />
          <header className="gc-prep-card-head">
            <div>
              <h2 id="preboarding-online">
                입사 전에 미리 제출 ({stats.coreSubmitted}/{stats.coreTotal}건 필수 접수)
              </h2>
              <p>
                필수 서류 {coreDocs.length}건
                {conditionalDocs.length > 0
                  ? ` · 해당 시 조건부 서류 ${conditionalDocs.length}건`
                  : ""}
                을 온라인으로 제출해요.
              </p>
            </div>
            {stats.coreTotal > 0 && (
              <span
                className={`pill ${stats.allCoreSubmitted ? "pill-success" : "pill-brand"}`}
              >
                {stats.allCoreSubmitted
                  ? "필수 사전 접수 완료"
                  : `필수 미제출 ${stats.coreTotal - stats.coreSubmitted}건`}
              </span>
            )}
          </header>
          <div className="gc-doc-moment-body">
            {orderedDocs.length ? (
              orderedDocs.map((doc) => <SubmissionRow key={doc.id} doc={doc} />)
            ) : (
              <p>사전 제출 서류 요청이 배정되면 이곳에 표시돼요.</p>
            )}
          </div>
          {orderedDocs.length > 0 && (
            <p className="gc-prep-footnote">
              테스트용 예시 파일을 첨부할 수 있어요. 실제 개인정보나 실서류 원문은 전송하지 않습니다.
            </p>
          )}
        </section>

        <section className="gc-doc-moment" aria-labelledby="preboarding-bring">
          <span className="gc-doc-marker" aria-hidden="true" />
          <header className="gc-prep-card-head">
            <div>
              <h2 id="preboarding-bring">첫 출근 때 지참</h2>
              <p>
                {firstDayLocation}
                {firstDayPrepItems ? ` · 준비물: ${firstDayPrepItems}` : ""}
              </p>
            </div>
            <span className="pill pill-neutral">현장 확인</span>
          </header>
          <ul className="gc-prep-bring">
            {bringItems.map((item) => (
              <li key={item.title}>
                <div>
                  <strong>{item.title}</strong>
                  <p>{item.description}</p>
                </div>
                <span className="pill pill-neutral">{item.tag}</span>
              </li>
            ))}
          </ul>
          <p className="gc-doc-contract-note">
            <strong>근로계약</strong> · 피플팀 안내에 따라 별도로 작성해요.
          </p>
        </section>
      </div>
    </>
  );
}
