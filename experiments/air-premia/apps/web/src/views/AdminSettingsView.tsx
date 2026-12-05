import { AdminChangeList, type AdminChange } from "../components/AdminChangeList";
import { useState, type FormEvent, type ReactNode } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { adminMembers, adminRoles, adminSite, defaultAdminProfile, hireArrival, updateAdminOperations } from "../demo/adminOperations";
import type { DemoAdminMember } from "../demo/contracts";
import { useDemo } from "../demo/store";
import { AdminReferenceSettings } from "./AdminReferenceSettings";
import { AdminOperationsReport } from "../components/AdminOperationsReport";
import { AdminCohortCloseout, AdminInquiryDesk, AdminMentorInbox, workflowHref } from "../components/AdminWorkflow";
import { AdminIntegrationStatus } from "../components/AdminIntegrationStatus";
import { AdminSettingHead, AdminSettingLine } from "../components/AdminSettingColumns";

const settings = {
  profile: ["내 관리자 설정", "내 운영 홈과 알림을 설정해요."],
  service: ["사이트 설정", "입사자에게 표시되는 회사 정보와 근무지 안내를 관리해요."],
  access: ["관리자·권한", "관리자 역할, 담당 범위, 대체 담당자를 관리해요."],
  org: ["기업 및 조직 정보", "입사자에게 소개하는 부서와 동료를 확인해요."],
  audit: ["변경 이력", "누가 어떤 업무를 변경했는지 확인해요."],
  report: ["운영 리포트", "기수와 근무지별 준비·교육 현황을 확인해요."],
  workflow: ["선임 업무", "담당 입사자와 기수별 후속 업무를 확인해요."],
  integrations: ["외부 연동", "연동 대상과 확인된 상태를 확인해요."],
  demo: ["시연 도구", "합성 입사자와 테스트 권한을 전환하는 도구예요."],
} as const;
type Tab = keyof typeof settings;
function SettingRow({ label, value, editing, toggle, children }: {
  label: string; value: ReactNode; editing: boolean; toggle: () => void; children: ReactNode;
}) {
  return <div className="admin-setting-row">
    <AdminSettingLine label={label} value={value || "미설정"} action={
      <button type="button" className="admin-text-action" aria-label={label + (editing ? " 편집 닫기" : " 변경")}
        aria-expanded={editing} onClick={toggle}>{editing ? "닫기" : "변경"}</button>} />
    {editing && <div className="admin-setting-editor">{children}</div>}
  </div>;
}

export function AdminSettingsView() {
  const [params] = useSearchParams();
  const requested = params.get("tab");
  const tab: Tab = requested && Object.hasOwn(settings, requested) ? requested as Tab : "org";
  return <div className={"admin-settings admin-settings-flat" + (tab === "report" ? " is-report" : tab === "workflow" ? " is-workflow" : " is-single admin-settings-aligned")}>
    <header className="v4-pagehead"><div><h1>{settings[tab][0]}</h1><p className="v4-pagehead-sub">{settings[tab][1]}</p></div></header>
    <div className="admin-settings-body">
    {tab === "profile" && <AdminProfile />}
    {tab === "service" && <SiteSettings />}
    {tab === "access" && <AdminAccess />}
    {(tab === "org" || tab === "demo") && <AdminReferenceSettings demo={tab === "demo"} />}
    {tab === "audit" && <AdminAudit />}
    {tab === "report" && <><div className="admin-flow-actions"><Link to={workflowHref + "&view=inquiries"}>반복 문의와 교육 개선 ›</Link></div><AdminOperationsReport /></>}
    {tab === "integrations" && <AdminIntegrationStatus />}
    {tab === "workflow" && <>
      <nav className="admin-setting-tabs" aria-label="선임·기수 관리">
        <Link to={workflowHref} aria-current={!params.get("view") ? "page" : undefined}>선임 업무함</Link>
        <Link to={workflowHref + "&view=closeout"} aria-current={params.get("view") === "closeout" ? "page" : undefined}>기수 마감</Link>
        <Link to={workflowHref + "&view=inquiries"} aria-current={params.get("view") === "inquiries" ? "page" : undefined}>반복 문의</Link>
      </nav>
      {params.get("view") === "closeout" ? <AdminCohortCloseout /> : params.get("view") === "inquiries" ? <AdminInquiryDesk /> : <AdminMentorInbox />}
    </>}
    {tab === "access" && <details className="admin-advanced"><summary>시연 관리</summary><Link to="/admin/settings?tab=demo">시연 도구 열기</Link></details>}
    </div>
  </div>;
}

