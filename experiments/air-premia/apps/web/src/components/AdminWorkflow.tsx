import { useState } from "react";
import { Link, useLocation, useSearchParams } from "react-router-dom";
import { adminMembers, adminToday, updateAdminOperations } from "../demo/adminOperations";
import type { DemoAdminOperations, DemoState, SyntheticHire } from "../demo/contracts";
import { buildOperationalScheduleItems, attendanceKey } from "../demo/helpers";
import { useDemo } from "../demo/store";

type Workflow = NonNullable<DemoAdminOperations["workflow"]>;
type MentorRecord = NonNullable<Workflow["hires"]>[string];
type InquiryList = NonNullable<Workflow["inquiries"]>;
export const educationTimeFields = {
  preparation: "자료 준비", guidance: "직접 지도", questions: "질문 응대", feedback: "피드백",
} as const;
type TimeField = keyof typeof educationTimeFields;
const timeFields = Object.entries(educationTimeFields) as [TimeField, string][];
const emptyMentor: MentorRecord = { mentor: "", accessReady: false, teamBriefed: false, firstWork: "", minutes: {} };
export const workflowHref = "/admin/settings?tab=workflow";
const hirePath = (id: string) => "/admin/hires?" + new URLSearchParams({ hire: id, task: "readiness" });
function beforeStart(date: string, days: number | undefined) {
  return days === undefined ? "" : new Date(Date.parse(date) - days * 86_400_000).toISOString().slice(0, 10);
}

export function workflowUpdate(state: DemoState, values: Partial<Workflow>, action: string, detail: string, hireId?: string) {
  return updateAdminOperations(state, { workflow: { ...state.adminOperations?.workflow, ...values } },
    action, detail, { ...(hireId ? { hireId } : {}), href: hireId ? hirePath(hireId) : workflowHref });
}

export function hireWorkflow(state: DemoState, hireId: string): MentorRecord {
  const record = state.adminOperations?.workflow?.hires?.[hireId];
  if (record) return record;
  try {
    const previous = JSON.parse(localStorage.getItem("air-premia-admin-measurement:" + state.resetEpoch + ":" + hireId) ?? "null");
    const total = Number(previous?.minutes);
    return { ...emptyMentor, firstWork: typeof previous?.first === "string" ? previous.first : "",
      minutes: previous?.minutes?.trim?.() && Number.isSafeInteger(total) && total >= 0 ? { guidance: total } : {} };
  } catch { return emptyMentor; }
}

function readiness(state: DemoState, hire: SyntheticHire) {
  const record = hireWorkflow(state, hire.id);
  const required = hire.assignedActivities.filter((activity) => activity.required && !activity.ojtCode);
  const cohort = state.cohorts.find((group) => group.hireIds.includes(hire.id));
  const rules = cohort ? state.adminOperations?.workflow?.dependencies?.[cohort.programId] : undefined;
  return [
    { title: "필수교육", done: hire.assignedJourneyVersion !== null && required.every((activity) => hire.completions[activity.id]),
      owner: hire.hrContactName || "HR", due: "", href: "/admin/schedule?" + new URLSearchParams({ hire: hire.id }) },
    { title: rules?.[0]?.title || "업무 도구 접근", done: record.accessReady, owner: rules?.[0]?.owner || "IT", due: beforeStart(hire.startDate, rules?.[0]?.daysBefore), href: "" },
    { title: rules?.[1]?.title || "팀 안내", done: record.teamBriefed, owner: rules?.[1]?.owner || record.mentor || "현업 선임", due: beforeStart(hire.startDate, rules?.[1]?.daysBefore), href: "" },
  ];
}

