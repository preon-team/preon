import { useState } from "react";
import { useDemo } from "../demo/store";

export function EmployeePreboardingView() {
  const {
    state,
    activeHire,
    toggleChecklistItem,
    visitExternalContract,
    submitSyntheticDocument,
  } = useDemo();
  const [fileNames, setFileNames] = useState<Record<string, string>>({});

  const hireDocs = state.documents.filter((d) => d.hireId === activeHire.id);

  return (
    <div className="view-stack">
      <section className="hero-banner hero-em">
        <div>
          <p className="eyebrow">
            입사 준비 & 서류 제출 (EM-08 / EM-09 · 합성 데이터)
          </p>
          <h1>{activeHire.name} · 입사 전 준비 및 서류 제출</h1>
          <p className="muted">
            외부 전자계약 방문은 HR 체결 확인 전까지 자동 완료되지
            않으며(FR-019), 제출한 서류는 모의 검사 통과 후 HR 검수 데스크로
            즉시 연결됩니다.
          </p>
        </div>
      </section>

      <section className="card">
        <h2>입사 준비 체크리스트 & 외부 계약 (FR-019)</h2>
        <ul className="content-card-list">
          {activeHire.checklist.map((item) => (
            <li key={item.id} className="sub-panel checklist-admin-row">
              <div>
                <strong>{item.label}</strong>
                <div className="mission-item-badges" style={{ marginTop: 6 }}>
                  <span
                    className={`pill ${item.completed ? "pill-success" : "pill-warn"}`}
                  >
                    {item.completed
                      ? "완료됨"
                      : item.kind === "external_contract" &&
                          item.contractVisited
                        ? "링크 방문 기록됨 · HR 체결 확인 대기"
                        : "미완료"}
                  </span>
                </div>
              </div>
              {item.kind === "prep" ? (
                <button
                  type="button"
                  className={`btn btn-sm ${item.completed ? "btn-secondary" : "btn-primary"}`}
                  onClick={() => toggleChecklistItem(activeHire.id, item.id)}
                >
                  {item.completed ? "완료 해제" : "준비 완료 체크"}
                </button>
              ) : (
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  disabled={item.completed}
                  onClick={() => visitExternalContract(activeHire.id, item.id)}
                >
                  {item.completed
                    ? "HR 체결 확인 완료"
                    : item.contractVisited
                      ? "외부 링크 다시 보기 (방문 기록됨)"
                      : "외부 계약 링크 방문 (모의)"}
                </button>
              )}
            </li>
          ))}
        </ul>
      </section>

      <section className="card">
        <h2>입사 서류 제출 ({hireDocs.length}건)</h2>
        <div className="two-col-grid">
          {hireDocs.map((doc) => {
            const draftName =
              fileNames[doc.id] ??
              `synthetic_${doc.id}_v${doc.latestReceivedVersion + 1}.pdf`;
            return (
              <div key={doc.id} className="sub-panel">
                <div className="mission-item-badges">
                  <span className="pill pill-brand">
                    {doc.required ? "필수 서류" : "선택 서류"}
                  </span>
                  <span
                    className={`pill ${
                      doc.reviewStatus === "approved"
                        ? "pill-success"
                        : doc.reviewStatus === "pending_review"
                          ? "pill-brand"
                          : doc.reviewStatus === "scan_failed" ||
                              doc.reviewStatus === "changes_requested"
                            ? "pill-warn"
                            : "pill-muted"
                    }`}
                  >
                    {doc.reviewStatus === "approved"
                      ? `승인 완료 (v${doc.latestApprovedVersion})`
                      : doc.reviewStatus === "pending_review"
                        ? `검수 대기 (v${doc.latestReceivedVersion})`
                        : doc.reviewStatus === "scan_failed"
                          ? "모의 검사 실패 · 재제출 필요"
                          : doc.reviewStatus === "changes_requested"
                            ? "보완 요청됨"
                            : "미제출"}
                  </span>
                </div>
                <h3>{doc.title}</h3>
                <p className="muted">기한: {doc.dueLabel}</p>
                {doc.revisionReason && (
                  <div
                    className="alert-banner alert-warn"
                    style={{ marginTop: 8 }}
                  >
                    <strong>HR 보완 사유:</strong> {doc.revisionReason}
                  </div>
                )}
                {doc.resubmitNoticeCount > 0 && (
                  <p className="muted" style={{ marginTop: 6 }}>
                    HR 재제출 안내 수신 {doc.resubmitNoticeCount}건
                  </p>
                )}

                <div className="form-stack" style={{ marginTop: 12 }}>
                  <label className="field">
                    <span>합성 제출 파일명</span>
                    <input
                      type="text"
                      value={draftName}
                      onChange={(e) =>
                        setFileNames((prev) => ({
                          ...prev,
                          [doc.id]: e.target.value,
                        }))
                      }
                    />
                  </label>
                  <div className="hero-actions">
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      onClick={() =>
                        submitSyntheticDocument(doc.id, draftName, false)
                      }
                    >
                      정상 합성 파일 제출
                    </button>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() =>
                        submitSyntheticDocument(
                          doc.id,
                          `eicar_synthetic_v${doc.latestReceivedVersion + 1}.bin`,
                          true,
                        )
                      }
                    >
                      검사 실패 시뮬레이션(EICAR)
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
