import { Link, useSearchParams } from "react-router-dom";
import { useDemo } from "../demo/store";

export function AdminSettingsView() {
  const { state, setReviewerAccessMode } = useDemo();
  const [searchParams, setSearchParams] = useSearchParams();
  const activeTab = searchParams.get("tab") === "service" ? "service" : "org";

  return (
    <div className="biz-stack">
      <div className="v4-pagehead">
        <div>
          <h1>
            {activeTab === "org"
              ? "기업 및 조직 정보"
              : "서비스 설정 및 운영 정책"}
          </h1>
          <p className="v4-pagehead-sub">
            {activeTab === "org"
              ? "한빛테크 워크스페이스의 조직 구조, 주요 담당자, 사옥 층별 안내 정보를 확인합니다."
              : "온보딩 프로그램 운영 정책과 서류 검수 접근 권한 범위를 설정합니다."}
          </p>
        </div>

        <div className="v4-seg" role="tablist" aria-label="설정 탭">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "org"}
            className={`v4-seg-btn ${activeTab === "org" ? "v4-seg-btn-active" : ""}`}
            onClick={() => setSearchParams({ tab: "org" })}
          >
            기업 및 조직 정보
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "service"}
            className={`v4-seg-btn ${activeTab === "service" ? "v4-seg-btn-active" : ""}`}
            onClick={() => setSearchParams({ tab: "service" })}
          >
            서비스 설정
          </button>
        </div>
      </div>

      {activeTab === "org" ? (
        <>
          <div className="two-col-grid">
            <section className="v4-panel">
              <header className="v4-panelhead">
                <div>
                  <div className="v4-eyebrow">Company Profile</div>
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
                  <strong>정민호 매니저 (피플·운영팀)</strong>
                </div>
              </div>
            </section>

            <section className="v4-panel">
              <header className="v4-panelhead">
                <div>
                  <div className="v4-eyebrow">Organization</div>
                  <h2>
                    본부 및 팀 구성 (
                    {state.preboardingConfig.departments.length}
                    본부)
                  </h2>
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
                <div className="v4-eyebrow">Key Contacts</div>
                <h2>온보딩 담당 팀원 및 사옥 안내</h2>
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
                <div className="v4-eyebrow">Document Access Control</div>
                <h2>서류 검수 권한 범위 확인</h2>
              </div>
            </header>
            <div className="v4-pad">
              <p className="muted" style={{ marginBottom: 14 }}>
                지정된 서류 검수자만 제출 서류 원문을 열람·검수할 수 있으며,
                비지정 관리자는 서류 검수 데스크 접근이 403으로 차단됩니다.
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
                  비지정 관리자 권한 (403 차단 확인)
                </button>
              </div>
            </div>
          </section>

          <section className="v4-panel">
            <header className="v4-panelhead">
              <div>
                <div className="v4-eyebrow">Governance Policies</div>
                <h2>적용 중인 온보딩 운영 정책</h2>
              </div>
              <Link to="/" className="v4-btn v4-btn-compact">
                발표자 포털 및 데이터 초기화 →
              </Link>
            </header>
            <div className="v4-pad">
              <ul className="simple-list">
                <li className="sub-panel">
                  <strong>배정 스냅샷 보존</strong> — 이미 온보딩 프로그램이
                  배정된 입사자의 버전, 대강의장 세션 구성, 필수 활동 분모는 새
                  버전 게시 후에도 임의로 교체되지 않습니다.
                </li>
                <li className="sub-panel">
                  <strong>콘텐츠 승인·게시 및 프로그램 게시 분리</strong> — 교육
                  스튜디오에서 승인과 게시가 모두 완료된 콘텐츠만 온보딩
                  프로그램과 가상 공간에 연결할 수 있습니다.
                </li>
                <li className="sub-panel">
                  <strong>온라인 학습과 오프라인 출석 확인 구분</strong> —
                  온라인·대강의장·OJT 활동은 학습 완료 조건으로 반영되며,
                  오프라인 집합교육·팀 미팅·과제는 담당자의 출석/검토 확인을
                  거쳐 완료됩니다.
                </li>
                <li className="sub-panel">
                  <strong>외부 전자계약 및 적응 지원 중심 운영</strong> —
                  전자근로계약은 HR 담당자 확인 후 완료되며, 온보딩 진도는 인사
                  평가와 분리된 적응 지원 지표로만 활용됩니다.
                </li>
              </ul>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