function AdminProfile() {
  const { state, commitAdminOperations } = useDemo();
  const saved = { ...defaultAdminProfile, ...state.adminOperations?.profile };
  const [profile, setProfile] = useState(saved);
  const [editProfile, setEditProfile] = useState(false);
  const [editAlerts, setEditAlerts] = useState(false);
  const dirty = JSON.stringify(profile) !== JSON.stringify(saved);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState("");
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || !profile.name.trim()) return;
    setBusy(true);
    try {
      const response = await commitAdminOperations((current) => updateAdminOperations(current,
        { profile: { ...profile, name: profile.name.trim() } }, "관리자 개인 설정", "운영 홈 기본값과 알림 환경 변경"));
      setResult(response.message);
    } finally { setBusy(false); }
  }
  return <form className="biz-stack" onSubmit={(event) => void save(event)}>
    <section className="admin-flat-section admin-readable-form">
      <h2>프로필과 기본 화면</h2>
      <div className="admin-setting-matrix"><AdminSettingHead />
        <AdminSettingLine label="표시 이름" value={profile.name} action={<button type="button" className="admin-text-action" aria-expanded={editProfile}
          onClick={() => setEditProfile(!editProfile)}>{editProfile ? "닫기" : "프로필 변경"}</button>} />
        <AdminSettingLine label="연락처" value={profile.contact || "미설정"} />
        <AdminSettingLine label="기본 화면" value={(state.cohorts.find((item) => item.id === profile.defaultCohort)?.name || "전체 기수") + " · " +
          (adminSite(state).worksites.find((item) => item.id === profile.defaultSite)?.name || "전체 근무지")} />
      </div>
      {editProfile && <div className="admin-form-grid">
        <label className="field">표시 이름<input required value={profile.name} onChange={(event) => setProfile({ ...profile, name: event.target.value })} /></label>
        <label className="field">연락처<input value={profile.contact} onChange={(event) => setProfile({ ...profile, contact: event.target.value })} /></label>
        <label className="field">기본 기수<select value={profile.defaultCohort} onChange={(event) => setProfile({ ...profile, defaultCohort: event.target.value })}>
          <option value="">전체 기수</option>{state.cohorts.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
        </select></label>
        <label className="field">기본 근무지<select value={profile.defaultSite} onChange={(event) => setProfile({ ...profile, defaultSite: event.target.value })}>
          <option value="">전체 근무지</option>{adminSite(state).worksites.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
        </select></label>
      </div>}
      {profile.pinnedFilters && <AdminSettingLine label="운영 홈 필터" value="저장한 필터 사용 중"
        action={<button type="button" className="admin-text-action" onClick={() => setProfile({ ...profile, pinnedFilters: "" })}>필터 해제</button>} />}
    </section>
    <section className="admin-flat-section admin-readable-form">
      <h2>업무 알림</h2>
      <div className="admin-setting-matrix"><AdminSettingHead />
        <AdminSettingLine label="표시할 업무" value={[profile.documents && "서류 검수 대기", profile.attendance && "출석 확인 대기"].filter(Boolean).join(" · ") || "표시 안 함"}
          action={<button type="button" className="admin-text-action" aria-expanded={editAlerts} onClick={() => setEditAlerts(!editAlerts)}>{editAlerts ? "닫기" : "알림 변경"}</button>} />
        <AdminSettingLine label="알림 희망 시각" value={profile.digestTime || "미설정"} />
      </div>
      {editAlerts && <div className="admin-form-grid">
        <label className="admin-toggle"><input type="checkbox" checked={profile.documents} onChange={(event) => setProfile({ ...profile, documents: event.target.checked })} /> 서류 검수 대기 표시</label>
        <label className="admin-toggle"><input type="checkbox" checked={profile.attendance} onChange={(event) => setProfile({ ...profile, attendance: event.target.checked })} /> 출석 확인 대기 표시</label>
        <label className="field">알림 희망 시각<input type="time" value={profile.digestTime} onChange={(event) => setProfile({ ...profile, digestTime: event.target.value })} /></label>
      </div>}
      {editAlerts && <p className="muted">시연에서는 메뉴의 업무 건수와 희망 시각을 저장해요.</p>}
    </section>
    {dirty && <div className="admin-form-footer"><button type="button" className="admin-text-action" onClick={() => setProfile(saved)} disabled={busy}>변경 취소</button>
      <button className="btn btn-primary" disabled={busy}>{busy ? "저장 중…" : "내 설정 저장"}</button></div>}
    {result && <p role="status">{result}</p>}
  </form>;
}

function SiteSettings() {
  const { state, commitAdminOperations } = useDemo();
  const [site, setSite] = useState(() => adminSite(state));
  const [base, setBase] = useState(() => JSON.stringify(adminSite(state)));
  const [preview, setPreview] = useState(false);
  const [result, setResult] = useState("");
  const [busy, setBusy] = useState(false);
  const [logoError, setLogoError] = useState("");
  const [editKey, setEditKey] = useState("");
  const baseSite: typeof site = JSON.parse(base);
  const companyFields = [
    ["displayName", "입사자 화면 회사명"], ["contact", "공통 문의처"], ["logoPath", "로고 이미지 경로"],
    ["defaultProgram", "기본 온보딩 프로그램"], ["noticeTemplate", "입사 변경 안내 문구"],
  ] as const;
  const worksiteFields = [["name", "근무지 이름"], ["location", "집결 장소"], ["time", "집결 시각"], ["contact", "현장 연락처"]] as const;
  function valueFor(key: (typeof companyFields)[number][0], value: string) {
    return key === "defaultProgram" ? state.programs.find((program) => program.id === value)?.name || "기수별 프로그램 사용" : value;
  }
  const diff: AdminChange[] = companyFields.flatMap(([key, label]) => site[key] === baseSite[key] ? [] : [
    { key, label, before: valueFor(key, baseSite[key]) || "미설정", after: valueFor(key, site[key]) || "미설정" },
  ]);
  for (const place of site.worksites) {
    const previous = baseSite.worksites.find((item) => item.id === place.id);
    for (const [key, label] of worksiteFields) {
      if ((previous?.[key] ?? "") !== place[key]) diff.push({
        key: place.id + key, label: (place.name || "새 근무지") + " · " + label,
        ...(previous ? { before: previous[key] || "공통 안내" } : {}), after: place[key] || "공통 안내",
      });
    }
  }
  const changed = JSON.stringify(site) !== base;
  const applyPreview = { ...state, adminOperations: { ...state.adminOperations, site } };
  const brandingChanged = site.displayName !== adminSite(state).displayName || site.logoPath !== adminSite(state).logoPath;
  const affected = state.hires.filter((hire) => state.adminOperations?.hires?.[hire.id]?.status !== "cancelled" &&
    (brandingChanged || JSON.stringify(hireArrival(state, hire)) !== JSON.stringify(hireArrival(applyPreview, hire))));
  const [previewSite, setPreviewSite] = useState("");
  const selectedSite = site.worksites.find((item) => item.id === previewSite);
  const logo = site.logoPath.trim();
  const validLogo = !logo || /^\/(?!\/)[-a-zA-Z0-9_/%.]+\.(svg|png|webp|jpe?g)$/i.test(logo);
  async function save() {
    if (busy || !changed || !validLogo || !site.displayName.trim()) return;
    setBusy(true);
    try {
      const response = await commitAdminOperations((current) => {
        if (JSON.stringify(adminSite(current)) !== base) return { ok: false, message: "다른 창에서 사이트 설정을 먼저 저장했어요. 새로고침 후 변경 내용을 확인해 주세요." };
        const now = new Date().toISOString();
        const hires = { ...current.adminOperations?.hires };
        for (const hire of current.hires) {
          const entry = hires[hire.id];
          const nextArrival = hireArrival({ ...current, adminOperations: { ...current.adminOperations, site } }, hire);
          if (entry?.status === "cancelled" || JSON.stringify(hireArrival(current, hire)) === JSON.stringify(nextArrival)) continue;
          hires[hire.id] = { siteId: "", status: "scheduled", documentDue: "", scheduleAnchor: hire.startDate, scheduleDates: {},
            ...entry, notice: { text: site.noticeTemplate + " " + hire.startDate + " · " + nextArrival.time + " · " + nextArrival.location +
              " · 문의 " + nextArrival.contact, status: "pending", recordedAt: now } };
        }
        return updateAdminOperations(current, { site, hires }, "사이트 설정", site.displayName + " · 입사자 안내 변경 " + affected.length + "명");
      });
      setResult(response.message);
      if (response.ok) { setBase(JSON.stringify(site)); setPreview(false); setEditKey(""); }
    } finally { setBusy(false); }
  }
  function toggle(key: string) {
    setPreview(false);
    setEditKey(editKey === key ? "" : key);
  }
  const updateSite = (key: (typeof companyFields)[number][0], value: string) => {
    setSite({ ...site, [key]: value });
    setPreview(false);
    if (key === "logoPath") setLogoError("");
  };
  return <form className="biz-stack" onSubmit={(event) => {
    event.preventDefault();
    if (!validLogo || !site.displayName.trim() || site.worksites.some((item) => !item.name.trim())) {
      setResult("회사 이름, 근무지 이름과 로고 경로를 확인해 주세요.");
      return;
    }
    setResult(""); setEditKey(""); setPreview(true);
  }}>
    <section className="admin-flat-section">
      <h2>회사 공통 기본값</h2>
      <AdminSettingHead />
      {companyFields.map(([key, label]) => <SettingRow key={key} label={label} value={valueFor(key, site[key])}
        editing={editKey === key} toggle={() => toggle(key)}>
        {key === "defaultProgram" ? <select aria-label={label} value={site[key]} onChange={(event) => updateSite(key, event.target.value)}>
          <option value="">기수별 프로그램 사용</option>{state.programs.filter((program) => program.publishedVersions.length).map((program) =>
            <option key={program.id} value={program.id}>{program.name}</option>)}
        </select> : key === "noticeTemplate" ? <textarea rows={2} aria-label={label} value={site[key]} onChange={(event) => updateSite(key, event.target.value)} /> :
          <input aria-label={label} value={site[key]} onChange={(event) => updateSite(key, event.target.value)} />}
        {key === "logoPath" && !validLogo && <small role="alert">이 사이트에 등록된 이미지 경로를 입력해 주세요.</small>}
      </SettingRow>)}
    </section>
    <section className="admin-flat-section">
      <div className="admin-section-head"><h2>근무지별 첫 출근 안내</h2>
        <button type="button" className="admin-text-action" onClick={() => {
          const id = crypto.randomUUID(); setPreview(false); setEditKey(id);
          setSite({ ...site, worksites: [...site.worksites, { id, name: "", location: "", time: "", contact: "" }] });
        }}>+ 근무지 추가</button></div>
      <AdminSettingHead labels={["근무지", "첫 출근 안내", "변경"]} />
      {site.worksites.map((place) => <SettingRow key={place.id} label={place.name || "새 근무지"}
        value={[place.location, place.time, place.contact].filter(Boolean).join(" · ") || "공통 안내 사용"}
        editing={editKey === place.id} toggle={() => toggle(place.id)}>
        <div className="admin-form-grid">
          {worksiteFields.map(([key, label]) => <label className="field" key={key}>{label}
            <input type={key === "time" ? "time" : "text"} value={place[key]} onChange={(event) =>
              setSite({ ...site, worksites: site.worksites.map((item) => item.id === place.id ? { ...item, [key]: event.target.value } : item) })} />
          </label>)}
        </div>
        {!baseSite.worksites.some((item) => item.id === place.id) && <button type="button" className="admin-text-action" onClick={() => {
          setSite({ ...site, worksites: site.worksites.filter((item) => item.id !== place.id) }); setEditKey("");
        }}>근무지 추가 취소</button>}
      </SettingRow>)}
    </section>
    <details className="admin-advanced admin-flat-section">
      <summary>입사자 화면 미리보기</summary>
      <label className="field">미리 볼 근무지<select value={previewSite} onChange={(event) => setPreviewSite(event.target.value)}>
        <option value="">공통 안내</option>{site.worksites.map((place) => <option key={place.id} value={place.id}>{place.name}</option>)}
      </select></label>
      {logo && validLogo && !logoError && <img className="admin-brand-preview" src={logo} alt={site.displayName} onError={() => setLogoError("등록된 로고 이미지를 찾을 수 없어요.")} />}
      {logoError && <p role="alert">{logoError}</p>}
      <dl className="admin-workflow-status"><div><dt>회사</dt><dd>{site.displayName}</dd></div><div><dt>출근 시각</dt><dd>{selectedSite?.time || state.preboardingConfig.firstDayTime}</dd></div>
        <div><dt>집결 장소</dt><dd>{selectedSite?.location || state.preboardingConfig.firstDayLocation}</dd></div>
        <div><dt>연락처</dt><dd>{selectedSite?.contact || site.contact || "입사 담당자"}</dd></div></dl>
      <Link to="/admin/preboarding">첫 출근 일정과 프리보딩 문구 편집</Link>
    </details>
    {preview && <section className="admin-flat-section admin-readable-form" aria-label="사이트 설정 저장 검토">
      <h2>바뀐 항목</h2><AdminChangeList rows={diff} />
      <h3>변경 적용 범위</h3><p>표시 정보나 출근 안내가 바뀌는 입사자 <strong>{affected.length}명</strong> · 첫 출근 안내 단계 확인 {affected.filter((hire) => hire.preboardingCompletedSteps.includes(4)).length}명</p>
      {affected.length > 0 && <ul>{affected.map((hire) => <li key={hire.id}>{hire.name} · {hireArrival(applyPreview, hire).siteName}</li>)}</ul>}
      <p>적용 기수 · {state.cohorts.filter((group) => affected.some((hire) => group.hireIds.includes(hire.id))).map((group) => group.name).join(", ") || "연결 기수 없음"}</p>
      <p>출근 정보 변경은 해당 입사자의 안내 대기 목록에 추가돼요. 직접 지정한 값은 입사자 상세에서 확인할 수 있어요.</p>
      <div className="admin-form-footer"><button type="button" className="btn btn-secondary" onClick={() => setPreview(false)}>계속 편집</button>
        <button type="button" className="btn btn-primary" disabled={busy || !validLogo || !!logoError || !changed} onClick={() => void save()}>사이트 설정 저장</button></div>
    </section>}
    {!preview && changed && <div className="admin-form-footer"><button className="btn btn-primary" disabled={!changed || !validLogo || !!logoError}>적용 대상 확인</button></div>}
    {result && <p role="status">{result}</p>}
  </form>;
}

function AdminAccess() {
  const { state, commitAdminOperations } = useDemo();
  const members = adminMembers(state);
  const [edit, setEdit] = useState<DemoAdminMember | null>(null);
  const [result, setResult] = useState("");
  const [busy, setBusy] = useState(false);
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!edit || busy || !edit.name.trim()) return;
    setBusy(true);
    try {
      const response = await commitAdminOperations((current) => {
        const currentMembers = adminMembers(current);
        const member = { ...edit, name: edit.name.trim(), email: edit.email.trim() };
        if (member.email && currentMembers.some((item) => item.id !== member.id && item.email.toLowerCase() === member.email.toLowerCase())) {
          return { ok: false, message: "이미 등록된 이메일이에요." };
        }
        const exists = currentMembers.some((item) => item.id === member.id);
        const next = exists ? currentMembers.map((item) => item.id === member.id ? member : item) : [...currentMembers, member];
        return updateAdminOperations(current, { members: next }, exists ? "관리자 역할" : "관리자 초대 요청",
          member.name + " · " + member.role + " · " + (member.scope || "전체"));
      });
      setResult(response.message);
      if (response.ok) setEdit(null);
    } finally { setBusy(false); }
  }
  return <section className="admin-flat-section admin-readable-form">
    <div className="admin-section-head"><div><h2>관리자 목록</h2><p className="muted">합성 계정용 역할·담당 범위예요. 초대 요청은 화면에 기록돼요.</p></div>
      <button className="btn btn-primary" type="button" onClick={() => { setResult(""); setEdit({ id: crypto.randomUUID(), name: "", email: "",
        role: "HR", scope: "", backup: "", status: "invited" }); }}>관리자 초대</button></div>
    <div className="admin-setting-matrix" aria-label="관리자 목록"><AdminSettingHead labels={["관리자", "현재 역할과 범위", "변경"]} />
      {members.map((member) => <AdminSettingLine key={member.id} label={member.name}
        value={<>{member.role} · {member.scope || "전체"} · {member.status === "active" ? "사용 중" : "초대 요청"}
          <small>대체 담당자 · {members.find((item) => item.id === member.backup)?.name || "미지정"}</small></>}
        action={<button type="button" className="admin-text-action" aria-label={member.name + " 편집"} onClick={() => setEdit(member)}>편집</button>} />)}
    </div>
    {edit && <form className="admin-readable-form admin-review-panel" onSubmit={(event) => void save(event)}>
      <h3>{members.some((member) => member.id === edit.id) ? "관리자 편집" : "관리자 초대 요청"}</h3>
      <div className="admin-form-grid">
        <label className="field">이름<input required value={edit.name} onChange={(event) => setEdit({ ...edit, name: event.target.value })} /></label>
        <label className="field">이메일<input type="email" required={edit.status === "invited"} value={edit.email} onChange={(event) => setEdit({ ...edit, email: event.target.value })} /></label>
        <label className="field">역할<select disabled={edit.id === "demo-admin"} value={edit.role} onChange={(event) => setEdit({ ...edit, role: event.target.value as DemoAdminMember["role"] })}>
          {adminRoles.map((role) => <option key={role}>{role}</option>)}</select></label>
        <label className="field">담당 범위<select value={edit.scope} onChange={(event) => setEdit({ ...edit, scope: event.target.value })}>
          <option value="">전체</option>{[...new Set([...state.hires.map((hire) => hire.department), ...state.cohorts.map((cohort) => cohort.name)])].map((scope) => <option key={scope}>{scope}</option>)}</select></label>
        <label className="field">대체 담당자<select value={edit.backup} onChange={(event) => setEdit({ ...edit, backup: event.target.value })}>
          <option value="">미지정</option>{members.filter((member) => member.id !== edit.id).map((member) => <option key={member.id} value={member.id}>{member.name}</option>)}</select></label>
      </div>
      <section className="admin-access-preview" aria-label="권한 설정 미리보기">
        <h4>권한 설정 미리보기</h4>
        <p><strong>적용 범위</strong> · {edit.scope || "전체"}</p>
        <p><strong>역할</strong> · {edit.role}{
          edit.role === "관리자" || edit.role === "HR" || edit.role === "서류 검수자"
            ? " · 서류 검수 담당으로 지정할 수 있음" : " · 서류 검수 담당 역할 아님"}</p>
        <p>이 화면에서는 합성 관리자 설정을 확인해요. 실제 화면 접근은 운영 계정과 권한 확인이 필요해요.</p>
      </section>
      <div className="admin-form-footer"><button type="button" className="btn btn-secondary" disabled={busy} onClick={() => setEdit(null)}>취소</button><button className="btn btn-primary" disabled={busy}>저장</button></div>
    </form>}
    {result && <p role="status">{result}</p>}
  </section>;
}

