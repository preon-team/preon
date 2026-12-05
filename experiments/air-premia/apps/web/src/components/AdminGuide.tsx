import { useEffect, useId, useLayoutEffect, useRef, useState, type FormEvent, type KeyboardEvent, type PointerEvent } from "react";
import { Link, useLocation } from "react-router-dom";
import { contextTopic, guideTopics, matchGuide, type GuideId, type GuideTopic } from "./adminGuideTopics";
import { useDemo } from "../demo/store";
import { hireReadiness } from "../demo/adminReadiness";
import { adminToday } from "../demo/adminOperations";
import { buildOperationalScheduleItems, attendanceKey } from "../demo/helpers";
import "./AdminGuide.css";

function AirGuideRobot() {
  return <span className="admin-guide-robot" aria-hidden="true">
    <span className="admin-guide-robot-wings" />
    <span className="admin-guide-robot-body">
      <span className="admin-guide-robot-face" />
    </span>
  </span>;
}

type Exchange = {
  id: number;
  question: string;
  page: string;
  topic?: GuideId | undefined;
  troubleshooting?: boolean | undefined;
  answer?: string | undefined;
  observedState?: string | undefined;
  pending?: boolean | undefined;
  fallback?: boolean | undefined;
  readiness?: { label: string; url: string; rows: { name: string; status: string; href: string }[] } | undefined;
  fact?: { message: string; source: string; href: string; action: string };
};

const starterTopics: GuideId[] = ["home", "documents", "assignment", "attendance"];
const walkthroughTopics: GuideId[] = [...starterTopics, "journey", "report", "preboarding", "content", "ojt", "access", "service"];
type Position = { x: number; y: number };
type GuideDrag = { pointerId: number; start: Position; anchor: Position; moved: boolean };
const clamp = (value: number, low: number, high: number) => Math.max(low, Math.min(value, high));

