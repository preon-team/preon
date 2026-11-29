import { Route, Routes } from "react-router-dom";
import { HealthResponseSchema } from "@preon/shared";

const bootstrapContractSample = HealthResponseSchema.parse({
  status: "ok",
  service: "preon-api",
  env: "local",
  timestamp: "2026-11-29T00:00:00.000Z",
});

function BootstrapShell() {
  return (
    <main className="preon-shell">
      <p className="preon-badge">W0 1단계 · 로컬 워크스페이스 부트스트랩</p>
      <h1>PreOn Core</h1>
      <p className="preon-lead">
        React 19 · Vite 8 · Router · TanStack Query · <code>@preon/shared</code>{" "}
        계약 패키지 초기화가 완료되었습니다.
      </p>
      <dl className="preon-meta">
        <div>
          <dt>공유 계약 검증</dt>
          <dd>
            {bootstrapContractSample.service} ({bootstrapContractSample.status})
          </dd>
        </div>
        <div>
          <dt>데이터 경계</dt>
          <dd>로컬 · CI 합성 데이터 전용 (실기업 데이터·외부 연동 비활성)</dd>
        </div>
      </dl>
    </main>
  );
}

export function App() {
  return (
    <Routes>
      <Route path="*" element={<BootstrapShell />} />
    </Routes>
  );
}