export function AdminHireReadiness({ hire, mentorMode = false }: { hire: SyntheticHire; mentorMode?: boolean }) {
  const { state, commitAdminOperations } = useDemo();
  const record = hireWorkflow(state, hire.id);
  const [draft, setDraft] = useState(record);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const items = readiness(state, hire);
  async function confirmToolAccess() {
    if (busy || record.accessReady) return;
    setBusy(true);
    try {
      const result = await commitAdminOperations((current) => {
        const latest = hireWorkflow(current, hire.id);
        if (!latest.mentor || record.mentor !== latest.mentor || current.adminOperations?.hires?.[hire.id]?.status === "cancelled") {
          return { ok: false, message: "선임 배정과 입사 상태를 다시 확인해 주세요." };
        }
        return workflowUpdate(current, { hires: { ...current.adminOperations?.workflow?.hires,
          [hire.id]: { ...latest, accessReady: true,
            ...(latest.teamBriefed && readiness(current, hire)[0]?.done ? { readyAt: latest.readyAt || adminToday() } : {}) },
        } }, "업무 도구 접근 확인", hire.name, hire.id);
      });
      if (result.ok) setDraft((value) => ({ ...value, accessReady: true }));
      setMessage(result.message);
    } finally { setBusy(false); }
  }
  const mandatory = hire.assignedActivities.filter((activity) => activity.required && !activity.ojtCode);
  const educationDoneAt = mandatory.length && items[0]?.done
    ? mandatory.map((activity) => hire.completions[activity.id]?.completedAt ?? "").sort().at(-1) : null;
  const mentors = [...new Set([...adminMembers(state).filter((member) => member.role === "현업 팀장" && member.status === "active").map((member) => member.name),
    ...state.hires.flatMap((person) => person.assignedActivities.map((activity) => activity.ownerName ?? "")).filter(Boolean), record.mentor].filter(Boolean))];
  return <section id="hire-readiness" tabIndex={-1} className="admin-flow-section">
    <header className="admin-flow-heading"><h2>실무 투입 준비</h2><span>{items.filter((item) => item.done).length}/{items.length} 확인</span></header>
    <ul className="admin-flow-lines">{items.map((item, index) => <li key={item.title}>
      <strong>{item.title}</strong><span>{item.owner}{item.due && <small>{item.due}까지</small>}</span>
      {item.href && !mentorMode ? <Link to={item.href}>{item.done ? "이수 완료" + (educationDoneAt ? " · " + educationDoneAt.slice(0, 10) : "") : "교육 일정 확인"}</Link>
        : mentorMode && index === 1 && !item.done ? <button type="button" className="v4-btn" disabled={busy} onClick={() => void confirmToolAccess()}>바로 확인</button>
        : <span>{item.done ? "확인 완료" : "확인 대기"}</span>}
    </li>)}</ul>
    <form onSubmit={async (event) => {
      event.preventDefault();
      setBusy(true);
      try {
        const result = await commitAdminOperations((current) => {
          const active = current.hires.find((person) => person.id === hire.id);
          if (!active || current.adminOperations?.hires?.[hire.id]?.status === "cancelled") return { ok: false, message: "현재 입사 상태를 먼저 확인해 주세요." };
          const latest = hireWorkflow(current, hire.id);
          if (draft.firstWork && (draft.firstWork < active.startDate || draft.firstWork > adminToday())) return { ok: false, message: "실무 참여일은 입사일부터 오늘 사이로 입력해 주세요." };
          const next: MentorRecord = { ...draft, mentor: mentorMode ? latest.mentor : draft.mentor };
          if (mentorMode && latest.mentor !== record.mentor) return { ok: false, message: "선임 배정이 바뀌었어요. 목록을 다시 열어 주세요." };
          const allReady = readiness(current, active)[0]?.done && draft.accessReady && draft.teamBriefed;
          if (allReady) next.readyAt = latest.readyAt || adminToday();
          else delete next.readyAt;
          return workflowUpdate(current, { hires: { ...current.adminOperations?.workflow?.hires, [hire.id]: next } }, "실무 준비 기록", active.name, hire.id);
        });
        setMessage(result.message);
      } finally { setBusy(false); }
    }}>
      <div className="admin-flow-fields">
        {!mentorMode && <label>현업 선임<select value={draft.mentor} onChange={(event) => setDraft({ ...draft, mentor: event.target.value })}>
          <option value="">선임 미배정</option>{mentors.map((name) => <option key={name}>{name}</option>)}
        </select></label>}
        <label>첫 실무 참여일<input type="date" min={hire.startDate} max={adminToday()} value={draft.firstWork} onChange={(event) => setDraft({ ...draft, firstWork: event.target.value })} /></label>
      </div>
      <div className="admin-flow-checks">
        <label><input type="checkbox" checked={draft.accessReady} onChange={(event) => setDraft({ ...draft, accessReady: event.target.checked })} />{items[1]?.title} 확인</label>
        <label><input type="checkbox" checked={draft.teamBriefed} onChange={(event) => setDraft({ ...draft, teamBriefed: event.target.checked })} />{items[2]?.title} 완료</label>
      </div>
      {record.readyAt && <p>실무 준비 확인일 {record.readyAt}</p>}
      <fieldset className="admin-flow-time"><legend>선임 교육 누적시간 (분)</legend><div className="admin-flow-fields">
        {timeFields.map(([key, label]) => <label key={key}>{label}<input type="number" min="0" value={draft.minutes[key] ?? ""} onChange={(event) => {
          const minutes = { ...draft.minutes };
          if (event.target.value === "") delete minutes[key];
          else minutes[key] = event.target.valueAsNumber;
          setDraft({ ...draft, minutes });
        }} /></label>)}
      </div></fieldset>
      <div className="admin-flow-actions"><span role="status">{message}</span><button type="submit" className="v4-btn v4-btn-primary" disabled={busy}>준비 기록 저장</button></div>
    </form>
  </section>;
}

