import { useState } from "react";
import { Link } from "react-router-dom";
import { useDemo } from "../demo/store";

export function AdminReferenceSettings({ demo }: { demo: boolean }) {
  const { state, activeHire, setActiveHire, setReviewerAccessMode, resetDemo } =
    useDemo();
  const [confirmReset, setConfirmReset] = useState(false);
  const [resetting, setResetting] = useState(false);
  const activeTab = demo ? "service" : "org";

  return (
    <div className="biz-stack">
      {activeTab === "org" ? (
        <>
          <div className="two-col-grid">
            <section className="v4-panel">
              <header className="v4-panelhead">
                <div>
                  <h2>기업 워크스페이스 정보</h2>
                </div>
                <Link to="/admin/preboarding" className="v4-btn v4-btn-compact">
                  프리보딩 안내 편집 →
                </Link>
              </header>
              <div className="v4-pad">
                <div className="v4-list-row">
                  <span style={{ color: "#586c7d" }}>기업명</span>
                  <strong>{state.companyName}</strong>
                </div>
                <div className="v4-list-row">
                  <span style={{ color: "#586c7d" }}>미션</span>
                  <strong>{state.preboardingConfig.mission}</strong>
                </div>
                <div className="v4-list-row">
                  <span style={{ color: "#586c7d" }}>운영 중인 프로그램</span>
                  <strong>
                    {state.programs.length}개 · 최신 게시 v
                    {state.publishedJourneys[0]?.version ?? 1}
                  </strong>
                </div>
                <div className="v4-list-row">
                  <span style={{ color: "#586c7d" }}>등록 입사자 · 기수</span>
                  <strong>
                    {state.hires.length}명 · {state.cohorts.length}개 기수
                  </strong>
                </div>
                <div className="v4-list-row">
                  <span style={{ color: "#586c7d" }}>대표 HR 담당자</span>
                  <strong>정민호 매니저 (피플팀)</strong>
                </div>
              </div>
            </section>

            <section className="v4-panel">
              <header className="v4-panelhead">
                <div>
                  <h2>조직과 팀 소개 · 데모</h2>
                </div>
              </header>
              <div className="v4-pad">
                {state.preboardingConfig.departments.map((dept) => (
                  <div
                    key={dept.name}
                    style={{
                      marginBottom: 12,
                      paddingBottom: 10,
                      borderBottom: "1px solid #e7edf2",
                    }}
                  >
                    <strong style={{ display: "block", marginBottom: 4 }}>
                      {dept.name}
                    </strong>
                    {dept.teams.map((t) => (
                      <div
                        key={t.name}
                        style={{ fontSize: 13, color: "#4b6177", marginTop: 2 }}
                      >
                        • <strong>{t.name}</strong> — {t.description}
                      </div>
                    ))}
                  </div>
                ))}
              </div>
            </section>
          </div>

          <section className="v4-panel">
            <header className="v4-panelhead">
              <div>
                <h2>동료 소개와 층별 안내</h2>
              </div>
            </header>
            <div className="v4-pad">
              <div className="two-col-grid">
                <div>
                  {state.preboardingConfig.teamMembers.map((m) => (
                    <div key={m.id} className="v4-list-row">
                      <span>
                        <strong>{m.name}</strong> ({m.relation} · {m.department}
                        )
                      </span>
                      <span style={{ fontSize: 12.5, color: "#586c7d" }}>
                        {m.firstDayPlace}
                      </span>
                    </div>
                  ))}
                </div>
                <div>
                  {state.preboardingConfig.floors.map((f) => (
                    <div key={f.floor} className="v4-list-row">
                      <span>
                        <strong>{f.floor}</strong> · {f.title}
                      </span>
                      <span style={{ fontSize: 12, color: "#586c7d" }}>
                        {f.places}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </section>
        </>
      ) : (
        <>
          <section className="v4-panel">
            <header className="v4-panelhead">
              <div>
                <h2>시연 계정의 서류 검수 권한</h2>
              </div>
            </header>
            <div className="v4-pad">
              <p className="muted" style={{ marginBottom: 14 }}>
                지정된 서류 검수자만 제출 서류 원문을 열람·검수할 수 있으며,
                권한이 없으면 검수 화면을 열 수 없어요.
              </p>
              <div className="v4-actions-bar">
                <button
                  type="button"
                  className={`v4-btn ${
                    state.reviewerAccessMode === "assigned"
                      ? "v4-btn-primary"
                      : ""
                  }`}
                  onClick={() => void setReviewerAccessMode("assigned")}
                >
                  지정 서류 검수자 권한
                </button>
                <button
                  type="button"
                  className={`v4-btn ${
                    state.reviewerAccessMode === "unassigned"
                      ? "v4-btn-danger"
                      : ""
                  }`}
                  onClick={() => void setReviewerAccessMode("unassigned")}
                >
                  검수 권한 없는 계정으로 보기
                </button>
              </div>
            </div>
          </section>

          <section className="v4-panel" aria-labelledby="demo-settings-title">
            <header className="v4-panelhead">
              <h2 id="demo-settings-title">데모 설정</h2>
            </header>
            <div className="v4-pad form-stack">
              <label className="field-label">
                시연할 입사자
                <select
                  className="select"
                  value={activeHire.id}
                  onChange={(event) => void setActiveHire(event.target.value)}
                >
                  {state.hires.map((hire) => (
                    <option key={hire.id} value={hire.id}>
                      {hire.name} ·{" "}
                      {hire.onboardingPhase === "preboarding"
                        ? "입사 전"
                        : "온보딩 중"}
                    </option>
                  ))}
                </select>
              </label>
              <div className="v4-actions-bar">
                <Link className="v4-btn" to="/employee/preboarding">
                  이용자 프리보딩 보기
                </Link>
                {!confirmReset && (
                  <button
                    type="button"
                    className="v4-btn"
                    onClick={() => setConfirmReset(true)}
                  >
                    데모 초기화
                  </button>
                )}
              </div>
              {confirmReset && (
                <div
                  className="sub-panel"
                  role="group"
                  aria-label="데모 초기화 확인"
                >
                  <p>
                    이 브라우저에 저장된 프리보딩과 온보딩 데모 데이터를 처음
                    상태로 돌립니다.
                  </p>
                  <div className="v4-actions-bar">
                    <button
                      type="button"
                      className="v4-btn"
                      disabled={resetting}
                      onClick={() => setConfirmReset(false)}
                    >
                      취소
                    </button>
                    <button
                      type="button"
                      className="v4-btn v4-btn-danger"
                      disabled={resetting}
                      onClick={async () => {
                        setResetting(true);
                        try {
                          const result = await resetDemo();
                          if (result.ok) setConfirmReset(false);
                        } finally {
                          setResetting(false);
                        }
                      }}
                    >
                      초기화 확인
                    </button>
                  </div>
                </div>
              )}
            </div>
          </section>
        </>
      )}
    </div>
  );
}
