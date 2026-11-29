import { useState } from "react";
import { IconCheck } from "../components/Icons";
import { reviewStatusLabel } from "../demo/helpers";
import { useDemo } from "../demo/store";

export function EmployeePreboardingView() {
  const {
    state,
    activeHire,
    acceptOffer,
    toggleChecklistItem,
    visitExternalContract,
    submitSyntheticDocument,
  } = useDemo();
  const [fileNames, setFileNames] = useState<Record<string, string>>({});

  const hireDocs = state.documents.filter((d) => d.hireId === activeHire.id);
  const prepItems = activeHire.checklist.filter((c) => c.kind === "prep");
  const contractItems = activeHire.checklist.filter(
    (c) => c.kind === "external_contract",
  );

  return (
    <div className="em-stack">
      <section className="em-page-hero">
        <div>
          <p className="eyebrow">입사 전 준비 · {state.companyName}</p>
          <h1>{activeHire.name} 님의 입사 준비</h1>
          <p className="muted">
            입사 제안 확인부터 필수 체크리스트, 서류 제출, 전자근로계약까지 한
            곳에서 깔끔하게 준비하세요.
          </p>
        </div>
        <div className="em-schedule-chip">
          <span>첫 출근 예정일</span>
          <strong>{activeHire.startDate} · 오전 10:00 웰컴 로비</strong>
        </div>
      </section>

      <section
        className={`em-card ${activeHire.offerAccepted ? "em-offer-accepted" : "em-offer-pending"}`}
      >
        <div className="card-header" style={{ marginBottom: 8 }}>
          <div>
            <span
              className={`pill ${activeHire.offerAccepted ? "pill-success" : "pill-warn"}`}
            >
              {activeHire.offerAccepted
                ? "입사 제안 수락 완료"
                : "수락 대기 중"}
            </span>
            <h2 style={{ marginTop: 6 }}>
              {state.companyName} {activeHire.department} ·{" "}
              {activeHire.roleTitle} 입사 제안
            </h2>
          </div>
          {activeHire.offerAccepted ? (
            <span className="em-accepted-stamp">
              <IconCheck size={16} /> 수락 완료 ({activeHire.offerAcceptedAt})
            </span>
          ) : (
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => acceptOffer(activeHire.id)}
            >
              입사 제안 확인 및 수락
            </button>
          )}
        </div>
        <p className="muted">
          합류를 진심으로 환영합니다. 입사일({activeHire.startDate}) 기준 근무지
          안내와 온보딩 일정은 담당 매니저({activeHire.hrContactName})가 함께
          안내해 드립니다.
        </p>
      </section>

      <div className="two-col-grid">
        <section className="em-card">
          <h2>입사 준비 체크리스트</h2>
          <p className="muted" style={{ marginBottom: 14 }}>
            첫 출근 전에 미리 준비할 항목을 체크해 주세요.
          </p>
          <ul className="content-card-list">
            {prepItems.map((item) => (
              <li key={item.id} className="sub-panel checklist-admin-row">
                <div>
                  <strong>{item.label}</strong>
                  <div className="mission-item-badges" style={{ marginTop: 6 }}>
                    <span
                      className={`pill ${item.completed ? "pill-success" : "pill-warn"}`}
                    >
                      {item.completed ? "준비 완료" : "준비 필요"}
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  className={`btn btn-sm ${item.completed ? "btn-secondary" : "btn-primary"}`}
                  onClick={() => toggleChecklistItem(activeHire.id, item.id)}
                >
                  {item.completed ? "완료 해제" : "완료 체크"}
                </button>
              </li>
            ))}
          </ul>

          <div className="em-contract-block">
            <h3>전자근로계약서 확인</h3>
            {contractItems.map((item) => (
              <div
                key={item.id}
                className="sub-panel checklist-admin-row"
                style={{ marginTop: 8 }}
              >
                <div>
                  <strong>{item.label}</strong>
                  <div className="mission-item-badges" style={{ marginTop: 6 }}>
                    <span
                      className={`pill ${item.completed ? "pill-success" : "pill-info"}`}
                    >
                      {item.completed
                        ? "체결 확인 완료"
                        : item.contractVisited
                          ? "링크 열람됨 · HR 체결 확인 대기"
                          : "열람 전"}
                    </span>
                  </div>
                  <p className="muted" style={{ fontSize: "0.84rem" }}>
                    외부 전자계약서 확인 후 인사 담당자의 최종 체결 확인이
                    완료되면 완료 상태로 전환됩니다.
                  </p>
                </div>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  disabled={item.completed}
                  onClick={() => visitExternalContract(activeHire.id, item.id)}
                >
                  {item.completed
                    ? "체결 완료됨"
                    : item.contractVisited
                      ? "계약서 다시 열기"
                      : "전자계약서 열기"}
                </button>
              </div>
            ))}
          </div>
        </section>

        <section className="em-card">
          <h2>첫 출근 일정 및 담당자 안내</h2>
          <div className="em-firstday-list">
            <div className="em-firstday-item">
              <span className="em-time-badge">10:00</span>
              <div>
                <strong>웰컴 로비 도착 · 출입증 및 웰컴 키트 수령</strong>
                <p className="muted">한빛테크 본사 1층 웰컴 로비 리셉션</p>
              </div>
            </div>
            <div className="em-firstday-item">
              <span className="em-time-badge">10:30</span>
              <div>
                <strong>피플팀 오리엔테이션 & 장비 세팅</strong>
                <p className="muted">노트북·사내 계정·보안 설정 점검</p>
              </div>
            </div>
            <div className="em-firstday-item">
              <span className="em-time-badge">12:00</span>
              <div>
                <strong>{activeHire.department} 팀 웰컴 런치</strong>
                <p className="muted">팀원 소개 및 버디 매칭 안내</p>
              </div>
            </div>
          </div>

          <div className="em-hr-contact-card">
            <span className="pill pill-brand">전담 인사 담당자</span>
            <strong>{activeHire.hrContactName}</strong>
            <p className="muted">
              서류 제출이나 첫 출근 준비 중 궁금한 사항이 있으면 언제든 편하게
              문의해 주세요.
            </p>
          </div>
        </section>
      </div>

      <section className="em-card">
        <div className="card-header">
          <div>
            <h2>제출 서류 ({hireDocs.length}건)</h2>
            <p className="muted">
              제출한 파일은 자동 보안 검사를 통과한 뒤 지정된 인사 검수자에게
              안전하게 전달됩니다.
            </p>
          </div>
        </div>
        <div className="two-col-grid">
          {hireDocs.map((doc) => {
            const draftName =
              fileNames[doc.id] ??
              `${activeHire.name}_${doc.title.replace(/\s+/g, "")}_v${doc.latestReceivedVersion + 1}.pdf`;
            return (
              <div key={doc.id} className="sub-panel em-doc-card">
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
                    {reviewStatusLabel(doc.reviewStatus)}
                    {doc.reviewStatus === "approved" &&
                    doc.latestApprovedVersion
                      ? ` (v${doc.latestApprovedVersion})`
                      : doc.reviewStatus === "pending_review"
                        ? ` (v${doc.latestReceivedVersion})`
                        : ""}
                  </span>
                </div>
                <h3>{doc.title}</h3>
                <p className="muted">제출 기한: {doc.dueLabel}</p>

                {doc.revisionReason && (
                  <div
                    className="alert-banner alert-warn"
                    style={{ marginTop: 10, marginBottom: 0 }}
                  >
                    <strong>보완 요청 사유:</strong> {doc.revisionReason}
                  </div>
                )}

                {doc.reviewStatus === "scan_failed" && (
                  <div
                    className="alert-banner alert-warn"
                    style={{ marginTop: 10, marginBottom: 0 }}
                  >
                    보안 검사에서 파일이 격리되었습니다. 정상 PDF 파일로 다시
                    제출해 주세요.
                  </div>
                )}

                {doc.resubmitNoticeCount > 0 && (
                  <p
                    className="muted"
                    style={{ marginTop: 8, fontSize: "0.84rem" }}
                  >
                    인사팀 재제출 안내 수신 {doc.resubmitNoticeCount}건
                  </p>
                )}

                <div className="form-stack" style={{ marginTop: 12 }}>
                  <label className="field">
                    <span>제출 파일명</span>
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
                      파일 제출하기
                    </button>
                  </div>
                  <details className="em-subtle-details">
                    <summary>보안 검사 차단 시 동작 확인</summary>
                    <div style={{ marginTop: 8 }}>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() =>
                          submitSyntheticDocument(
                            doc.id,
                            `quarantine_check_v${doc.latestReceivedVersion + 1}.bin`,
                            true,
                          )
                        }
                      >
                        보안 검사 실패 파일 제출
                      </button>
                    </div>
                  </details>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
