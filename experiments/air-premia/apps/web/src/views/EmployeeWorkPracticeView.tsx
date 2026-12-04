import { useEffect, useRef, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";

const systems = {
  sap: { title: "SAP ERP 실습", modes: ["purchase", "expense"] },
  ehr: { title: "e-HR 실습", modes: ["attendance", "leave", "certificate"] },
  groupware: { title: "그룹웨어 실습", modes: ["notices", "draft", "returned"] },
} satisfies Record<string, { title: string; modes: string[] }>;

const moduleUrl = "/ojt-runtime/assets/preon-embed.js";

export function EmployeeWorkPracticeView() {
  const { system } = useParams();
  const [params] = useSearchParams();
  const host = useRef<HTMLDivElement>(null);
  const [error, setError] = useState(false);
  const id = system && Object.hasOwn(systems, system) ? system as keyof typeof systems : null;
  const requestedMode = params.get("mode");
  const mode = id && requestedMode && systems[id].modes.includes(requestedMode) ? requestedMode : undefined;

  useEffect(() => {
    const element = host.current;
    if (!id || !element) return;
    const controller = new AbortController();
    let dispose: (() => void) | undefined;
    void import(/* @vite-ignore */ moduleUrl)
      .then(({ mountPreonSimulation }) => mountPreonSimulation(element, { id, mode, signal: controller.signal }))
      .then((unmount: () => void) => {
        if (controller.signal.aborted) unmount();
        else dispose = unmount;
      })
      .catch(() => { if (!controller.signal.aborted) setError(true); });
    return () => { controller.abort(); dispose?.(); };
  }, [id, mode]);

  return (
    <section className="air-ojt-page">
      <h1>{id ? systems[id].title : "교육용 실습"}</h1>
      {id && <p>교육 화면에서 신청이나 결재를 연습하고, 결과를 과제 작업본과 Slack 스레드에 남기세요.</p>}
      {(!id || error) && <p role="alert">실습을 불러올 수 없어요. 과제 카드에서 링크를 다시 열어 주세요.</p>}
      <div ref={host} />
      <Link to="/employee/journey">온보딩 여정 보기</Link>
    </section>
  );
}
