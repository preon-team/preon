import { useEffect, useRef } from "react";
import { Link, Outlet, useLocation } from "react-router-dom";
import {
  IconBook,
  IconChecklist,
  IconDocument,
  IconHome,
  IconJourney,
  IconSettings,
  IconSpark,
  IconUsers,
} from "../components/Icons";
import { useDemo } from "../demo/store";

const ADMIN_NAV = [
  { path: "/admin", label: "운영 대시보드", exact: true, Icon: IconHome },
  {
    path: "/admin/preboarding",
    label: "프리보딩 설정",
    exact: false,
    Icon: IconChecklist,
  },
  { path: "/admin/hires", label: "입사자 관리", exact: false, Icon: IconUsers },
  {
    path: "/admin/documents",
    label: "서류 검수",
    exact: false,
    Icon: IconDocument,
  },
  {
    path: "/admin/journey",
    label: "온보딩 여정",
    exact: false,
    Icon: IconJourney,
  },
  {
    path: "/admin/studio",
    label: "교육 스튜디오",
    exact: false,
    Icon: IconSpark,
  },
  {
    path: "/admin/ojt",
    label: "학습 · OJT 현황",
    exact: false,
    Icon: IconBook,
  },
  { path: "/admin/settings", label: "설정", exact: false, Icon: IconSettings },
];

export function AdminLayout() {
  const {
    state,
    lastNotice,
    corruptedPendingRecovery,
    recoverCorruptedStorage,
    clearNotice,
  } = useDemo();
  const location = useLocation();
  const prevPathRef = useRef(location.pathname);

  useEffect(() => {
    if (prevPathRef.current !== location.pathname) {
      prevPathRef.current = location.pathname;
      clearNotice();
    }
  }, [location.pathname, clearNotice]);

  const currentNav =
    ADMIN_NAV.find((item) =>
      item.exact
        ? location.pathname === item.path
        : location.pathname.startsWith(item.path),
    ) ?? ADMIN_NAV[0]!;

  const pendingReviewCount = state.documents.filter(
    (d) =>
      d.reviewStatus === "pending_review" || d.reviewStatus === "scan_failed",
  ).length;

  return (
    <div className="biz-shell" data-role="CA">
      <aside className="biz-sidebar" aria-label="기업 관리자 메뉴">
        <div className="biz-sidebar-top">
          <Link to="/admin" className="biz-brand">
            <span className="brand-mark-biz" aria-hidden="true">
              P
            </span>
            <div>
              <strong>PreOn</strong>
              <span>for Business</span>
            </div>
          </Link>
          <div className="biz-workspace-chip">
            <span>워크스페이스</span>
            <strong>{state.companyName}</strong>
          </div>
        </div>

        <nav className="biz-nav">
          {ADMIN_NAV.map(({ path, label, exact, Icon }) => {
            const active = exact
              ? location.pathname === path
              : location.pathname.startsWith(path);
            return (
              <Link
                key={path}
                to={path}
                className={`biz-nav-link ${active ? "biz-nav-link-active" : ""}`}
              >
                <Icon size={17} />
                <span>{label}</span>
                {path === "/admin/documents" && pendingReviewCount > 0 && (
                  <span className="biz-nav-badge">{pendingReviewCount}</span>
                )}
              </Link>
            );
          })}
        </nav>

        <div className="biz-sidebar-footer">
          <div className="biz-operator-card">
            <img
              src="/media/member-hr.jpg"
              alt="정민호 매니저"
              className="biz-operator-photo"
            />
            <div>
              <strong>정민호 매니저</strong>
              <span>피플·운영팀 · HR</span>
            </div>
          </div>
        </div>
      </aside>

      <div className="biz-content-wrap">
        <header className="biz-topbar">
          <div className="biz-breadcrumb" aria-label="현재 위치">
            <span>PreOn for Business</span>
            <span aria-hidden="true">/</span>
            <strong>{currentNav.label}</strong>
          </div>
          <div className="biz-topbar-meta">
            <span className="pill pill-brand">
              여정 v{state.publishedJourneys[0]?.version ?? 1} 운영 중
            </span>
            <span className="biz-topbar-company">{state.companyName}</span>
          </div>
        </header>

        <main className="biz-main">
          {corruptedPendingRecovery && (
            <div className="toast-banner alert-warn" role="alert">
              <span>
                손상된 저장 데이터가 원본 그대로 보관되어 있습니다. 원본을
                백업하고 기본 상태로 복구할까요?
              </span>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => void recoverCorruptedStorage()}
              >
                원본 백업 후 기본 상태로 복구
              </button>
            </div>
          )}
          {lastNotice && (
            <div
              className={`toast-banner ${lastNotice.ok ? "alert-success" : "alert-warn"}`}
              role="status"
            >
              <span>{lastNotice.message}</span>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={clearNotice}
              >
                닫기
              </button>
            </div>
          )}
          <Outlet />
        </main>
      </div>
    </div>
  );
}