export function AdminMentorInbox({ standalone = false }: { standalone?: boolean }) {
  const { state } = useDemo();
  const [params, setParams] = useSearchParams();
  const names = [...new Set(state.hires.map((hire) => hireWorkflow(state, hire.id).mentor).filter(Boolean))];
  const requestedMentor = params.get("mentor") ?? "";
  const mentor = names.includes(requestedMentor) ? requestedMentor : names[0] ?? "";
  const people = state.hires.filter((hire) => mentor && hireWorkflow(state, hire.id).mentor === mentor && state.adminOperations?.hires?.[hire.id]?.status !== "cancelled");
  const current = people.find((hire) => hire.id === params.get("hire")) ?? people[0];
  function select(key: string, value: string) {
    const next = new URLSearchParams(params); next.set(key, value);
    if (key === "mentor") next.delete("hire");
    setParams(next);
  }
  return <section className="admin-flow-section">
    <header className="admin-flow-heading">{standalone ? <h1>선임 업무함</h1> : <h2>선임 업무함</h2>}<span>역할 미리보기</span></header>
    {standalone && <p>담당 입사자의 준비 상태를 확인하고 첫 실무 참여와 교육시간을 기록해요.</p>}
    {names.length ? <div className="admin-flow-split">
      <div><label className="admin-flow-field">현업 선임<select value={mentor} onChange={(event) => select("mentor", event.target.value)}>
        {names.map((name) => <option key={name}>{name}</option>)}</select></label>
        <ul className="admin-flow-people">{people.map((hire) => <li key={hire.id}><button className="v4-btn" aria-pressed={current?.id === hire.id} onClick={() => select("hire", hire.id)}>
          <strong>{hire.name}</strong><span>{hire.startDate} 입사 · 확인 {readiness(state, hire).filter((item) => !item.done).length}건</span></button></li>)}</ul></div>
      {current && <AdminHireReadiness key={current.id} hire={current} mentorMode />}
    </div> : <p>담당 입사자가 아직 없어요. {standalone ? "HR이 선임을 지정하면 이곳에서 확인할 수 있어요." : <Link to="/admin/hires">입사자 상세에서 선임 지정</Link>}</p>}
  </section>;
}

