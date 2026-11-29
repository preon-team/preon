import { useEffect, useMemo, useRef, useState } from "react";
import type { FirstDayEvent, PreboardingConfig } from "../demo/contracts";
import { preboardingConfigFingerprint } from "../demo/engine";
import { useDemo } from "../demo/store";

export function AdminPreboardingView() {
  const { state, updatePreboardingConfig } = useDemo();
  const cfg = state.preboardingConfig;

  const [welcomeHeadline, setWelcomeHeadline] = useState(cfg.welcomeHeadline);
  const [welcomeSubcopy, setWelcomeSubcopy] = useState(cfg.welcomeSubcopy);
  const [firstDayTime, setFirstDayTime] = useState(cfg.firstDayTime);
  const [firstDayLocation, setFirstDayLocation] = useState(
    cfg.firstDayLocation,
  );
  const [firstDayPrepItems, setFirstDayPrepItems] = useState(
    cfg.firstDayPrepItems,
  );
  const [welcomeKitEnabled, setWelcomeKitEnabled] = useState(
    cfg.welcomeKitEnabled,
  );
  const [welcomeKitTitle, setWelcomeKitTitle] = useState(cfg.welcomeKitTitle);
  const [welcomeKitDescription, setWelcomeKitDescription] = useState(
    cfg.welcomeKitDescription,
  );
  const [schedule, setSchedule] = useState<FirstDayEvent[]>(
    cfg.firstDaySchedule,
  );

  // Track the exact config snapshot this form was hydrated from (DEMO72-V3-04)
  const [loadedConfig, setLoadedConfig] = useState<PreboardingConfig>(cfg);
  const loadedFingerprintRef = useRef<string>(
    preboardingConfigFingerprint(cfg),
  );
  const [hasExternalConflict, setHasExternalConflict] = useState(false);

  // New schedule item inputs
  const [newTime, setNewTime] = useState("15:30");
  const [newTitle, setNewTitle] = useState("");
  const [newPlace, setNewPlace] = useState("2층 소속팀 업무 공간");
  const [newPerson, setNewPerson] = useState("윤하늘 · 버디");

  const isDirty = useMemo(() => {
    return (
      welcomeHeadline !== loadedConfig.welcomeHeadline ||
      welcomeSubcopy !== loadedConfig.welcomeSubcopy ||
      firstDayTime !== loadedConfig.firstDayTime ||
      firstDayLocation !== loadedConfig.firstDayLocation ||
      firstDayPrepItems !== loadedConfig.firstDayPrepItems ||
      welcomeKitEnabled !== loadedConfig.welcomeKitEnabled ||
      welcomeKitTitle !== loadedConfig.welcomeKitTitle ||
      welcomeKitDescription !== loadedConfig.welcomeKitDescription ||
      JSON.stringify(schedule) !== JSON.stringify(loadedConfig.firstDaySchedule)
    );
  }, [
    welcomeHeadline,
    welcomeSubcopy,
    firstDayTime,
    firstDayLocation,
    firstDayPrepItems,
    welcomeKitEnabled,
    welcomeKitTitle,
    welcomeKitDescription,
    schedule,
    loadedConfig,
  ]);

  const isDirtyRef = useRef(isDirty);
  isDirtyRef.current = isDirty;

  function hydrateFromConfig(nextCfg: PreboardingConfig) {
    setWelcomeHeadline(nextCfg.welcomeHeadline);
    setWelcomeSubcopy(nextCfg.welcomeSubcopy);
    setFirstDayTime(nextCfg.firstDayTime);
    setFirstDayLocation(nextCfg.firstDayLocation);
    setFirstDayPrepItems(nextCfg.firstDayPrepItems);
    setWelcomeKitEnabled(nextCfg.welcomeKitEnabled);
    setWelcomeKitTitle(nextCfg.welcomeKitTitle);
    setWelcomeKitDescription(nextCfg.welcomeKitDescription);
    setSchedule(nextCfg.firstDaySchedule);
    setLoadedConfig(nextCfg);
    loadedFingerprintRef.current = preboardingConfigFingerprint(nextCfg);
    setHasExternalConflict(false);
  }

  // DEMO72-V3-04: Only react when preboardingConfig content genuinely changes.
  // Unrelated Employee tab actions (steps/docs/learning) keep the same config fingerprint
  // and NEVER reset an unsaved admin form.
  const incomingFingerprint = useMemo(
    () => preboardingConfigFingerprint(cfg),
    [cfg],
  );

  useEffect(() => {
    if (incomingFingerprint === loadedFingerprintRef.current) {
      return;
    }
    if (!isDirtyRef.current) {
      hydrateFromConfig(cfg);
    } else {
      setHasExternalConflict(true);
    }
  }, [incomingFingerprint, cfg]);

  async function handleSaveAll(forceOverwrite = false) {
    const patch: Partial<PreboardingConfig> = {
      welcomeHeadline,
      welcomeSubcopy,
      firstDayTime,
      firstDayLocation,
      firstDayPrepItems,
      welcomeKitEnabled,
      welcomeKitTitle,
      welcomeKitDescription,
      firstDaySchedule: schedule,
    };
    const res = await updatePreboardingConfig(patch, {
      expectedFingerprint: loadedFingerprintRef.current,
      forceOverwrite,
    });
    if (res.ok) {
      const merged: PreboardingConfig = {
        ...cfg,
        ...patch,
        welcomeHeadline: welcomeHeadline.trim(),
        welcomeSubcopy: welcomeSubcopy.trim(),
        firstDayLocation: firstDayLocation.trim(),
        firstDayTime: firstDayTime.trim(),
      };
      setLoadedConfig(merged);
      loadedFingerprintRef.current = preboardingConfigFingerprint(merged);
      setHasExternalConflict(false);
    } else if (res.kind === "conflict" || res.message.includes("설정 충돌")) {
      setHasExternalConflict(true);
    }
  }

  function handleAddSchedule() {
    if (!newTitle.trim() || !newTime.trim()) return;
    const added: FirstDayEvent = {
      id: `evt-${Date.now().toString(36)}`,
      time: newTime.trim(),
      title: newTitle.trim(),
      place: newPlace.trim() || firstDayLocation,
      personName: newPerson.trim() || "정민호 · 인사 담당자",
      tasks: ["담당자와 함께 해당 세션 안내를 진행합니다."],
    };
    const nextSchedule = [...schedule, added].sort((a, b) =>
      a.time.localeCompare(b.time),
    );
    setSchedule(nextSchedule);
    setNewTitle("");
  }

  function handleRemoveSchedule(id: string) {
    if (schedule.length <= 1) return;
    setSchedule((prev) => prev.filter((item) => item.id !== id));
  }

  const acceptedCount = state.hires.filter((h) => h.offerAccepted).length;
  const finishedCount = state.hires.filter((h) => h.preboardingFinished).length;

  return (
    <div className="biz-stack">
      <div className="biz-page-head">
        <div>
          <h1>프리보딩 안내 설정</h1>
          <p className="muted">
            입사 예정자에게 노출되는 환영 문구, 첫 출근 장소·시간·일정, 환영
            선물 설정을 관리합니다. 저장 시 입사자 서비스(
            <code>/employee</code>)에 즉시 반영됩니다.
          </p>
        </div>
        <div className="hero-actions">
          {isDirty && <span className="pill pill-warn">미저장 편집 중</span>}
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => void handleSaveAll(false)}
          >
            변경 사항 저장 및 반영
          </button>
        </div>
      </div>

      {hasExternalConflict && (
        <div className="toast-banner alert-warn" role="alert">
          <span>
            다른 관리자 탭에서 프리보딩 설정이 먼저 저장되었습니다. 작성 중인
            편집 내용은 보호되고 있습니다. 최신 설정을 불러오거나 내 편집
            내용으로 덮어써 저장해 주세요.
          </span>
          <div className="hero-actions">
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => hydrateFromConfig(cfg)}
            >
              최신 저장본 불러오기
            </button>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => void handleSaveAll(true)}
            >
              내 편집 내용으로 덮어써 저장
            </button>
          </div>
        </div>
      )}

      {/* Summary KPIs */}
      <div className="kpi-grid">
        <div className="kpi-card">
          <span className="kpi-label">입사 제안 수락</span>
          <strong className="kpi-value">
            {acceptedCount}/{state.hires.length}명
          </strong>
          <span className="kpi-sub">실시간 수락 상태 연동</span>
        </div>
        <div className="kpi-card">
          <span className="kpi-label">프리보딩 완료</span>
          <strong className="kpi-value">
            {finishedCount}/{state.hires.length}명
          </strong>
          <span className="kpi-sub">입사 전 안내 6단계 기준</span>
        </div>
        <div className="kpi-card">
          <span className="kpi-label">첫 출근 일정 슬롯</span>
          <strong className="kpi-value">{schedule.length}건</strong>
          <span className="kpi-sub">{firstDayTime} 시작</span>
        </div>
        <div className="kpi-card">
          <span className="kpi-label">환영 선물 노출</span>
          <strong className="kpi-value">
            {welcomeKitEnabled ? "사용 중" : "숨김"}
          </strong>
          <span className="kpi-sub">6단계 웰컴 키트 섹션</span>
        </div>
      </div>

      <div className="two-col-grid">
        {/* Left: Configuration Forms */}
        <div className="biz-stack">
          <section className="biz-card">
            <h2>1. 합격 환영 문구 (1단계 Hero)</h2>
            <p className="muted" style={{ marginBottom: 14 }}>
              입사자가 처음 접속했을 때 보이는 대형 환영 문구와 소개 글입니다.
            </p>
            <div className="form-stack">
              <div>
                <label className="field-label" htmlFor="cfg-headline">
                  환영 헤드라인 (이름 뒤 표시)
                </label>
                <input
                  id="cfg-headline"
                  className="input"
                  value={welcomeHeadline}
                  onChange={(e) => setWelcomeHeadline(e.target.value)}
                />
              </div>
              <div>
                <label className="field-label" htmlFor="cfg-subcopy">
                  환영 보조 문구
                </label>
                <textarea
                  id="cfg-subcopy"
                  className="textarea"
                  rows={3}
                  value={welcomeSubcopy}
                  onChange={(e) => setWelcomeSubcopy(e.target.value)}
                />
              </div>
            </div>
          </section>

          <section className="biz-card">
            <h2>2. 첫 출근 장소 · 시간 · 준비물 (5단계)</h2>
            <div className="form-stack" style={{ marginTop: 12 }}>
              <div>
                <label className="field-label" htmlFor="cfg-time">
                  첫 출근 도착 시간
                </label>
                <input
                  id="cfg-time"
                  className="input"
                  value={firstDayTime}
                  onChange={(e) => setFirstDayTime(e.target.value)}
                />
              </div>
              <div>
                <label className="field-label" htmlFor="cfg-location">
                  첫 출근 도착 장소
                </label>
                <input
                  id="cfg-location"
                  className="input"
                  value={firstDayLocation}
                  onChange={(e) => setFirstDayLocation(e.target.value)}
                />
              </div>
              <div>
                <label className="field-label" htmlFor="cfg-prep">
                  첫 출근 준비물 안내
                </label>
                <input
                  id="cfg-prep"
                  className="input"
                  value={firstDayPrepItems}
                  onChange={(e) => setFirstDayPrepItems(e.target.value)}
                />
              </div>
            </div>
          </section>

          <section className="biz-card">
            <h2>3. 환영 선물 (웰컴 키트) 설정 (6단계)</h2>
            <div className="form-stack" style={{ marginTop: 12 }}>
              <label className="pb-checkbox-row">
                <input
                  type="checkbox"
                  checked={welcomeKitEnabled}
                  onChange={(e) => setWelcomeKitEnabled(e.target.checked)}
                />
                <span>입사자 6단계 화면에 환영 선물(웰컴 키트) 섹션 표시</span>
              </label>
              <div>
                <label className="field-label" htmlFor="cfg-kit-title">
                  웰컴 키트 제목
                </label>
                <input
                  id="cfg-kit-title"
                  className="input"
                  value={welcomeKitTitle}
                  onChange={(e) => setWelcomeKitTitle(e.target.value)}
                />
              </div>
              <div>
                <label className="field-label" htmlFor="cfg-kit-desc">
                  웰컴 키트 구성 설명
                </label>
                <textarea
                  id="cfg-kit-desc"
                  className="textarea"
                  rows={2}
                  value={welcomeKitDescription}
                  onChange={(e) => setWelcomeKitDescription(e.target.value)}
                />
              </div>
            </div>
          </section>
        </div>

        {/* Right: Live Preview + First-Day Schedule Editor */}
        <div className="biz-stack">
          <section className="biz-card">
            <div className="card-header">
              <div>
                <h2>입사자 화면 실시간 미리보기</h2>
                <p className="muted">
                  저장 버튼 클릭 시 입사자 탭에 아래 내용이 즉시 반영됩니다.
                </p>
              </div>
              <span className="pill pill-brand">실시간 연동</span>
            </div>

            <div className="biz-preview-hero">
              <span className="biz-preview-kicker">
                {state.companyName} · 입사 전 안내
              </span>
              <h3>지우님, {welcomeHeadline || "이제 함께 일해요."}</h3>
              <p>{welcomeSubcopy}</p>
              <div className="biz-preview-meta">
                <span>첫 출근: {firstDayTime}</span>
                <span>장소: {firstDayLocation}</span>
                <span>웰컴 키트: {welcomeKitEnabled ? "표시" : "숨김"}</span>
              </div>
            </div>
          </section>

          <section className="biz-card">
            <h2>4. 첫 출근 타임라인 관리</h2>
            <p className="muted" style={{ marginBottom: 12 }}>
              입사자 5단계 ‘첫 출근 안내’에 표시되는 시간별 일정입니다.
            </p>
            <div className="biz-schedule-list">
              {schedule.map((ev) => (
                <div key={ev.id} className="biz-schedule-row">
                  <span className="pill pill-info">{ev.time}</span>
                  <div className="biz-schedule-info">
                    <strong>{ev.title}</strong>
                    <span>
                      {ev.place} · {ev.personName}
                    </span>
                  </div>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    disabled={schedule.length <= 1}
                    onClick={() => handleRemoveSchedule(ev.id)}
                  >
                    삭제
                  </button>
                </div>
              ))}
            </div>

            <div className="biz-add-schedule">
              <h3>새 일정 슬롯 추가</h3>
              <div className="biz-add-grid">
                <input
                  className="input"
                  placeholder="시간 (예: 15:30)"
                  value={newTime}
                  onChange={(e) => setNewTime(e.target.value)}
                />
                <input
                  className="input"
                  placeholder="일정 제목"
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                />
                <input
                  className="input"
                  placeholder="장소"
                  value={newPlace}
                  onChange={(e) => setNewPlace(e.target.value)}
                />
                <input
                  className="input"
                  placeholder="담당자"
                  value={newPerson}
                  onChange={(e) => setNewPerson(e.target.value)}
                />
              </div>
              <div className="hero-actions" style={{ marginTop: 10 }}>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={handleAddSchedule}
                >
                  일정 목록에 추가
                </button>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() => void handleSaveAll(false)}
                >
                  변경 사항 저장 및 반영
                </button>
              </div>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
