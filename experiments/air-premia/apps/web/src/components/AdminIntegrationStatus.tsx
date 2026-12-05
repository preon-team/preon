import { useEffect, useState } from "react";
import { AdminSettingHead, AdminSettingLine } from "./AdminSettingColumns";

const providers = ["Google Drive", "Google Docs", "Google Sheets", "Gmail", "Google Calendar", "Slack", "Notion", "Jira Service Management"];

export function AdminIntegrationStatus() {
  const [request, setRequest] = useState(0);
  const [checking, setChecking] = useState(true);
  const [ai, setAi] = useState<{ available: boolean; at: string } | null>(null);
  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/admin-guide/status", { signal: controller.signal, cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) throw new Error("status");
        const status = await response.json();
        if (!controller.signal.aborted) setAi({ available: status.available === true, at: new Date().toLocaleString("ko-KR", { timeZone: "Asia/Seoul" }) });
      }).catch(() => { if (!controller.signal.aborted) setAi(null); })
      .finally(() => { if (!controller.signal.aborted) setChecking(false); });
    return () => controller.abort();
  }, [request]);
  return <section className="admin-flow-section">
    <header className="admin-flow-heading"><h2>연동 상태</h2></header>
    <div className="admin-setting-matrix">
      <AdminSettingHead labels={["항목", "현재 상태", "확인"]} />
      <AdminSettingLine label="에어 챗봇 모델" value={<><span role="status">{checking ? "확인 중" : ai?.available ? "응답 가능" : "상태 확인 필요"}</span>
        {ai?.at && <small>{ai.at}</small>}</>} action={<button type="button" className="admin-text-action" disabled={checking} onClick={() => {
          setChecking(true); setRequest(request + 1);
        }}>다시 확인</button>} />
      {providers.map((name) => <AdminSettingLine key={name} label={name} value="관리자 화면에서 미검증" />)}
    </div>
  </section>;
}