export function AdminGuide({ pageLabel }: { pageLabel: string }) {
  const { state } = useDemo();
  const location = useLocation();
  const page = location.pathname + location.search;
  const context = contextTopic(location.pathname, location.search);
  const panelId = useId();
  const launcher = useRef<HTMLButtonElement>(null);
  const drag = useRef<GuideDrag | null>(null);
  const suppressLauncherClick = useRef(false);
  const field = useRef<HTMLInputElement>(null);
  const transcript = useRef<HTMLDivElement>(null);
  const marked = useRef<HTMLElement | null>(null);
  const nextId = useRef(0);
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<"chat" | "walkthrough">("chat");
  const [walkthrough, setWalkthrough] = useState<{ id: GuideId; step: number } | null>(null);
  const [walkMessage, setWalkMessage] = useState("");
  const [observedDocument, setObservedDocument] = useState<{ id: string; initialStatus: string } | null>(null);
  const [documentHint, setDocumentHint] = useState("");
  const [position, setPosition] = useState<Position | null>(null);
  const [panelBounds, setPanelBounds] = useState({ left: 12, top: 60, maxHeight: 540 });
  const [draft, setDraft] = useState("");
  const [exchanges, setExchanges] = useState<Exchange[]>([]);
  const [modelAvailable, setModelAvailable] = useState<boolean | null>(null);
  const answering = exchanges.some((exchange) => exchange.pending);
  const contextSuggestions = [...new Set([...(context ? [context] : []), ...starterTopics])].slice(0, 3);
  const walkingTopic: GuideTopic | undefined = walkthrough ? guideTopics[walkthrough.id] : undefined;
  const walkingIndex = walkthrough?.step ?? 0;
  const walkingStep = walkingTopic?.steps[walkingIndex];
  const walkingLocation = walkingTopic?.walkthrough?.[walkingIndex];
  const walkingTarget = walkingLocation?.target;
  const walkingPath = walkingLocation?.path ?? walkingTopic?.path;
  const [walkingPathname, walkingSearch] = walkingPath?.split("?") ?? [];
  const currentParams = new URLSearchParams(location.search);
  const contextualQuestion = location.pathname === "/admin" ? "오늘 어떤 업무부터 보면 돼요?"
    : location.pathname === "/admin/hires" && currentParams.has("hire") ? "이 입사자는 첫 출근 전에 뭐가 남았어요?"
    : location.pathname === "/admin/schedule" ? "이 일정을 바꾸면 누구에게 다시 알려야 해요?"
    : currentParams.get("tab") === "report" ? "이번 기수에서 가장 오래 기다린 단계가 어디예요?" : "";
  const onWalkingPage = location.pathname === walkingPathname &&
    [...new URLSearchParams(walkingSearch).entries()].every(([key, value]) => currentParams.get(key) === value);
  const watchingDocument = open && mode === "walkthrough" && walkthrough?.id === "documents" &&
    walkingIndex === 2 && location.pathname === "/admin/documents";

  useEffect(() => {
    if (!watchingDocument) return;
    const target = document.querySelector<HTMLElement>("[data-guide-document-id]");
    const id = target?.dataset.guideDocumentId;
    const current = state.documents.find((doc) => doc.id === id);
    if (!target || !id || !current) return;
    setObservedDocument({ id, initialStatus: current.reviewStatus });
    function readButtons() {
      const canReview = target?.dataset.guideReviewable === "true";
      const hasReason = target?.dataset.guideReason === "true";
      setDocumentHint(canReview && hasReason ? "보완 사유가 입력됐어요. 보완 요청 버튼을 확인해 주세요." :
        canReview ? "보완 요청을 보내려면 먼저 사유를 입력해 주세요." : "최신 제출본의 검수 가능 여부를 확인해 주세요.");
    }
    const observer = new MutationObserver(readButtons);
    observer.observe(target, { attributes: true, attributeFilter: ["data-guide-reason", "data-guide-reviewable"] });
    readButtons();
    return () => observer.disconnect();
  }, [watchingDocument]);

  useEffect(() => {
    if (!watchingDocument || !observedDocument || observedDocument.initialStatus !== "pending_review") return;
    const saved = state.documents.find((doc) => doc.id === observedDocument.id);
    if (saved?.reviewStatus !== "changes_requested" && saved?.reviewStatus !== "approved") return;
    setDocumentHint(saved.reviewStatus === "changes_requested"
      ? "보완 요청이 저장됐어요. 이 서류는 입사자 재제출 대기로 바뀌었어요."
      : "서류 승인 완료가 저장됐어요.");
    setWalkthrough({ id: "documents", step: 3 });
  }, [observedDocument, state.documents, watchingDocument]);

  useEffect(() => {
    if (open && mode === "chat") field.current?.focus({ preventScroll: true });
  }, [open, mode]);

  useEffect(() => {
    if (!open) return;
    const controller = new AbortController();
    fetch("/api/admin-guide/status", { signal: controller.signal })
      .then(async (response) => response.ok && (await response.json()).available === true)
      .then(setModelAvailable)
      .catch(() => { if (!controller.signal.aborted) setModelAvailable(false); });
    return () => controller.abort();
  }, [open]);

  function insideViewport(next: Position) {
    const size = launcher.current?.getBoundingClientRect();
    return {
      x: clamp(next.x, 8, window.innerWidth - (size?.width ?? 90) - 8),
      y: clamp(next.y, 8, window.innerHeight - (size?.height ?? 36) - 8),
    };
  }

  useLayoutEffect(() => {
    function placePanel() {
      const box = launcher.current?.getBoundingClientRect();
      if (!box) return;
      const width = Math.min(390, window.innerWidth - 24);
      const below = window.innerHeight - box.bottom - 22;
      const above = box.top - 22;
      const height = Math.max(160, Math.min(540, Math.max(below, above)));
      const top = below >= height ? box.bottom + 10 : Math.max(12, box.top - height - 10);
      setPanelBounds({ left: clamp(box.right - width, 12, window.innerWidth - width - 12), top, maxHeight: height });
    }
    function resize() {
      setPosition((previous) => previous && insideViewport(previous));
      placePanel();
    }
    if (open) placePanel();
    window.addEventListener("resize", resize);
    return () => window.removeEventListener("resize", resize);
  }, [open, position]);
  useEffect(() => {
    if (open && mode === "chat" && transcript.current) transcript.current.scrollTop = transcript.current.scrollHeight;
  }, [exchanges, open, mode]);

  useEffect(() => {
    return () => clearMark();
  }, [page, open, walkthrough]);

  function clearMark() {
    marked.current?.removeAttribute("data-guide-target");
    marked.current = null;
  }

  function switchMode(next: "chat" | "walkthrough") {
    clearMark();
    setWalkMessage("");
    setMode(next);
  }

  function close(restoreFocus = true) {
    clearMark();
    setOpen(false);
    if (restoreFocus) launcher.current?.focus({ preventScroll: true });
  }

  function updateAnswer(id: number, answer: Partial<Exchange>) {
    setExchanges((current) => current.map((exchange) => exchange.id === id
      ? { ...exchange, ...answer, pending: false } : exchange));
  }

  async function getModelAnswer(id: number, question: string, previous: GuideId | undefined) {
    const control = walkingTarget ? [...document.querySelectorAll<HTMLElement>(walkingTarget)]
      .find((item) => item.getClientRects().length > 0) : undefined;
    const doc = context === "documents" ? document.querySelector<HTMLElement>("[data-guide-document]") : null;
    const denied = context === "documents" && Boolean(document.querySelector(".admin-documents-flat > section[role='alert']"));
    const documentStatus = doc?.dataset;
    const body = {
      question,
      screen: context ?? null,
      previous: previous ?? null,
      step: walkthrough && walkingStep ? {
        topic: walkthrough.id,
        number: walkingIndex + 1,
        onExpectedPage: onWalkingPage,
        targetVisible: Boolean(control),
        targetDisabled: Boolean(control?.matches(":disabled, [aria-disabled='true']")),
      } : null,
      document: documentStatus || denied ? {
        access: !denied,
        hasSubmission: documentStatus?.guideSubmitted === "true",
        scanPassed: documentStatus?.guideScanPassed === "true",
        canReviewLatest: documentStatus?.guideReviewable === "true",
        latestApproved: documentStatus?.guideApproved === "true",
        reasonEntered: documentStatus?.guideReason === "true",
      } : null,
    };

    try {
      const response = await fetch("/api/admin-guide/answer", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(28_000),
      });
      if (!response.ok) {
        if (response.status === 503 || response.status === 404) setModelAvailable(false);
        updateAnswer(id, { fallback: true });
        return;
      }
      const data: { answer?: unknown; topic?: unknown; observedState?: unknown } = await response.json();
      if (typeof data.answer !== "string" || !data.answer.trim()) {
        updateAnswer(id, { fallback: true });
        return;
      }
      setModelAvailable(true);
      updateAnswer(id, {
        answer: data.answer,
        observedState: typeof data.observedState === "string" ? data.observedState : undefined,
        ...(typeof data.topic === "string" && Object.hasOwn(guideTopics, data.topic)
          ? { topic: data.topic as GuideId } : {}),
      });
    } catch {
      updateAnswer(id, { fallback: true });
    }
  }

  function ask(question: string, selected?: GuideId, troubleshooting = false) {
    const text = question.trim();
    if (!text || answering) return;
    const previous = exchanges.findLast((exchange) => exchange.page === page && exchange.topic)?.topic;
    const match = selected ? { topic: selected, troubleshooting } : matchGuide(text, context, previous ?? walkthrough?.id);
    const id = ++nextId.current;
    if (!selected && text === contextualQuestion) {
      const hire = state.hires.find((item) => item.id === currentParams.get("hire"));
      const selectedSchedule = document.querySelector<HTMLElement>("[data-guide-schedule]")?.dataset.guideSchedule;
      const schedule = selectedSchedule ? buildOperationalScheduleItems(state, null).find((item) => item.id === selectedSchedule) : undefined;
      let fact: Exchange["fact"];
      if (hire) {
        const blockers = hireReadiness(state, hire).filter((item) => !item.done);
        fact = { message: blockers.map((item) => item.status).join(" · ") || "첫 출근 전 준비를 마쳤어요.",
          source: hire.name + " 입사 준비 기록", href: blockers[0]?.href || "/admin/hires?" + new URLSearchParams({ hire: hire.id }), action: blockers[0] ? "남은 업무 열기" : "입사자 상세" };
      } else if (location.pathname === "/admin/schedule") {
        const targets = schedule?.attendees.filter(({ hire, activity }) => {
          const version = schedule.assignedJourneyVersion;
          const attendance = version === null ? undefined : state.attendanceRecords[attendanceKey(hire.id, version, activity.id)];
          return schedule.meta.completionPolicy === "admin_attendance" && !activity.ojtCode && !hire.completions[activity.id] &&
            (!attendance || attendance.status === "pending") && state.adminOperations?.hires?.[hire.id]?.status !== "cancelled";
        }) ?? [];
        fact = { message: schedule ? targets.length ? "변경 안내 대상 " + targets.length + "명 · " + targets.map(({ hire }) => hire.name).join(", ")
            : "이 일정에는 변경 안내를 보낼 미확인 참석자가 없어요." : "주간 캘린더에서 운영 일정을 선택해 주세요.",
          source: "운영 일정과 참석 기록", href: schedule ? "/admin/schedule?" + new URLSearchParams({ item: schedule.id }) : page, action: "일정과 대상 확인" };
      } else if (currentParams.get("tab") === "report") {
        const longest = [...document.querySelectorAll(".admin-report-delays li")].flatMap((row) => {
          const match = row.querySelector("span")?.textContent?.match(/([\d.,]+)분/);
          return match ? [{ minutes: Number(match[1]?.replaceAll(",", "")), label: row.querySelector("button")?.textContent?.trim() }] : [];
        }).sort((a, b) => b.minutes - a.minutes)[0];
        fact = { message: longest ? longest.label + " · 평균 " + longest.minutes + "분" : "시작과 완료 시각이 모두 기록된 단계가 아직 없어요.",
          source: "현재 필터의 단계별 소요시간", href: page + "#report-delay-heading", action: "기록 확인" };
      } else {
        const first = document.querySelector(".admin-today-brief li");
        fact = { message: first ? [...first.querySelectorAll("strong, small")].map((element) => element.textContent?.trim()).join(" · ")
            : "현재 보기에서 처리할 업무를 확인해 주세요.",
          source: "운영 홈의 오늘의 브리핑", href: "/admin#admin-work-heading", action: "업무 목록으로" };
      }
      setExchanges((current) => [...current, { id, question: text, page, fact }]);
      setDraft("");
      return;
    }
    if (!selected && /기수|첫\s*출근|입사\s*전/.test(text) && /준비|막힌|처리|미완료/.test(text)) {
      const cohort = state.cohorts.find((group) => group.id === currentParams.get("cohort"));
      const department = currentParams.get("department");
      const site = currentParams.get("site");
      const from = currentParams.get("from") ?? currentParams.get("start");
      const to = currentParams.get("to") ?? currentParams.get("start");
      const today = adminToday();
      const rows = state.hires.filter((hire) => hire.startDate >= today &&
        (state.adminOperations?.hires?.[hire.id]?.status ?? "scheduled") === "scheduled" &&
        (!cohort || cohort.hireIds.includes(hire.id)) && (!department || hire.department === department) &&
        (!site || state.adminOperations?.hires?.[hire.id]?.siteId === site) &&
        (!from || hire.startDate >= from) && (!to || hire.startDate <= to))
        .flatMap((hire) => {
          const blocked = hireReadiness(state, hire).filter((item) => !item.done);
          return blocked.length ? [{
            name: hire.name,
            status: blocked.map((item) => item.label + " · " + item.status).join(" / "),
            href: "/admin/hires?" + new URLSearchParams({ hire: hire.id }),
          }] : [];
        });
      const filters = new URLSearchParams();
      for (const key of ["cohort", "department", "site", "from", "to", "start"]) {
        const value = currentParams.get(key);
        if (value) filters.set(key, value);
      }
      setExchanges((current) => [...current, { id, question: text, page,
        readiness: { label: cohort ? cohort.name + " · 입사 예정자" : "현재 필터의 입사 예정자", url: "/admin" + (filters.size ? "?" + filters : ""), rows } }]);
      setDraft("");
      return;
    }
    setExchanges((current) => [...current, { id, question: text, page, ...match, pending: Boolean(match) }]);
    setDraft("");
    field.current?.focus({ preventScroll: true });
    if (match) void getModelAnswer(id, text, selected ?? previous ?? walkthrough?.id);
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    ask(draft);
  }

  function startWalkthrough(id: GuideId) {
    switchMode("walkthrough");
    setObservedDocument(null);
    setDocumentHint("");
    setWalkthrough({ id, step: 0 });
  }

  function markControl(selector: string) {
    clearMark();
    const target = [...document.querySelectorAll<HTMLElement>(selector)]
      .find((element) => element.getClientRects().length > 0);
    if (!target) {
      setWalkMessage("이 화면에서는 표시할 항목이 아직 안 보여요. 위 순서에 나온 메뉴나 대상을 먼저 열어 주세요.");
      return;
    }
    target.setAttribute("data-guide-target", "");
    marked.current = target;
    target.scrollIntoView({ block: "nearest" });
    setWalkMessage("페이지에서 해당 위치를 주황색 테두리로 표시했어요.");
  }

  function beginDrag(event: PointerEvent<HTMLElement>) {
    if (!event.isPrimary || event.button !== 0) return;
    const bounds = launcher.current?.getBoundingClientRect();
    if (!bounds) return;
    suppressLauncherClick.current = false;
    drag.current = { pointerId: event.pointerId, start: { x: event.clientX, y: event.clientY }, anchor: { x: bounds.left, y: bounds.top }, moved: false };
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function moveDrag(event: PointerEvent<HTMLElement>) {
    const gesture = drag.current;
    if (!gesture || gesture.pointerId !== event.pointerId) return;
    const x = event.clientX - gesture.start.x;
    const y = event.clientY - gesture.start.y;
    if (!gesture.moved && Math.hypot(x, y) < 5) return;
    gesture.moved = true;
    setPosition(insideViewport({ x: gesture.anchor.x + x, y: gesture.anchor.y + y }));
  }

  function endDrag(event: PointerEvent<HTMLElement>) {
    if (drag.current?.pointerId !== event.pointerId) return;
    suppressLauncherClick.current = drag.current.moved;
    drag.current = null;
  }

  function moveWithKeys(event: KeyboardEvent<HTMLButtonElement>) {
    const moves = { ArrowLeft: [-24, 0], ArrowRight: [24, 0], ArrowUp: [0, -24], ArrowDown: [0, 24] };
    if (!Object.hasOwn(moves, event.key)) return;
    const bounds = launcher.current?.getBoundingClientRect();
    if (!bounds) return;
    const [x = 0, y = 0] = moves[event.key as keyof typeof moves];
    event.preventDefault();
    setPosition(insideViewport({ x: bounds.left + x, y: bounds.top + y }));
  }

  const dragHandlers = { onPointerDown: beginDrag, onPointerMove: moveDrag, onPointerUp: endDrag, onPointerCancel: endDrag };

  return (
    <div className="admin-guide">
      <button ref={launcher} type="button" className="admin-guide-launcher"
        data-positioned={position ? "true" : undefined}
        style={position ? { left: position.x, top: position.y } : undefined}
        aria-label="에어 챗봇" aria-expanded={open} aria-controls={open ? panelId : undefined}
        title="에어 챗봇 · 끌어서 이동"
        {...dragHandlers}
        onClick={(event) => {
          if (event.detail && suppressLauncherClick.current) {
            suppressLauncherClick.current = false;
            return;
          }
          if (open) close();
          else setOpen(true);
        }}>
        <AirGuideRobot />
      </button>
      {open && (
        <section className="admin-guide-panel" id={panelId} aria-label="에어 챗봇 대화"
          style={panelBounds}
          onKeyDown={(event) => {
            if (event.key === "Escape" && !event.nativeEvent.isComposing) {
              event.preventDefault();
              close();
            }
          }}>
          <header className="admin-guide-head">
            <div className="admin-guide-grip" {...dragHandlers}>
              <AirGuideRobot />
              <div>
                <h2>에어 챗봇</h2>
                <p>현재 화면 · {pageLabel}</p>
              </div>
            </div>
            <div className="admin-guide-controls">
              {position && <button type="button" onClick={() => setPosition(null)}>위치 초기화</button>}
              <button type="button" className="admin-guide-move" aria-label="가이드 위치 이동, 방향키 사용"
                title="끌거나 방향키로 이동" {...dragHandlers} onKeyDown={moveWithKeys}>⠿</button>
              <button type="button" className="admin-guide-close" aria-label="에어 챗봇 닫기" onClick={() => close()}>×</button>
            </div>
          </header>
          <nav className="admin-guide-modes" aria-label="에어 챗봇 모드">
            <button type="button" aria-pressed={mode === "chat"} onClick={() => switchMode("chat")}>질문하기</button>
            <button type="button" aria-pressed={mode === "walkthrough"} onClick={() => switchMode("walkthrough")}>사용 가이드</button>
          </nav>
          {mode === "walkthrough" ? <div className="admin-guide-log admin-guide-walkthrough" aria-label="단계별 사용 가이드">
            {walkthrough && walkingTopic ? <>
              <button type="button" className="admin-guide-text-button" onClick={() => {
                clearMark();
                setWalkMessage("");
                setWalkthrough(null);
              }}>‹ 업무 목록</button>
              <h3>{walkingTopic.label}</h3>
              {walkingStep ? <>
                <p className="admin-guide-step-count">단계 {walkingIndex + 1} / {walkingTopic.steps.length}</p>
                <p>{walkingStep}</p>
                <div className="admin-guide-step-actions">
                  {!onWalkingPage && walkingPath && <Link className="admin-guide-step-link" to={walkingPath}>해당 화면 열기 ›</Link>}
                  {onWalkingPage && walkingTarget && <button type="button" className="admin-guide-text-button"
                    onClick={() => markControl(walkingTarget)}>화면에서 위치 찾기</button>}
                </div>
                {walkMessage && <p className="admin-guide-step-status" role="status">{walkMessage}</p>}
                {watchingDocument && documentHint && <p className="admin-guide-step-status" role="status">{documentHint}</p>}
                <div className="admin-guide-step-actions admin-guide-step-footer">
                  <button type="button" className="admin-guide-text-button" onClick={() => {
                    switchMode("chat");
                    ask("이 단계에서 막혔어요. 무엇을 확인하면 되나요?", walkthrough.id, true);
                  }}>이 단계 질문하기</button>
                  <button type="button" className="admin-guide-step-next"
                    onClick={() => {
                      clearMark();
                      setWalkMessage("");
                      setWalkthrough({ ...walkthrough, step: walkingIndex + 1 });
                    }}>{walkingIndex + 1 === walkingTopic.steps.length ? "가이드 마치기" : "다음 단계"}</button>
                </div>
              </> : <p role="status">{walkthrough.id === "documents" && documentHint
                ? documentHint + " 목록에 다른 검수 건이 있으면 해당 항목을 확인해 주세요."
                : "안내를 마쳤어요. 업무가 저장됐는지는 해당 화면에서 확인할 수 있어요."}</p>}
            </> : <>
              <h3>함께 할 일을 골라주세요</h3>
              <ul className="admin-guide-walk-list">{walkthroughTopics.map((id) => <li key={id}>
                <button type="button" onClick={() => startWalkthrough(id)}>{guideTopics[id].label}<span aria-hidden="true">›</span></button>
              </li>)}</ul>
            </>}
          </div> : <>
          <div ref={transcript} className="admin-guide-log" role="log" aria-label="안내 대화" tabIndex={0}>
            {!exchanges.length && <div className="admin-guide-welcome">
              <p>어떤 일을 하려는지 물어보세요. 순서와 눌러야 할 메뉴를 안내해 드릴게요.</p>
              <div className="admin-guide-prompts">
                {contextualQuestion && <button type="button" onClick={() => ask(contextualQuestion)}>{contextualQuestion}<span aria-hidden="true">↗</span></button>}
                {contextSuggestions.slice(0, contextualQuestion ? 2 : 3).map((id) => <button key={id} type="button"
                  onClick={() => ask(guideTopics[id].question, id)}>{guideTopics[id].question}<span aria-hidden="true">↗</span></button>)}
              </div>
            </div>}
            {exchanges.map((exchange) => {
              const topic: GuideTopic | undefined = exchange.topic ? guideTopics[exchange.topic] : undefined;
              return <div className="admin-guide-exchange" key={exchange.id}>
                <p className="admin-guide-question">{exchange.question}</p>
                <div className="admin-guide-answer">
                  {exchange.fact ? <>
                    <p><strong>{exchange.fact.message}</strong></p>
                    <p>근거 · {exchange.fact.source}</p>
                    <Link to={exchange.fact.href} onClick={() => close(false)}>{exchange.fact.action} ›</Link>
                  </> : exchange.readiness ? <>
                    <h3>첫 출근 전 준비 상태</h3>
                    <p>{exchange.readiness.label} · 확인 필요 {exchange.readiness.rows.length}명</p>
                    <ul>{exchange.readiness.rows.slice(0, 4).map((row) => <li key={row.href}>
                      <Link to={row.href} onClick={() => close(false)}>{row.name}</Link> · {row.status}
                    </li>)}</ul>
                    <Link to={exchange.readiness.url} onClick={() => close(false)}>운영 홈에서 확인 ›</Link>
                  </> : topic ? <>
                    <h3>{topic.label}</h3>
                    {exchange.pending ? <p role="status">현재 화면과 가이드 단계를 확인 중이에요.</p>
                      : exchange.answer ? <>
                        <p className="admin-guide-observation">AI 답변</p>
                        {exchange.observedState && <p><strong>화면에서 확인한 상태</strong><br />{exchange.observedState}</p>}
                        <p className="admin-guide-model-answer">{exchange.answer}</p>
                      </> : <>
                        {exchange.fallback && <p className="admin-guide-observation">AI 응답을 받지 못해 등록된 사용법을 보여드려요.</p>}
                        {exchange.troubleshooting && topic.troubleshooting && <p>{topic.troubleshooting}</p>}
                        {(!exchange.troubleshooting || !topic.troubleshooting) && <ol>{topic.steps.map((step) => <li key={step}>{step}</li>)}</ol>}
                      </>}
                    {topic.path !== page && <Link to={topic.path} onClick={() => close(false)}>{topic.label} 열기 <span aria-hidden="true">›</span></Link>}
                    {exchange.topic && <button type="button" className="admin-guide-text-button admin-guide-walk-link"
                      onClick={() => {
                        const id = exchange.topic;
                        if (!id) return;
                        if (walkthrough?.id === id) switchMode("walkthrough");
                        else startWalkthrough(id);
                      }}>{walkthrough?.id === exchange.topic ? "진행하던 단계로 돌아가기" : "함께 따라하기"}</button>}
                  </> : <>
                    <p>어느 업무에 관한 질문인지 확인하기 어려워요. 하려는 일이나 막힌 버튼 이름을 알려주세요.</p>
                    <Link to="/admin/settings?tab=workflow&view=inquiries" state={{ question: exchange.question }} onClick={() => close(false)}>교육 개선 문의로 옮기기 ›</Link>
                    <div className="admin-guide-prompts">
                      {contextSuggestions.map((id) => <button key={id} type="button"
                        onClick={() => ask(guideTopics[id].question, id)}>{guideTopics[id].question}</button>)}
                    </div>
                  </>}
                </div>
              </div>;
            })}
          </div>
          <form className="admin-guide-form" onSubmit={submit}>
            <label className="admin-guide-input">
              <span className="admin-guide-visually-hidden">질문 입력</span>
              <input ref={field} type="text" maxLength={240} value={draft}
                placeholder="예: 서류에 보완 요청하려면?"
                onChange={(event) => setDraft(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" && event.nativeEvent.isComposing) event.preventDefault();
                }} />
            </label>
            <button type="submit" disabled={!draft.trim() || answering}>질문하기</button>
          </form>
          </>}
          <p className="admin-guide-scope">{modelAvailable === true ? "로컬 AI 연결됨" :
            modelAvailable === false ? "AI 연결 대기 · 기본 사용 가이드 이용 가능" : "현재 화면과 사용 가이드를 바탕으로 안내해요."}</p>
        </section>
      )}
    </div>
  );
}
