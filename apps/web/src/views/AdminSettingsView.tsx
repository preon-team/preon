import { useDemo } from "../demo/store";

export function AdminSettingsView() {
  const { state, setReviewerAccessMode } = useDemo();

  return (
    <div className="biz-stack">
      <section className="biz-page-header">
        <div>
          <h1>워크스페이스 설정</h1>
          <p className="muted">
            기업 기본 정보와 온보딩 운영 정책, 서류 검수 접근 권한 범위를
            확인합니다.
          </p>
        </div>
      </section>

      <div className="two-col-grid">
        <section className="biz-card">
          <h2>기업 워크스페이스 정보</h2>
          <dl className="em-info-dl">
            <div>
              <dt>기업명</dt>
              <dd>{state.companyName}</dd>
            </div>
            <div>
              <dt>운영 중인 최신 여정</dt>
              <dd>v{state.publishedJourneys[0]?.version ?? 1}</dd>
            </div>
            <div>
              <dt>등록 입사자 수</dt>
              <dd>{state.hires.length}명</dd>
            </div>
            <div>
              <dt>대표 HR 담당자</dt>
              <dd>정민호 매니저 (피플·운영팀)</dd>
            </div>
          </dl>
        </section>

        <section className="biz-card">
          <h2>서류 검수 권한 범위 확인</h2>
          <p className="muted" style={{ marginBottom: 14 }}>
            지정된 서류 검수자만 제출 서류 원문을 열람·검수할 수 있으며, 비지정
            관리자는 서류 검수 데스크 접근이 403으로 차단됩니다.
          </p>
          <div className="hero-actions">
            <button
              type="button"
              className={`btn btn-sm ${
                state.reviewerAccessMode === "assigned"
                  ? "btn-primary"
                  : "btn-secondary"
              }`}
              onClick={() => setReviewerAccessMode("assigned")}
            >
              지정 서류 검수자 권한
            </button>
            <button
              type="button"
              className={`btn btn-sm ${
                state.reviewerAccessMode === "unassigned"
                  ? "btn-danger"
                  : "btn-secondary"
              }`}
              onClick={() => setReviewerAccessMode("unassigned")}
            >
              비지정 관리자 권한 (403 차단 확인)
            </button>
          </div>
        </section>
      </div>

      <section className="biz-card">
        <h2>적용 중인 온보딩 운영 정책</h2>
        <ul className="simple-list">
          <li className="sub-panel">
            <strong>배정 스냅샷 보존</strong> — 이미 온보딩 여정이 배정된
            입사자의 버전과 필수 활동 분모는 새 여정 게시 후에도 임의로 교체되지
            않습니다.
          </li>
          <li className="sub-panel">
            <strong>콘텐츠 승인·게시 분리</strong> — 작성된 교육 초안은 담당자
            승인과 별도 게시가 모두 완료되어야 여정에 연결할 수 있습니다.
          </li>
          <li className="sub-panel">
            <strong>외부 전자계약 확인</strong> — 입사자의 외부 계약 링크
            열람만으로 완료 처리되지 않으며, HR 담당자의 체결 확인 후 완료로
            전환됩니다.
          </li>
          <li className="sub-panel">
            <strong>적응 지원 중심 진도 관리</strong> — 온보딩 이수율은 신규
            입사자 적응 안내 목적으로만 사용되며 인사 평가 지표와 분리됩니다.
          </li>
        </ul>
      </section>
    </div>
  );
}