export function AdminInquiryDesk() {
  const { state, commitAdminOperations } = useDemo();
  const entry = useLocation().state as { question?: string } | null;
  const rows = state.adminOperations?.workflow?.inquiries ?? [];
  const contents = state.contents.filter((content) => !content.ojtCode);
  const [draft, setDraft] = useState({ question: entry?.question?.slice(0, 260) ?? "", topic: "계정·업무 도구", contentId: "", cohortId: "" });
  const [message, setMessage] = useState("");
  async function save(entries: (current: InquiryList) => InquiryList, detail: string) {
    const result = await commitAdminOperations((current) => workflowUpdate(current,
      { inquiries: entries(current.adminOperations?.workflow?.inquiries ?? []) }, "교육 개선 기록", detail));
    setMessage(result.message);
    return result.ok;
  }
  return <section className="admin-flow-section">
    <header className="admin-flow-heading"><h2>반복 문의와 교육 개선</h2></header>
    <form onSubmit={async (event) => {
      event.preventDefault();
      if (!draft.question.trim()) return;
      const row = { ...draft, id: crypto.randomUUID(), question: draft.question.trim(), status: "open" as const, createdAt: new Date().toISOString() };
      if (await save((entries) => [row, ...entries], row.topic)) setDraft({ ...draft, question: "" });
    }}>
      <div className="admin-flow-fields">
        <label>문의 내용<input maxLength={260} required value={draft.question} onChange={(event) => setDraft({ ...draft, question: event.target.value })} /></label>
        <label>주제<select value={draft.topic} onChange={(event) => setDraft({ ...draft, topic: event.target.value })}>
          {["계정·업무 도구", "첫 출근", "회사 제도", "공통 업무 절차", "기타"].map((topic) => <option key={topic}>{topic}</option>)}
        </select></label>
        <label>발생 기수<select value={draft.cohortId} onChange={(event) => setDraft({ ...draft, cohortId: event.target.value })}>
          <option value="">기수 공통</option>{state.cohorts.map((cohort) => <option key={cohort.id} value={cohort.id}>{cohort.name}</option>)}
        </select></label>
        <label>보완할 교육<select value={draft.contentId} onChange={(event) => setDraft({ ...draft, contentId: event.target.value })}>
          <option value="">검토 후 연결</option>{contents.map((content) => <option key={content.id} value={content.id}>{content.title} · v{content.version}</option>)}
        </select></label>
      </div>
      <div className="admin-flow-actions"><span role="status">{message}</span><button className="v4-btn v4-btn-primary">문의 기록</button></div>
    </form>
    <ul className="admin-flow-lines">{rows.map((row) => {
      const selected = contents.find((item) => item.id === row.contentId);
      const version = selected?.status === "published" ? selected.version : undefined;
      const cohort = state.cohorts.find((item) => item.id === row.cohortId);
      return <li key={row.id}>
      <div><strong>{row.question}</strong><small>{row.topic} · {cohort?.name ?? "기수 공통"} · 같은 주제 {rows.filter((item) => item.topic === row.topic && (item.cohortId || "") === (row.cohortId || "")).length}건</small></div>
      <label><span className="admin-flow-sr">연결 교육</span><select value={row.contentId} onChange={(event) => {
        const contentId = event.target.value;
        void save((entries) => entries.map((item) => {
          if (item.id !== row.id) return item;
          const next: InquiryList[number] = { ...item, contentId, status: contentId ? "planned" : "open" };
          delete next.publishedVersion;
          return next;
        }), row.topic);
      }}><option value="">교육 선택</option>{contents.map((item) => <option key={item.id} value={item.id}>{item.title} · v{item.version}</option>)}</select></label>
      <div className="admin-flow-actions">{row.contentId && <Link to={"/admin/studio?" + new URLSearchParams({ content: row.contentId })}>교육 열기</Link>}
        {row.status === "updated" ? <span>{row.publishedVersion ? "반영 기록 · v" + row.publishedVersion : "반영 기록 완료"}</span>
          : <button className="v4-btn" disabled={version === undefined} onClick={() => {
            if (version === undefined) return;
            void save((entries) => entries.map((item) => item.id === row.id && item.contentId === row.contentId ?
              { ...item, status: "updated", publishedVersion: version } : item), row.topic);
          }}>게시본 반영 기록</button>}</div>
    </li>;})}</ul>
  </section>;
}

