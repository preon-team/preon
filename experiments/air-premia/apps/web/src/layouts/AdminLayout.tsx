import { useAdminDialogFocus } from "../components/useAdminDialogFocus";
import { AdminGuide } from "../components/AdminGuide";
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
import "../styles-admin-operations.css";
import "../styles-admin-dividers.css";
import { defaultAdminProfile } from "../demo/adminOperations";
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
        label: "운영 홈",
        group: "홈",
        exact: true,
        Icon: IconHome,
      },
    ],
  },
  {
    group: "입사자·기수",
    items: [
      { id: "hires", to: "/admin/hires", matchPath: "/admin/hires", label: "입사자·기수", group: "입사자·기수", Icon: IconUsers },
      { id: "documents", to: "/admin/documents", matchPath: "/admin/documents", label: "입사 서류 검수", group: "입사자·기수", Icon: IconDocument },
      { id: "workflow", to: "/admin/settings?tab=workflow", matchPath: "/admin/settings", matchTab: "workflow", label: "선임 업무", group: "입사자·기수", Icon: IconUsers },
    ],
  },
  {
    group: "교육 운영",
    items: [
      { id: "schedule", to: "/admin/schedule", matchPath: "/admin/schedule", label: "교육 일정·출석", group: "교육 운영", Icon: IconCalendar },
      { id: "ojt", to: "/admin/ojt", matchPath: "/admin/ojt", label: "공통 OJT 운영", group: "교육 운영", Icon: IconBook },
      { id: "role-ojt", to: "/admin/role-ojt", matchPath: "/admin/role-ojt", label: "직무별 OJT · 준비 중", group: "교육 운영", Icon: IconChecklist },
      { id: "report", to: "/admin/settings?tab=report", matchPath: "/admin/settings", matchTab: "report", label: "운영 리포트", group: "교육 운영", Icon: IconDocument },
    ],
  },
  {
    group: "교육 설계",
    items: [
      {
        id: "journey",
        to: "/admin/journey",
        matchPath: "/admin/journey",
        label: "온보딩 프로그램",
        group: "교육 설계",
        Icon: IconBuilder,
      },
      {
        id: "studio",
        to: "/admin/studio",
        matchPath: "/admin/studio",
        label: "일반 교육 콘텐츠",
        group: "교육 설계",
        Icon: IconSpark,
      },
      {
        id: "preboarding",
        to: "/admin/preboarding",
        matchPath: "/admin/preboarding",
        label: "프리보딩 설정",
        group: "교육 설계",
        Icon: IconChecklist,
      },
      {
        id: "spaces",
        to: "/admin/spaces",
        matchPath: "/admin/spaces",
        label: "가상 공간 관리",
        group: "교육 설계",
        Icon: IconOffice,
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
        label: "사이트 설정",
        group: "설정",
        Icon: IconSettings,
      },
      { id: "access-settings", to: "/admin/settings?tab=access", matchPath: "/admin/settings", matchTab: "access", label: "관리자·권한", group: "설정", Icon: IconUsers },
      { id: "integrations", to: "/admin/settings?tab=integrations", matchPath: "/admin/settings", matchTab: "integrations", label: "외부 연동", group: "설정", Icon: IconChecklist },
      { id: "audit-settings", to: "/admin/settings?tab=audit", matchPath: "/admin/settings", matchTab: "audit", label: "변경 이력", group: "설정", Icon: IconDocument },
    ],
  },
];

const FLAT_NAV = ADMIN_NAV_GROUPS.flatMap((g) => g.items);

export function AdminLayout() {
  useAdminDialogFocus();
  const {
    state,
    lastNotice,
    corruptedPendingRecovery,
    recoverCorruptedStorage,
    clearNotice,
  } = useDemo();
  const location = useLocation();
  const mentorView = location.pathname === "/admin/mentor";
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
      const returnState = location.state as { restoreScroll?: number } | null;
      if (typeof returnState?.restoreScroll !== "number") window.scrollTo(0, 0);
    }
  }, [location.pathname, location.state, clearNotice]);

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
  const pageLabel = location.pathname === "/admin/settings" ?
    (({ profile: "내 관리자 설정", report: "운영 리포트", demo: "시연 도구" } as Record<string, string>)[searchTab ?? ""] ?? currentNav.label) :
    mentorView ? "선임 업무함" : currentNav.label;
  const profile = { ...defaultAdminProfile, ...state.adminOperations?.profile };
  const quickLinkParams = new URLSearchParams(profile.pinnedFilters);
  if (!quickLinkParams.has("cohort") && profile.defaultCohort) quickLinkParams.set("cohort", profile.defaultCohort);
  if (!quickLinkParams.has("site") && profile.defaultSite) quickLinkParams.set("site", profile.defaultSite);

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
          <span className="v4-topbar-company">{mentorView ? "PreOn 선임" : "PreOn 관리자"}</span>
        </div>

        <div className="v4-topbar-right">
          <AdminGuide pageLabel={pageLabel} />
          {!mentorView && <span className="v4-topbar-version">
            운영 프로그램 v{state.publishedJourneys[0]?.version ?? 1}
          </span>}
          <Link to={mentorView ? "/admin" : "/admin/mentor"} className="v4-btn admin-role-switch">{mentorView ? "HR 운영 홈" : "선임 화면"}</Link>
          {!mentorView && <Link to="/admin/settings?tab=profile" className="v4-topbar-avatar admin-profile-link" title={profile.name} aria-label="내 관리자 설정">HR</Link>}
        </div>
      </header>

      <div className="v4-shell">
        <aside className="v4-sidebar" aria-label="기업 관리자 업무 메뉴">
          <nav className="v4-nav">
            {mentorView ? <div className="v4-nav-group">
              <Link to="/admin/mentor" className="v4-nav-item v4-nav-item-active" aria-current="page" aria-label="내 업무함"><IconChecklist size={17} className="v4-nav-ico" /><span className="v4-nav-text">내 업무함</span></Link>
              <Link to="/" className="v4-nav-item" aria-label="역할 선택"><IconUsers size={17} className="v4-nav-ico" /><span className="v4-nav-text">역할 선택</span></Link>
            </div> : ADMIN_NAV_GROUPS.map((section) => (
              <div key={section.group} className="v4-nav-group">
                <div className="v4-nav-group-label">{section.group}</div>
                {section.items.map((item) => {
                  const active = isItemActive(item);
                  const IconComp = item.Icon;
                  const badgeCount =
                    item.id === "documents" && profile.documents
                      ? pendingReviewCount
                      : item.id === "schedule" && profile.attendance
                        ? pendingAttendanceCount
                        : 0;
                  return (
                    <Link
                      key={item.id}
                      to={item.to === "/admin" && quickLinkParams.size ? "/admin?" + quickLinkParams : item.to}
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

          {!mentorView && <div className="v4-sidebar-foot">
            <img
              src="/media/member-hr.jpg"
              alt="정민호 매니저"
              className="v4-operator-img"
            />
            <div className="v4-operator-meta">
              <strong>{profile.name}</strong>
              <span>워크스페이스 관리자</span>
            </div>
          </div>}
        </aside>

        <main className={"v4-page admin-operations" + (/^\/admin\/(ojt|role-ojt)(\/|$)/.test(location.pathname) ? "" : " admin-workspace-ui")}>
          <div className="v4-breadcrumb" aria-label="현재 경로">
            <span>에어프레미아</span>
            <span aria-hidden="true">/</span>
            <span>{mentorView ? "현업 선임" : currentNav.group}</span>
            <span aria-hidden="true">/</span>
            <strong>{pageLabel}</strong>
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
