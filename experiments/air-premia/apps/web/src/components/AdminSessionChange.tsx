import { Link } from "react-router-dom";
import { findAdminScheduleConflicts } from "../demo/adminReadiness";
import { useState } from "react";
import { updateAdminOperations } from "../demo/adminOperations";
import { attendanceKey, buildOperationalScheduleItems, type OperationalScheduleItem } from "../demo/helpers";
import { useDemo } from "../demo/store";

export function AdminSessionChange({ item, onSaved }: { item: OperationalScheduleItem; onSaved: () => void }) {
  const { state, commitAdminOperations } = useDemo();
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const initialProposal = { date: item.dateIso, time: item.meta.startTime, owner: item.meta.ownerName, location: item.meta.locationLabel };
  const [proposal, setProposal] = useState(initialProposal);
  const [noticeDraft, setNoticeDraft] = useState("");
  const targets = item.attendees.filter(({ hire, activity }) => {
    const record = item.assignedJourneyVersion === null ? undefined : state.attendanceRecords[attendanceKey(hire.id, item.assignedJourneyVersion, activity.id)];
    return !activity.ojtCode && !hire.completions[activity.id] && (!record || record.status === "pending") &&
      state.adminOperations?.hires?.[hire.id]?.status !== "cancelled";
  });
  const conflicts = editing ? findAdminScheduleConflicts(buildOperationalScheduleItems(state, null), item, proposal, targets.map(({ hire }) => hire.id)) : [];
  const noticeText = item.activity.title + " 교육 일정이 변경됐어요. " + item.dateIso + " " + item.meta.startTime + " → " +
    proposal.date + " " + proposal.time + " · " + proposal.location + " · 담당 " + proposal.owner;
  return <div className="admin-readable-form">
    {!editing && <div className="admin-attendance-batch"><button type="button" className="v4-btn admin-attendance-button" onClick={() => { setProposal(initialProposal); setNoticeDraft(""); setMessage(""); setEditing(true); }}>일정·담당자 변경</button></div>}
    {editing && <form className="admin-review-panel admin-readable-form" onSubmit={async (event) => {
      event.preventDefault();
      if (saving) return;
      const data = new FormData(event.currentTarget);
      const date = String(data.get("date") ?? "");
      const time = String(data.get("time") ?? "");
      const owner = String(data.get("owner") ?? "").trim();
      const location = String(data.get("location") ?? "").trim();
      if (!date || !time || !owner || !location) { setMessage("날짜, 시각, 담당자, 장소를 모두 입력해 주세요."); return; }
      if (date === item.dateIso && time === item.meta.startTime && owner === item.meta.ownerName && location === item.meta.locationLabel) {
        setMessage("교육 일정에 바뀐 항목이 없어요."); return;
      }
      setSaving(true);
      try {
        const result = await commitAdminOperations((state) => {
          const latest = buildOperationalScheduleItems(state, null).find((entry) => entry.id === item.id);
          if (!latest || latest.assignedJourneyVersion === null) return { ok: false, message: "일정이 변경됐어요. 목록을 다시 확인해 주세요." };
          const version = latest.assignedJourneyVersion;
          const targets = latest.attendees.filter(({ hire, activity }) => {
            const record = state.attendanceRecords[attendanceKey(hire.id, version, activity.id)];
            return !activity.ojtCode && !hire.completions[activity.id] && (!record || record.status === "pending") &&
              state.adminOperations?.hires?.[hire.id]?.status !== "cancelled";
          });
          if (!targets.length) return { ok: false, message: "변경할 미확인 입사자가 없어요." };
          const hires = { ...state.adminOperations?.hires };
          for (const { hire, activity } of targets) {
            const previous = hires[hire.id];
            const changeText = noticeDraft.trim() || noticeText;
            const pendingText = previous?.notice?.status === "pending" ? previous.notice.text + "\n" : "";
            hires[hire.id] = { siteId: "", status: "scheduled", documentDue: "", scheduleAnchor: hire.startDate, ...previous,
              scheduleDates: { ...previous?.scheduleDates, [activity.id]: date },
              sessionOverrides: { ...previous?.sessionOverrides, [activity.id]: { owner, location, time } },
              notice: { text: pendingText + changeText, status: "pending", recordedAt: new Date().toISOString() } };
          }
          return updateAdminOperations(state, { hires }, "교육 일정 변경",
            item.activity.title + " · " + item.dateIso + " → " + date + " · " + owner + " · " + location + " · " + targets.length + "명",
            { before: latest.dateIso + " " + latest.meta.startTime + " · " + latest.meta.ownerName + " · " + latest.meta.locationLabel,
              after: date + " " + time + " · " + owner + " · " + location, href: "/admin/schedule" });
        });
        setMessage(result.message);
        if (result.ok) { setEditing(false); onSaved(); }
      } finally { setSaving(false); }
    }}>
      <h3>미확인 참석자의 일정 변경</h3>
      <p>출석을 기록한 사람의 일정과 이수 기록은 유지돼요. 변경 내용은 입사자 안내 대기에 들어가요.</p>
      <div className="admin-form-grid">
        <label className="field">교육 날짜<input name="date" type="date" required value={proposal.date} onChange={(event) => setProposal({ ...proposal, date: event.target.value })} /></label>
        <label className="field">교육 시각<input name="time" type="time" required value={proposal.time} onChange={(event) => setProposal({ ...proposal, time: event.target.value })} /></label>
        <label className="field">교육 담당자<input name="owner" required value={proposal.owner} onChange={(event) => setProposal({ ...proposal, owner: event.target.value })} /></label>
        <label className="field">교육 장소<input name="location" required value={proposal.location} onChange={(event) => setProposal({ ...proposal, location: event.target.value })} /></label>
      </div>
      <div className="admin-impact-lines">
        <p><strong>변경 전후</strong> · {item.dateIso} {item.meta.startTime} · {item.meta.locationLabel} · {item.meta.ownerName}
          {" → "}{proposal.date} {proposal.time} · {proposal.location} · {proposal.owner}</p>
        <p><strong>안내 대상 {targets.length}명</strong> · {targets.map(({ hire }) => hire.name).join(", ") || "없음"} · 저장 후 변경 안내 대기</p>
        <p>기존 일정 유지 {item.attendees.length - targets.length}명</p>
        <label className="field">입사자 안내 문구<textarea value={noticeDraft || noticeText} maxLength={600}
          onChange={(event) => setNoticeDraft(event.target.value)} /></label>
        {conflicts.length > 0 && <ul>{conflicts.map(({ item: clash, reasons }) => <li key={clash.id}>
          {clash.activity.title} · {reasons.join("·")} 중복 <Link to={"/admin/schedule?" + new URLSearchParams({ item: clash.id })}>겹치는 일정 ›</Link>
        </li>)}</ul>}
      </div>
      <div className="admin-form-footer"><button type="button" className="btn btn-secondary" disabled={saving} onClick={() => setEditing(false)}>취소</button>
        <button className="btn btn-primary" disabled={saving}>일정 변경 저장</button></div>
    </form>}
    {message && <p role="status">{message}</p>}
  </div>;
}
