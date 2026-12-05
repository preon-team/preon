import { useEffect, useRef, useState } from "react";
import { Link, Outlet, useLocation } from "react-router-dom";
import {
  IconBook,
  IconBuilder,
  IconBuilding,
  IconCalendar,
  IconChecklist,
  IconDocument,
  IconHome,
  IconOffice,
  IconSettings,
  IconSidebarToggle,
  IconSpark,
  IconUsers,
} from "../components/Icons";
import { isAdminConfirmedPolicy, resolveActivityMeta } from "../demo/helpers";
import { useDemo } from "../demo/store";
import { AirOjtLogo } from "../ojt/AirOjtBrand";

interface NavItemDef {
  id: string;
  to: string;
  matchPath: string;
  matchTab?: string | undefined;
  label: string;
  group: string;
  exact?: boolean | undefined;
  Icon: typeof IconHome;
}

const ADMIN_NAV_GROUPS: { group: string; items: NavItemDef[] }[] = [
  {
    group: "홈",
    items: [
      {
        id: "dashboard",
        to: "/admin",
        matchPath: "/admin",
        label: "운영 대시보드",
        group: "홈",
        exact: true,
        Icon: IconHome,
      },
    ],
  },
  {
    group: "설계 및 제작",
    items: [
      {
        id: "journey",
        to: "/admin/journey",
        matchPath: "/admin/journey",
        label: "온보딩 프로그램",
        group: "설계 및 제작",
        Icon: IconBuilder,
      },
      {
        id: "studio",
        to: "/admin/studio",
        matchPath: "/admin/studio",
        label: "교육 스튜디오",
        group: "설계 및 제작",
        Icon: IconSpark,
      },
      {
        id: "preboarding",
        to: "/admin/preboarding",
        matchPath: "/admin/preboarding",
        label: "프리보딩 설정",
        group: "설계 및 제작",
        Icon: IconChecklist,
      },
      {
        id: "spaces",
        to: "/admin/spaces",
        matchPath: "/admin/spaces",
        label: "가상 공간 관리",
        group: "설계 및 제작",
        Icon: IconOffice,
      },
    ],
  },
  {
    group: "온보딩 운영",
    items: [
      {
        id: "hires",
        to: "/admin/hires",
        matchPath: "/admin/hires",
        label: "입사자 및 기수 관리",
        group: "온보딩 운영",
        Icon: IconUsers,
      },
      {
        id: "schedule",
        to: "/admin/schedule",
        matchPath: "/admin/schedule",
        label: "교육 일정 및 출석",
        group: "온보딩 운영",
        Icon: IconCalendar,
      },
      {
        id: "documents",
        to: "/admin/documents",
        matchPath: "/admin/documents",
        label: "입사 서류 관리",
        group: "온보딩 운영",
        Icon: IconDocument,
      },
    ],
  },
  {
    group: "성과 관리",
    items: [
      {
        id: "ojt",
        to: "/admin/ojt",
        matchPath: "/admin/ojt",
        label: "공통 OJT",
        group: "성과 관리",
        Icon: IconBook,
      },
      {
        id: "role-ojt",
        to: "/admin/role-ojt",
        matchPath: "/admin/role-ojt",
        label: "직무별 OJT",
        group: "성과 관리",
        Icon: IconChecklist,
      },
    ],
  },
  {
    group: "설정",
    items: [
      {
        id: "org-settings",
        to: "/admin/settings?tab=org",
        matchPath: "/admin/settings",
        matchTab: "org",
        label: "기업 및 조직 정보",
        group: "설정",
        Icon: IconBuilding,
      },
      {
        id: "service-settings",
        to: "/admin/settings?tab=service",
        matchPath: "/admin/settings",
        matchTab: "service",
        label: "서비스 설정",
        group: "설정",
        Icon: IconSettings,
      },
    ],
  },
];

