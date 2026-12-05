import { useState } from "react";
import { updateAdminOperations } from "../demo/adminOperations";
import { useDemo } from "../demo/store";

type MakeupRecord = { date: string; owner: string; completed: boolean };

function readRecord(key: string): MakeupRecord | null {
  try {
    const record = JSON.parse(localStorage.getItem(key) ?? "null");
    return record && typeof record.date === "string" && typeof record.owner === "string" &&
      typeof record.completed === "boolean" ? record : null;
  } catch {
    return null;
  }
}

export function AdminMakeupAttendance({ recordKey, confirmedAt, earliestDate, defaultOwner }: {
  recordKey: string;
  confirmedAt: string;
  earliestDate: string;
  defaultOwner: string;
}) {
  const { state, commitAdminOperations } = useDemo();
  const [legacyRecord] = useState(() => readRecord("air-premia-admin-makeup:" + state.resetEpoch + ":" + recordKey));
  const record = state.adminOperations?.makeup?.[recordKey] ?? legacyRecord;
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const status = record?.completed ? "이수 완료" : record ? "일정 확정" : "보충교육 미정";

  async function save(next: MakeupRecord) {
    if (busy) return;
    setBusy(true);
    try {
      const result = await commitAdminOperations((current) => {
        const key = recordKey.slice(0, recordKey.lastIndexOf(":" + confirmedAt));
        const attendance = current.attendanceRecords[key];
        if (attendance?.status !== "absent" || attendance.confirmedAt !== confirmedAt) {
          return { ok: false, message: "출석 기록이 바뀌었어요. 현재 상태를 확인해 주세요." };
        }
        if (current.adminOperations?.makeup?.[recordKey] !== undefined &&
          JSON.stringify(current.adminOperations.makeup[recordKey]) !== JSON.stringify(record)) {
          return { ok: false, message: "보충교육이 다른 창에서 변경됐어요." };
        }
        return updateAdminOperations(current, { makeup: { ...current.adminOperations?.makeup, [recordKey]: next } },
          next.completed ? "보충교육 이수" : "보충교육 일정", next.date + " · " + next.owner);
      });
      setMessage(result.message);
    } finally { setBusy(false); }
  }

  return <div className="admin-makeup">
    <strong>결석 후속 관리</strong> <span className="v4-badge">{status}</span>
    {record?.completed ? <p>보충교육 {record.date} · 담당 {record.owner}</p> :
      <form className="admin-scope" onSubmit={(event) => {
        event.preventDefault();
        const fields = new FormData(event.currentTarget);
        const date = String(fields.get("date") ?? "");
        const owner = String(fields.get("owner") ?? "").trim();
        if (!date || date < earliestDate || !owner.trim()) {
          setMessage("기존 교육일과 같거나 이후인 날짜와 담당자를 입력해 주세요.");
          return;
        }
        const submitter = (event.nativeEvent as SubmitEvent).submitter;
        const completed = submitter instanceof HTMLButtonElement && submitter.value === "complete";
        if (completed && (!record || record.date !== date || record.owner !== owner)) {
          setMessage("변경한 일정을 먼저 저장해 주세요.");
          return;
        }
        void save({ date, owner, completed });
      }}>
        <label>보충교육 날짜<input name="date" type="date" min={earliestDate} required defaultValue={record?.date ?? ""} /></label>
        <label>보충교육 담당자<input name="owner" required defaultValue={record?.owner ?? defaultOwner} /></label>
        <button type="submit" className="v4-btn v4-btn-compact" disabled={busy}>{record ? "일정 변경 저장" : "일정 확정"}</button>
        {record && <button type="submit" value="complete" className="v4-btn v4-btn-compact" disabled={busy}>이수 완료 기록</button>}
      </form>}
    {message && <p role="status">{message}</p>}
  </div>;
}
