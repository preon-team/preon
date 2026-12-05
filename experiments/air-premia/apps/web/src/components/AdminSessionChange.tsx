import { useState } from "react";
import { updateAdminOperations } from "../demo/adminOperations";
import { attendanceKey, buildOperationalScheduleItems, type OperationalScheduleItem } from "../demo/helpers";
import { useDemo } from "../demo/store";

export function AdminSessionChange({ item, onSaved }: { item: OperationalScheduleItem; onSaved: () => void }) {
  const { commitAdminOperations } = useDemo();
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  return <div className="admin-readable-form">
    {!editing && <div><button type="button" className="btn btn-secondary" onClick={() => setEditing(true)}>일정·담당자 변경</button></div>}
    {editing && <form className="admin-review-panel admin-readable-form" onSubmit={async (event) => {
      event.preventDefault();
      if (saving) return;
      const data = new FormData(event.currentTarget);
      const date = String(data.get("date") ?? "");
      const owner = String(data.get("owner") ?? "").trim();
      const location = String(data.get("location") ?? "").trim();
      if (!date || !owner || !location) { setMessage("날짜, 담당자, 장소를 모두 입력해 주세요."); return; }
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
            const changeText = activity.title + " 교육 일정이 변경됐어요. " + item.dateIso + " → " + date + " " +
              item.meta.startTime + " · " + location + " · 담당 " + owner;
            const pendingText = previous?.notice?.status === "pending" ? previous.notice.text + "\n" : "";
            hires[hire.id] = { siteId: "", status: "scheduled", documentDue: "", scheduleAnchor: hire.startDate, ...previous,
              scheduleDates: { ...previous?.scheduleDates, [activity.id]: date },
              sessionOverrides: { ...previous?.sessionOverrides, [activity.id]: { owner, location } },
              notice: { text: pendingText + changeText, status: "pending", recordedAt: new Date().toISOString() } };
          }
          return updateAdminOperations(state, { hires }, "교육 일정 변경",
            item.activity.title + " · " + item.dateIso + " → " + date + " · " + owner + " · " + location + " · " + targets.length + "명");
        });
        setMessage(result.message);
        if (result.ok) { setEditing(false); onSaved(); }
      } finally { setSaving(false); }
    }}>
      <h3>미확인 참석자의 일정 변경</h3>
      <p>출석을 기록한 사람의 일정과 이수 기록은 유지돼요. 변경 내용은 입사자 안내 대기에 들어가요.</p>
      <div className="admin-form-grid">
        <label className="field">교육 날짜<input name="date" type="date" required defaultValue={item.dateIso} /></label>
        <label className="field">교육 담당자<input name="owner" required defaultValue={item.meta.ownerName} /></label>
        <label className="field">교육 장소<input name="location" required defaultValue={item.meta.locationLabel} /></label>
      </div>
      <div className="admin-form-footer"><button type="button" className="btn btn-secondary" disabled={saving} onClick={() => setEditing(false)}>취소</button>
        <button className="btn btn-primary" disabled={saving}>일정 변경 저장</button></div>
    </form>}
    {message && <p role="status">{message}</p>}
  </div>;
}