export function AdminCohortCloseout() {
  const { state, commitAdminOperations } = useDemo();
  const [params, setParams] = useSearchParams();
  const group = state.cohorts.find((item) => item.id === params.get("cohort")) ?? state.cohorts[0];
  const saved = group && state.adminOperations?.workflow?.cohortReviews?.[group.id];
  const [draft, setDraft] = useState({ owner: saved?.owner ?? "", due: saved?.due ?? "", notes: saved?.notes ?? "" });
  const [message, setMessage] = useState("");
  if (!group) return <p>마감할 기수가 없어요.</p>;
  const people = state.hires.filter((hire) => group.hireIds.includes(hire.id) && state.adminOperations?.hires?.[hire.id]?.status !== "cancelled");
  const attendance = buildOperationalScheduleItems(state, group.id).flatMap((session) => session.attendees.flatMap(({ hire, activity, meta }) => {
    if (session.assignedJourneyVersion === null || session.dateIso > adminToday() || meta.completionPolicy !== "admin_attendance") return [];
    const key = attendanceKey(hire.id, session.assignedJourneyVersion, activity.id);
    const record = state.attendanceRecords[key];
    return [{ record, makeup: record?.status === "absent" && !state.adminOperations?.makeup?.[key + ":" + record.confirmedAt]?.completed }];
  }));
  const remaining = people.filter((hire) => !hireWorkflow(state, hire.id).firstWork);
  return <section className="admin-flow-section">
    <header className="admin-flow-heading"><h2>기수 마감 검토</h2>{saved && <span>인계 기록 있음 · {saved.recordedAt}</span>}</header>
    <label className="admin-flow-field">기수<select value={group.id} onChange={(event) => {
      const groupId = event.target.value;
      const next = new URLSearchParams(params); next.set("cohort", groupId); setParams(next);
      const record = state.adminOperations?.workflow?.cohortReviews?.[groupId];
      setDraft({ owner: record?.owner ?? "", due: record?.due ?? "", notes: record?.notes ?? "" }); setMessage("");
    }}>{state.cohorts.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
    <p>기수 배정 버전 {group.targetJourneyVersion === null ? "미배정" : "v" + group.targetJourneyVersion}</p>
    <ul className="admin-flow-lines"><li><strong>첫 실무 미기록</strong><span>{remaining.length}명</span><Link to={"/admin/settings?tab=report&focus=first-work&cohort=" + encodeURIComponent(group.id)}>명단 보기</Link></li>
      <li><strong>출석 미확인</strong><span>{attendance.filter(({ record }) => !record || record.status === "pending").length}건</span><Link to={"/admin/settings?tab=report&focus=attendance&cohort=" + encodeURIComponent(group.id)}>명단 보기</Link></li>
      <li><strong>보충교육 대기</strong><span>{attendance.filter(({ makeup }) => makeup).length}건</span><Link to={"/admin/settings?tab=report&focus=makeup&cohort=" + encodeURIComponent(group.id)}>명단 보기</Link></li></ul>
    <form onSubmit={async (event) => {
      event.preventDefault();
      if (!draft.owner.trim() || !draft.notes.trim()) return;
      const result = await commitAdminOperations((current) => workflowUpdate(current, { cohortReviews: {
        ...current.adminOperations?.workflow?.cohortReviews, [group.id]: { ...draft, owner: draft.owner.trim(), notes: draft.notes.trim(), recordedAt: adminToday() },
      } }, "기수 인계 기록", group.name));
      setMessage(result.message);
    }}>
      <div className="admin-flow-fields">
        <label>후속 담당자<input required value={draft.owner} onChange={(event) => setDraft({ ...draft, owner: event.target.value })} /></label>
        <label>후속 기한<input type="date" required value={draft.due} onChange={(event) => setDraft({ ...draft, due: event.target.value })} /></label>
        <label>남은 일과 다음 기수 개선<textarea required value={draft.notes} onChange={(event) => setDraft({ ...draft, notes: event.target.value })} /></label>
      </div>
      <div className="admin-flow-actions"><span role="status">{message}</span><button className="v4-btn v4-btn-primary">후속 업무 인계 저장</button></div>
    </form>
  </section>;
}

export function AdminPreparationRules({ programId }: { programId: string }) {
  const { state, commitAdminOperations } = useDemo();
  const defaults = [{ title: "업무 도구 접근", owner: "IT", daysBefore: 3 }, { title: "팀 안내", owner: "현업 선임", daysBefore: 1 }];
  const [rows, setRows] = useState(state.adminOperations?.workflow?.dependencies?.[programId] ?? defaults);
  const [message, setMessage] = useState("");
  return <details className="admin-flow-section"><summary>실무 준비 선행 작업</summary>
    <form onSubmit={async (event) => {
      event.preventDefault();
      if (rows.some((row) => !row.title.trim() || !row.owner.trim())) return;
      const result = await commitAdminOperations((current) => workflowUpdate(current, {
        dependencies: { ...current.adminOperations?.workflow?.dependencies, [programId]: rows },
      }, "실무 준비 규칙", current.programs.find((item) => item.id === programId)?.name ?? programId));
      setMessage(result.message);
    }}>
      {rows.map((row, index) => <div className="admin-flow-fields" key={index}>
        <label>준비 항목<input required value={row.title} onChange={(event) => setRows(rows.map((item, i) => i === index ? { ...item, title: event.target.value } : item))} /></label>
        <label>담당자 또는 팀<input required value={row.owner} onChange={(event) => setRows(rows.map((item, i) => i === index ? { ...item, owner: event.target.value } : item))} /></label>
        <label>입사 전 (일)<input required min="0" max="90" type="number" value={row.daysBefore} onChange={(event) => setRows(rows.map((item, i) => i === index ? { ...item, daysBefore: Number(event.target.value) } : item))} /></label>
      </div>)}
      <div className="admin-flow-actions"><span role="status">{message}</span><button className="v4-btn v4-btn-primary">선행 작업 저장</button></div>
    </form>
  </details>;
}
