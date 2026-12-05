import { adminSite, hireArrival } from "../demo/adminOperations";
import { Link } from "react-router-dom";
import { useEffect, useMemo, useRef, useState } from "react";
import type { FirstDayEvent, PreboardingConfig } from "../demo/contracts";
import { preboardingConfigFingerprint } from "../demo/engine";
import { useDemo } from "../demo/store";

export function AdminPreboardingView() {
  const { state, updatePreboardingConfig } = useDemo();
  const cfg = state.preboardingConfig;

  const [welcomeHeadline, setWelcomeHeadline] = useState(cfg.welcomeHeadline);
  const [welcomeSubcopy, setWelcomeSubcopy] = useState(cfg.welcomeSubcopy);
  const [locations, setLocations] = useState(cfg.firstDayLocationsByDepartment ?? []);
  const [previewDepartment, setPreviewDepartment] = useState("");
  const [previewHireId, setPreviewHireId] = useState("");
  const [editingStep, setEditingStep] = useState<"welcome" | "offer" | "arrival">("welcome");
  const departments = [...new Set(state.hires.map((hire) => hire.department))];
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
  const [saveReview, setSaveReview] = useState<"standard" | "overwrite" | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [saveMessage, setSaveMessage] = useState("");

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
      JSON.stringify(locations) !== JSON.stringify(loadedConfig.firstDayLocationsByDepartment ?? []) ||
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
    locations,
  ]);

  const isDirtyRef = useRef(isDirty);
  isDirtyRef.current = isDirty;

  function hydrateFromConfig(nextCfg: PreboardingConfig) {
    setWelcomeHeadline(nextCfg.welcomeHeadline);
    setWelcomeSubcopy(nextCfg.welcomeSubcopy);
    setFirstDayTime(nextCfg.firstDayTime);
    setFirstDayLocation(nextCfg.firstDayLocation);
    setLocations(nextCfg.firstDayLocationsByDepartment ?? []);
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

  const nextConfig: PreboardingConfig = {
      ...cfg,
      welcomeHeadline,
      welcomeSubcopy,
      firstDayTime,
      firstDayLocation,
      firstDayPrepItems,
      welcomeKitEnabled,
      welcomeKitTitle,
      welcomeKitDescription,
      firstDaySchedule: schedule,
      firstDayLocationsByDepartment: locations.flatMap((item) => item.location.trim() ? [{ ...item, location: item.location.trim() }] : []),
    };
  const locationFor = (config: PreboardingConfig, department: string) =>
    config.firstDayLocationsByDepartment?.find((item) => item.department === department)?.location || config.firstDayLocation;
  const previewHire = state.hires.find((hire) => hire.id === previewHireId);
  const selectedArrival = previewHire ? hireArrival(state, previewHire, nextConfig) : null;
  const firstEvent = [...schedule].sort((a, b) => a.time.localeCompare(b.time))[0];
  const sharedNoticeChanged = welcomeHeadline.trim() !== cfg.welcomeHeadline ||
    welcomeSubcopy.trim() !== cfg.welcomeSubcopy || firstDayTime.trim() !== cfg.firstDayTime ||
    firstDayPrepItems !== cfg.firstDayPrepItems || welcomeKitEnabled !== cfg.welcomeKitEnabled ||
    welcomeKitTitle !== cfg.welcomeKitTitle || welcomeKitDescription !== cfg.welcomeKitDescription ||
    JSON.stringify(schedule) !== JSON.stringify(cfg.firstDaySchedule);
  const affectedHires = state.hires.filter((hire) => state.adminOperations?.hires?.[hire.id]?.status !== "cancelled" &&
    (sharedNoticeChanged || JSON.stringify(hireArrival(state, hire)) !== JSON.stringify(hireArrival(state, hire, nextConfig))));
  const affectedDepartments = [...new Set(affectedHires.map((hire) => hire.department))];
  const affectedHireCount = affectedHires.length;

  function openSaveReview(mode: "standard" | "overwrite") {
    setSaveError("");
    setSaveMessage("");
    setSaveReview(mode);
  }

  async function handleSaveAll() {
    if (!saveReview || saving) return;
    setSaving(true);
    setSaveError("");
    try {
      const res = await updatePreboardingConfig(nextConfig, {
        expectedFingerprint: loadedFingerprintRef.current,
        forceOverwrite: saveReview === "overwrite",
      });
      if (res.ok) {
        hydrateFromConfig({
          ...nextConfig,
          welcomeHeadline: welcomeHeadline.trim(),
          welcomeSubcopy: welcomeSubcopy.trim(),
          firstDayLocation: firstDayLocation.trim(),
          firstDayTime: firstDayTime.trim(),
        });
        setSaveReview(null);
        setSaveMessage("프리보딩 안내를 저장했어요.");
      } else if (res.kind === "conflict" || res.message.includes("설정 충돌")) {
        setSaveReview(null);
        setHasExternalConflict(true);
      } else {
        setSaveError(res.message);
      }
    } catch {
      setSaveError("안내를 저장하지 못했어요. 잠시 후 다시 시도해 주세요.");
    } finally {
      setSaving(false);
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

  return (
    <div className="biz-stack admin-secondary-flat admin-preboarding-page">
      <div className="biz-page-head preon-admin-intro">
        <div>
          <h1>프리보딩 안내 설정</h1>
        </div>
        <div className="hero-actions">
          <a className="btn btn-secondary" href="#preboarding-preview">입사자 화면 미리보기</a>
          {isDirty && <span className="pill pill-warn">미저장 편집 중</span>}
          <button
            type="button"
            className="btn btn-primary"
            disabled={!isDirty}
            onClick={() => openSaveReview("standard")}
          >
            저장 전 확인
          </button>
        </div>
      </div>

      {saveMessage && <p className="v4-hint-box" role="status">{saveMessage}</p>}
      {saveReview && <div className="v4-modal-backdrop" role="dialog" aria-modal="true" aria-label="프리보딩 저장 전 확인">
        <div className="v4-modal">
          <div className="v4-modal-head">
            <h2>저장 전 확인</h2>
            <button type="button" className="v4-btn v4-btn-quiet" disabled={saving} aria-label="닫기" onClick={() => setSaveReview(null)}>×</button>
          </div>
          <p><strong>안내가 바뀌는 입사자 {affectedHireCount}명</strong></p>
          {affectedDepartments.length > 0 ? <ul className="admin-affected-departments">
            {affectedDepartments.map((department) => <li key={department}>
              <strong>{department}</strong> · {affectedHires.filter((hire) => hire.department === department).length}명 · {locationFor(nextConfig, department) || "장소 미입력"}
            </li>)}
          </ul> : <p className="muted">현재 등록된 입사자 중 안내가 바뀌는 사람은 없어요.</p>}
          <p><strong>적용 기수</strong> · {state.cohorts.filter((group) => affectedHires.some((hire) => group.hireIds.includes(hire.id))).map((group) => group.name).join(", ") || "해당 기수 없음"}</p>
          <p><strong>이전 첫 출근 안내 확인</strong> · {affectedHires.filter((hire) => hire.preboardingCompletedSteps.includes(4)).length}명</p>
          <dl className="admin-workflow-status">
            <div><dt>출근 시각</dt><dd>{firstDayTime || "미입력"}</dd></div>
            <div><dt>공통 출근 장소</dt><dd>{firstDayLocation || "미입력"}</dd></div>
            <div><dt>첫 일정</dt><dd>{firstEvent ? firstEvent.time + " · " + firstEvent.title : "일정 없음"}</dd></div>
          </dl>
          {saveError && <p role="alert">{saveError}</p>}
          <div className="v4-modal-foot">
            <button type="button" className="v4-btn" disabled={saving} onClick={() => setSaveReview(null)}>계속 편집</button>
            <button type="button" className="v4-btn v4-btn-primary" disabled={saving} onClick={() => void handleSaveAll()}>
              {saving ? "저장 중…" : saveReview === "overwrite" ? "덮어써 저장" : "변경 사항 저장"}
            </button>
          </div>
        </div>
      </div>}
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
              onClick={() => openSaveReview("overwrite")}
            >
              내 편집 내용으로 덮어써 저장
            </button>
          </div>
        </div>
      )}

      <nav className="admin-preboarding-sections" aria-label="프리보딩 편집 항목">
        <button type="button" aria-pressed={editingStep === "welcome"} onClick={() => setEditingStep("welcome")}>합격 안내</button>
        <button type="button" aria-pressed={editingStep === "offer"} onClick={() => setEditingStep("offer")}>입사 제안·환영 선물</button>
        <Link to="/admin/journey">회사·팀 소개 및 OT ›</Link>
        <Link to="/admin/documents">입사 서류 ›</Link>
        <button type="button" aria-pressed={editingStep === "arrival"} onClick={() => setEditingStep("arrival")}>첫 출근 안내</button>
      </nav>

      <div className="two-col-grid">
        {/* Left: Configuration Forms */}
        <div className="biz-stack admin-preboarding-workspace">
          <section className="biz-card" id="welcome-message" hidden={editingStep !== "welcome"}>
            <h2>합격 환영 문구</h2>
            <div className="form-stack">
              <div>
                <label className="field-label" htmlFor="cfg-headline">
                  환영 제목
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

          <section className="biz-card" id="welcome-kit" hidden={editingStep !== "offer"}>
            <h2>입사 제안 · 환영 선물</h2>
            <div className="form-stack" style={{ marginTop: 12 }}>
              <label className="pb-checkbox-row">
                <input
                  type="checkbox"
                  checked={welcomeKitEnabled}
                  onChange={(e) => setWelcomeKitEnabled(e.target.checked)}
                />
                <span>입사 제안에 환영 선물과 수령 방법 표시</span>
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
          <section className="biz-card" id="arrival-settings" hidden={editingStep !== "arrival"}>
            <h2>첫 출근 장소와 준비물</h2>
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

        </div>

        {/* Right: Live Preview + First-Day Schedule Editor */}
        <div className="biz-stack">
          <section className="biz-card">
            <div className="card-header">
              <div>
                <h2 id="preboarding-preview">입사자 화면 미리보기</h2>
          <label className="field">특정 입사자로 보기<select value={previewHireId} onChange={(event) => setPreviewHireId(event.target.value)}>
            <option value="">공통·소속 안내 보기</option>{state.hires.map((hire) => <option value={hire.id} key={hire.id}>{hire.name} · {hire.department}</option>)}
          </select></label>
          <label className="field">적용 대상<select disabled={Boolean(previewHire)} value={previewDepartment} onChange={(event) => setPreviewDepartment(event.target.value)}>
            <option value="">공통 안내</option>{departments.map((department) => <option key={department}>{department}</option>)}
          </select></label>
          {previewDepartment && !previewHire && <label className="field">이 소속의 첫 출근 장소
            <input value={locations.find((item) => item.department === previewDepartment)?.location ?? ""} placeholder={firstDayLocation}
              onChange={(event) => setLocations([...locations.filter((item) => item.department !== previewDepartment), { department: previewDepartment, location: event.target.value }])} />
          </label>}
                <p className="muted">소속별 장소를 비워 두면 공통 안내에 적힌 장소가 적용돼요.</p><Link to="/employee/preboarding">현재 시연 입사자 화면 열기</Link>
              </div>
            </div>

            <div className="biz-preview-hero">
              <span className="biz-preview-kicker">
                {adminSite(state).displayName} · 입사 전 안내
              </span>
              {editingStep === "welcome" && <><h3>{previewHire?.name ?? "지우"}님, {welcomeHeadline || "이제 함께 일해요."}</h3><p>{welcomeSubcopy}</p></>}
              {editingStep === "offer" && <><h3>입사 제안과 근로조건</h3><p>{previewHire?.offerSummary ?? "입사자를 선택하면 근로조건 안내를 확인할 수 있어요."}</p>
                {welcomeKitEnabled && <p><strong>{welcomeKitTitle}</strong> · {welcomeKitDescription}</p>}</>}
              {editingStep === "arrival" && <><h3>첫 출근 안내</h3><div className="biz-preview-meta">
                <span>출근 시각 · {selectedArrival?.time || firstDayTime}</span>
                <span>출근 장소 · {selectedArrival?.location || locationFor(nextConfig, previewDepartment)}</span>
                {selectedArrival && <span>현장 연락처 · {selectedArrival.contact}</span>}
                {previewHire && <><span>입사일 · {previewHire.startDate}</span><span>근무지 · {selectedArrival?.siteName ?? "공통 안내"}</span></>}
                <span>첫 일정 · {firstEvent ? firstEvent.time + " · " + firstEvent.title : "일정 없음"}</span>
              </div></>}
            </div>
          </section>

          <section className="biz-card" hidden={editingStep !== "arrival"}>
            <h2>첫 출근 안내 일정</h2>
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
              </div>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
