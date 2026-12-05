import { AdminChangeList, type AdminChange } from "./AdminChangeList";
import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { adminMembers, adminSite, hireArrival, hireStatusLabel, updateAdminOperations } from "../demo/adminOperations";
import type { DemoHireOperations, SyntheticHire } from "../demo/contracts";
import { addDaysToIsoDate, attendanceKey, resolveActivityMeta } from "../demo/helpers";
import { useDemo } from "../demo/store";

export function AdminHireRouting({ hire }: { hire: SyntheticHire }) {
  const { state, commitAdminOperations } = useDemo();
  const operations = state.adminOperations?.hires?.[hire.id];
  const site = adminSite(state);
  const arrival = hireArrival(state, hire);
  const [editing, setEditing] = useState(false);
  const [preview, setPreview] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [date, setDate] = useState(hire.startDate);
  const [owner, setOwner] = useState(hire.hrContactName);
  const [override, setOverride] = useState(operations?.arrivalOverride ?? { location: "", time: "", contact: "" });
  const [siteId, setSiteId] = useState(operations?.siteId ?? "");
  const [status, setStatus] = useState<DemoHireOperations["status"]>(operations?.status ?? "scheduled");
  const deadline = operations?.documentDue || addDaysToIsoDate(hire.startDate, -1);
  const [due, setDue] = useState(deadline);
  const [followsDate, setFollowsDate] = useState(true);
  const [preserve, setPreserve] = useState<string[]>([]);
  const [baseline, setBaseline] = useState("");
  const fingerprint = JSON.stringify([hire.startDate, hire.hrContactName, operations, site, state.preboardingConfig]);
  const nextDeadline = followsDate ? addDaysToIsoDate(date, -1) : due;
  const validDeadline = status === "cancelled" || Boolean(nextDeadline && nextDeadline <= date);
  const selectedSite = site.worksites.find((item) => item.id === siteId);
  const editedArrival = hireArrival({ ...state, adminOperations: { ...state.adminOperations,
    hires: { ...state.adminOperations?.hires, [hire.id]: { siteId, status, documentDue: nextDeadline,
      scheduleAnchor: operations?.scheduleAnchor || hire.startDate, scheduleDates: operations?.scheduleDates ?? {}, arrivalOverride: override } } } }, { ...hire, hrContactName: owner });
  const activities = hire.assignedActivities.flatMap((activity) => {
    const meta = resolveActivityMeta(activity);
    if (activity.ojtCode || meta.activityType === "ojt_mission") return [];
    const attendance = hire.assignedJourneyVersion === null ? undefined :
      state.attendanceRecords[attendanceKey(hire.id, hire.assignedJourneyVersion, activity.id)];
    const oldDate = operations?.scheduleDates[activity.id] || addDaysToIsoDate(hire.startDate, meta.dayOffset);
    const locked = Boolean(hire.completions[activity.id] || (attendance && attendance.status !== "pending"));
    const newDate = locked || preserve.includes(activity.id) ? oldDate : addDaysToIsoDate(date, meta.dayOffset);
    return [{ id: activity.id, title: activity.title, oldDate, newDate, locked }];
  });
  const changed = date !== hire.startDate || owner.trim() !== hire.hrContactName || siteId !== (operations?.siteId ?? "") ||
    status !== (operations?.status ?? "scheduled") || nextDeadline !== deadline ||
    JSON.stringify(override) !== JSON.stringify(operations?.arrivalOverride ?? { location: "", time: "", contact: "" });
  const backupId = adminMembers(state).find((item) => item.name === hire.hrContactName)?.backup;
  const backup = adminMembers(state).find((item) => item.id === backupId);
  const changeRows: AdminChange[] = [
    ["date", "입사일", hire.startDate, date], ["status", "입사 상태", hireStatusLabel[operations?.status ?? "scheduled"], hireStatusLabel[status]],
    ["site", "근무지", arrival.siteName, editedArrival.siteName], ["place", "집결 장소", arrival.location, editedArrival.location],
    ["time", "집결 시각", arrival.time, editedArrival.time], ["contact", "현장 연락처", arrival.contact, editedArrival.contact],
    ["owner", "입사 담당자", hire.hrContactName, owner.trim()], ["deadline", "서류 제출 기한", deadline, status === "cancelled" ? "해당 없음" : nextDeadline],
  ].flatMap(([key, label, before, after]) => key && label && before !== after ? [{ key, label, before: before || "미지정", after: after || "미지정" }] : []);
  const noticeText = status === "cancelled" ? "입사 예정이 취소됐어요. 문의 " + owner.trim() :
    status === "postponed" ? "입사 일정이 연기됐어요. 확정 일정은 입사 담당자에게 문의해 주세요. 문의 " + owner.trim() :
    site.noticeTemplate + " " + date + " · " + editedArrival.time + " · " + editedArrival.location +
      " · 담당 " + owner.trim() + " · 서류 제출 기한 " + nextDeadline;

  function openEditor() {
    setDate(hire.startDate); setOwner(hire.hrContactName); setSiteId(operations?.siteId ?? "");
    setOverride(operations?.arrivalOverride ?? { location: "", time: "", contact: "" });
    setStatus(operations?.status ?? "scheduled"); setDue(deadline); setFollowsDate(!operations?.documentDue || deadline === addDaysToIsoDate(hire.startDate, -1));
    setPreserve([]); setBaseline(fingerprint); setPreview(false); setMessage(""); setEditing(true);
  }

  async function saveChange() {
    if (!changed || busy || !owner.trim() || !validDeadline) return;
    setBusy(true);
    try {
      const result = await commitAdminOperations((current) => {
        const currentHire = current.hires.find((item) => item.id === hire.id);
        const currentOps = current.adminOperations?.hires?.[hire.id];
        if (!currentHire || JSON.stringify([currentHire.startDate, currentHire.hrContactName, currentOps, adminSite(current), current.preboardingConfig]) !== baseline) {
          return { ok: false, message: "다른 창에서 입사 정보나 공통 안내를 변경했어요. 편집을 다시 열어 확인해 주세요." };
        }
        if (date !== hire.startDate && (JSON.stringify(currentHire.completions) !== JSON.stringify(hire.completions) ||
          hire.assignedJourneyVersion !== currentHire.assignedJourneyVersion ||
          hire.assignedActivities.some((activity) => hire.assignedJourneyVersion !== null &&
            current.attendanceRecords[attendanceKey(hire.id, hire.assignedJourneyVersion, activity.id)]?.status !==
            state.attendanceRecords[attendanceKey(hire.id, hire.assignedJourneyVersion, activity.id)]?.status))) {
          return { ok: false, message: "교육 상태가 바뀌었어요. 목록을 다시 확인해 주세요." };
        }
        const notices = currentOps?.notice?.status === "pending" ? currentOps.notice.text.split("\n").filter((line) => line.includes("교육 일정이 변경됐어요.")) : [];
        const next: DemoHireOperations = {
          ...currentOps, siteId, status, arrivalOverride: override, documentDue: nextDeadline, scheduleAnchor: currentOps?.scheduleAnchor || hire.startDate,
          scheduleDates: date === hire.startDate ? currentOps?.scheduleDates ?? {} :
            Object.fromEntries(activities.map((item) => [item.id, item.newDate])),
          notice: { text: [noticeText, ...notices].join("\n"), status: "pending", recordedAt: new Date().toISOString() },
        };
        return updateAdminOperations({ ...current, hires: current.hires.map((item) => item.id === hire.id ?
          { ...item, startDate: date, hrContactName: owner.trim() } : item) },
        { hires: { ...current.adminOperations?.hires, [hire.id]: next } }, "입사 정보 변경",
        [hire.name, hire.startDate + " → " + date, arrival.siteName + " → " + (selectedSite?.name ?? "공통 안내"),
          hire.hrContactName + " → " + owner.trim(), hireStatusLabel[status]].join(" · "));
      });
      setMessage(result.message);
      if (result.ok) { setEditing(false); setPreview(false); }
    } finally { setBusy(false); }
  }

  async function publishNotice() {
    if (!operations?.notice || operations.notice.status !== "pending" || busy) return;
    setBusy(true);
    try {
      const result = await commitAdminOperations((current) => {
        const operation = current.adminOperations?.hires?.[hire.id];
        if (operation?.notice?.status !== "pending" || operation.notice.recordedAt !== operations.notice?.recordedAt) {
          return { ok: false, message: "안내가 변경됐어요. 최신 내용을 확인해 주세요." };
        }
        return updateAdminOperations(current, { hires: { ...current.adminOperations?.hires,
          [hire.id]: { ...operation, notice: { ...operation.notice, status: "delivered", recordedAt: new Date().toISOString() } } } },
        "입사자 변경 안내", hire.name + " · 입사자 화면에 게시");
      });
      setMessage(result.message);
    } finally { setBusy(false); }
  }

  return <section className="admin-hire-operations admin-readable-form" aria-label="입사 정보와 변경 안내">
    <div className="admin-section-head"><div><h3>첫 출근 정보</h3><span className="v4-badge">{hireStatusLabel[operations?.status ?? "scheduled"]}</span></div>
      {!editing && <button type="button" className="btn btn-secondary" onClick={openEditor}>입사 정보 변경</button>}</div>
    <dl className="admin-workflow-status">
      <div><dt>입사일</dt><dd>{hire.startDate}</dd></div><div><dt>집결 장소</dt><dd>{arrival.location}</dd></div>
      <div><dt>집결 시각</dt><dd>{arrival.time}</dd></div><div><dt>현장 연락처</dt><dd>{arrival.contact}</dd></div>
      <div><dt>입사 담당자</dt><dd>{hire.hrContactName}</dd></div><div><dt>서류 제출 기한</dt><dd>{operations?.status === "cancelled" ? "해당 없음" : deadline}</dd></div>
    </dl>
    {operations?.notice && <div className="admin-review-panel admin-readable-form">
      <strong>{operations.notice.status === "pending" ? "게시 대기" : operations.notice.acknowledgedAt ? "입사자 확인 완료" : "게시 완료 · 입사자 확인 대기"}</strong>
      <p>{operations.notice.text}</p>
      {operations.notice.status === "pending" && <button type="button" className="btn btn-primary" disabled={busy || editing} onClick={() => void publishNotice()}>입사자 화면에 안내 게시</button>}
    </div>}
    {editing && <form className="admin-readable-form admin-review-panel" onSubmit={(event: FormEvent<HTMLFormElement>) => { event.preventDefault(); if (validDeadline) setPreview(true); }}>
      <h3>변경할 입사 정보</h3>
      <div className="admin-form-grid">
        <label className="field">입사 상태<select value={status} onChange={(event) => { setPreview(false); setStatus(event.target.value as DemoHireOperations["status"]); }}>
          {Object.entries(hireStatusLabel).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select></label>
        <label className="field">입사일 변경<input type="date" required value={date} onChange={(event) => { setPreview(false); setDate(event.target.value); }} /></label>
        <label className="field">첫 출근 근무지<select value={siteId} onChange={(event) => { setPreview(false); setSiteId(event.target.value); }}>
          <option value="">공통 안내</option>{site.worksites.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
        <label className="field">입사 담당자 변경<input required list={"admin-owners-" + hire.id} value={owner} onChange={(event) => { setPreview(false); setOwner(event.target.value); }} />
          <datalist id={"admin-owners-" + hire.id}>{[...new Set(adminMembers(state).flatMap((item) => item.role === "관리자" || item.role === "HR" ? [item.name] : []))].map((item) => <option key={item} value={item} />)}</datalist></label>
        <label className="admin-toggle"><input type="checkbox" checked={followsDate} onChange={(event) => { setPreview(false); setFollowsDate(event.target.checked); }} /> 서류 기한을 입사 전날로 맞추기</label>
        {!followsDate && <label className="field">서류 제출 기한 변경<input type="date" max={date} required value={due} onChange={(event) => { setPreview(false); setDue(event.target.value); }} /></label>}
      </div>
      <details>
        <summary>이 입사자만 다른 장소·시각·연락처 사용</summary>
        <div className="admin-form-grid">
          {(["location", "time", "contact"] as const).map((key) => <label className="field" key={key}>
            {{ location: "개별 집결 장소", time: "개별 집결 시각", contact: "개별 연락처" }[key]}
            <input type={key === "time" ? "time" : "text"} value={override[key]} onChange={(event) => {
              setPreview(false); setOverride({ ...override, [key]: event.target.value });
            }} />
          </label>)}
        </div>
      </details>
      {backup && <div><button type="button" className="btn btn-secondary" onClick={() => {
        setOwner(backup.name); setPreview(false);
      }}>대체 담당자 {backup.name}에게 인계</button></div>}
      {preview && <div className="admin-readable-form">
        <h3>저장 전 변경 확인</h3>
        <AdminChangeList rows={changeRows} />
        {status === "cancelled" ? <p>미완료 일반 교육 일정은 운영 목록에서 숨기고 이수 기록은 보관해요.</p> :
          date !== hire.startDate && activities.length > 0 && <ul className="admin-review-list">{activities.map((item) => <li key={item.id}>
            <div><strong>{item.title}</strong><small>{item.oldDate === item.newDate ? item.oldDate + " 유지" : item.oldDate + " → " + item.newDate}</small></div>
            {item.locked ? <span className="v4-badge">출석 기록 보존</span> : <label className="admin-toggle">
              <input type="checkbox" checked={preserve.includes(item.id)} onChange={(event) => setPreserve((previous) =>
                event.target.checked ? [...previous, item.id] : previous.filter((value) => value !== item.id))} /> 기존 일정 유지</label>}
          </li>)}</ul>}
        <p className="muted">변경을 저장한 뒤 내용을 확인하고 입사자 화면에 게시할 수 있어요.</p>
      </div>}
      <div className="admin-form-footer"><button type="button" className="btn btn-secondary" disabled={busy} onClick={() => setEditing(false)}>닫기</button>
        {preview ? <button type="button" className="btn btn-primary" disabled={busy || !changed} onClick={() => void saveChange()}>입사 변경 저장</button> :
          <button className="btn btn-primary" disabled={!changed || !validDeadline}>변경 내용 확인</button>}</div>
    </form>}
    {message && <p role="status">{message}</p>}
    <Link to={"/admin/settings?tab=audit"}>변경 이력 보기</Link>
  </section>;
}