const FLAT_NAV = ADMIN_NAV_GROUPS.flatMap((g) => g.items);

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

  const isBuilderRoute = location.pathname.startsWith("/admin/journey");
  const [sidebarOverride, setSidebarOverride] = useState<boolean | null>(null);

  // Auto-collapse left navigation rail in Workflow Designer to maximize 3-pane canvas (Codex builder.png)
  // while allowing the user to expand/collapse manually at any time.
  const isCompactNav =
    sidebarOverride !== null ? sidebarOverride : isBuilderRoute;

  useEffect(() => {
    if (prevPathRef.current !== location.pathname) {
      prevPathRef.current = location.pathname;
      setSidebarOverride(null);
      clearNotice();
    }
  }, [location.pathname, clearNotice]);

  const searchTab = new URLSearchParams(location.search).get("tab");

  const isItemActive = (item: NavItemDef): boolean => {
    if (item.exact) return location.pathname === item.matchPath;
    if (!location.pathname.startsWith(item.matchPath)) return false;
    if (item.matchTab) {
      if (!searchTab) return item.matchTab === "org";
      return searchTab === item.matchTab;
    }
    return true;
  };

  const currentNav = FLAT_NAV.find(isItemActive) ?? FLAT_NAV[0]!;

  const pendingReviewCount = state.documents.filter(
    (d) =>
      d.reviewStatus === "pending_review" || d.reviewStatus === "scan_failed",
  ).length;

  const pendingAttendanceCount = state.hires.reduce((count, hire) => {
    if (hire.assignedJourneyVersion === null) return count;
    const pending = hire.assignedActivities.filter((act) => {
      const meta = resolveActivityMeta(act);
      return (
        isAdminConfirmedPolicy(meta.completionPolicy) &&
        !hire.completions[act.id]
      );
    }).length;
    return count + pending;
  }, 0);

  return (
    <div
      className={`v4-admin-app ${isCompactNav ? "v4-nav-compact" : ""}`}
      data-role="CA"
    >
      {/* Top Navy Workspace Header (Codex Design System) */}
      <header className="v4-topbar">
        <div className="v4-topbar-left">
          <button
            type="button"
            className="v4-nav-toggle-btn"
            onClick={() => setSidebarOverride(!isCompactNav)}
            aria-label={isCompactNav ? "좌측 메뉴 펼치기" : "좌측 메뉴 접기"}
            title={isCompactNav ? "좌측 메뉴 펼치기" : "좌측 메뉴 접기"}
          >
            <IconSidebarToggle size={17} />
          </button>
          <Link
            to="/"
            className="v4-brand-link"
            aria-label="에어프레미아 · 이용자 및 관리자 선택"
          >
            <AirOjtLogo />
          </Link>
          <span className="v4-topbar-company">PreOn 관리자</span>
        </div>

        <div className="v4-topbar-right">
          <span className="v4-topbar-version">
            운영 프로그램 v{state.publishedJourneys[0]?.version ?? 1}
          </span>
          <div
            className="v4-topbar-avatar"
            title="정민호 매니저 · 피플팀"
            aria-label="HR 관리자 프로필"
          >
            HR
          </div>
        </div>
      </header>

      <div className="v4-shell">
        <aside className="v4-sidebar" aria-label="기업 관리자 업무 메뉴">
          <nav className="v4-nav">
            {ADMIN_NAV_GROUPS.map((section) => (
              <div key={section.group} className="v4-nav-group">
                <div className="v4-nav-group-label">{section.group}</div>
                {section.items.map((item) => {
                  const active = isItemActive(item);
                  const IconComp = item.Icon;
                  const badgeCount =
                    item.id === "documents"
                      ? pendingReviewCount
                      : item.id === "schedule"
                        ? pendingAttendanceCount
                        : 0;
                  return (
                    <Link
                      key={item.id}
                      to={item.to}
                      title={item.label}
                      aria-label={item.label}
                      aria-current={active ? "page" : undefined}
                      className={`v4-nav-item ${active ? "v4-nav-item-active" : ""}`}
                    >
                      <IconComp size={17} className="v4-nav-ico" />
                      <span className="v4-nav-text">{item.label}</span>
                      {badgeCount > 0 && (
                        <span className="v4-nav-badge">{badgeCount}</span>
                      )}
                    </Link>
                  );
                })}
              </div>
            ))}
          </nav>

          <div className="v4-sidebar-foot">
            <img
              src="/media/member-hr.jpg"
              alt="정민호 매니저"
              className="v4-operator-img"
            />
            <div className="v4-operator-meta">
              <strong>정민호 매니저</strong>
              <span>워크스페이스 관리자</span>
            </div>
          </div>
        </aside>

        <main className="v4-page">
          <div className="v4-breadcrumb" aria-label="현재 경로">
            <span>에어프레미아</span>
            <span aria-hidden="true">/</span>
            <span>{currentNav.group}</span>
            <span aria-hidden="true">/</span>
            <strong>{currentNav.label}</strong>
          </div>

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
              className={`v4-notice-bar ${lastNotice.ok ? "v4-notice-ok" : "v4-notice-warn"}`}
              role="status"
            >
              <span>{lastNotice.message}</span>
              <button
                type="button"
                className="v4-btn v4-btn-compact"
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