function AdminAudit() {
  const { state } = useDemo();
  const [query, setQuery] = useState("");
  const [action, setAction] = useState("");
  const [cohort, setCohort] = useState("");
  const [hire, setHire] = useState("");
  const cohortHires = state.cohorts.find((item) => item.id === cohort)?.hireIds;
  const rows = state.auditLogs.filter((item) => (!action || item.action === action) &&
    (!hire || item.adminContext?.hireId === hire) &&
    (!cohortHires || cohortHires.includes(item.adminContext?.hireId ?? "")) &&
    (item.actorName + " " + item.detail).toLowerCase().includes(query.trim().toLowerCase()));
  return <section className="admin-flat-section admin-readable-form">
    <div className="admin-form-grid"><label className="field">담당자·내용 검색<input type="search" value={query} onChange={(event) => setQuery(event.target.value)} /></label>
      <label className="field">변경 종류<select value={action} onChange={(event) => setAction(event.target.value)}>
        <option value="">전체</option>{[...new Set(state.auditLogs.map((item) => item.action))].map((item) => <option key={item}>{item}</option>)}</select></label>
      <label className="field">기수<select value={cohort} onChange={(event) => { setCohort(event.target.value); setHire(""); }}>
        <option value="">전체 기수</option>{state.cohorts.map((item) => <option value={item.id} key={item.id}>{item.name}</option>)}</select></label>
      <label className="field">입사자<select value={hire} onChange={(event) => setHire(event.target.value)}>
        <option value="">전체 입사자</option>{state.hires.filter((person) => !cohortHires || cohortHires.includes(person.id))
          .map((person) => <option value={person.id} key={person.id}>{person.name}</option>)}</select></label>
    </div>
    {rows.length ? <div className="table-scroll" tabIndex={0} aria-label="변경 내역"><table className="v4-table admin-readable-table"><thead><tr>
      <th>업무</th><th>변경 내용</th><th>나중에 확인할 기록</th></tr></thead><tbody>{rows.map((item) => <tr key={item.id}>
      <td><strong>{item.action}</strong><small className="admin-setting-meta">{item.actorName} · {item.adminContext?.occurredAt ? new Date(item.adminContext.occurredAt).toLocaleString("sv-SE", { timeZone: "Asia/Seoul" }) : item.timestamp}</small></td>
      <td>{item.adminContext ? <details>
        <summary>{item.detail}</summary>
        {item.adminContext.before && item.adminContext.after && <p>변경 전후 · {item.adminContext.before} → {item.adminContext.after}</p>}
        {item.adminContext.hireId && <p>기수 · {state.cohorts.filter((group) => group.hireIds.includes(item.adminContext?.hireId ?? "")).map((group) => group.name).join(", ") || "개별 입사자"}</p>}
      </details> : item.detail}</td><td>{item.adminContext?.documentId
        ? <Link to={"/admin/documents?" + new URLSearchParams({ document: item.adminContext.documentId, status: "all" })}>서류 열기 ›</Link>
        : item.adminContext?.href ? <Link to={item.adminContext.href}>업무 열기 ›</Link> : "—"}</td>
    </tr>)}</tbody></table></div> : <p>조건에 맞는 변경 기록이 없어요.</p>}
  </section>;
}
