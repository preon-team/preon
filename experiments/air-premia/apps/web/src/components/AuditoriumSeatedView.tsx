import { useEffect, useRef, useState } from "react";
import type { AuditoriumSeat, AuditoriumSession } from "../demo/auditoriumMap";
import type { LearningContent } from "../demo/contracts";
import { IconCheck } from "./Icons";

const SEATED_ASPECT = 1376 / 768;

interface AuditoriumSeatedViewProps {
  companyName: string;
  programTitle: string;
  assignedSeat: AuditoriumSeat;
  sessions: AuditoriumSession[];
  sessionIndex: number;
  content: LearningContent | null;
  canComplete: boolean;
  canCompleteReason: string | null;
  showCompletionControl?: boolean | undefined;
  firstMissingRequiredIndex?: number | null | undefined;
  missionSessionIndex?: number | null | undefined;
  practiceDone: boolean;
  isCompleted: boolean;
  completedAt: string | null;
  isReviewMode: boolean;
  onSelectSession: (idx: number) => void;
  onOpenPracticeModal: () => void;
  onCompleteEducation: () => void;
  onGoToVirtualOffice: () => void;
  onGoToJourney: () => void;
}

export function AuditoriumSeatedView({
  companyName,
  programTitle,
  assignedSeat,
  sessions,
  sessionIndex,
  content,
  canComplete,
  canCompleteReason,
  showCompletionControl,
  firstMissingRequiredIndex = null,
  missionSessionIndex = null,
  practiceDone,
  isCompleted,
  completedAt,
  isReviewMode,
  onSelectSession,
  onOpenPracticeModal,
  onCompleteEducation,
  onGoToVirtualOffice,
  onGoToJourney,
}: AuditoriumSeatedViewProps) {
  const stageWrapRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const zoomVideoRef = useRef<HTMLVideoElement | null>(null);

  const [vpSize, setVpSize] = useState({ width: 1440, height: 836 });
  const [isPlaying, setIsPlaying] = useState(false);
  const [showCaptions, setShowCaptions] = useState(true);
  const [screenZoomOpen, setScreenZoomOpen] = useState(false);
  const [materialsOpen, setMaterialsOpen] = useState(false);

  const currentSession = sessions[sessionIndex] ?? sessions[0]!;

  useEffect(() => {
    const el = stageWrapRef.current;
    if (!el) return;
    const measure = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        setVpSize({ width: rect.width, height: rect.height });
      }
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    setIsPlaying(false);
  }, [sessionIndex]);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        if (screenZoomOpen) setScreenZoomOpen(false);
        else if (materialsOpen) setMaterialsOpen(false);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [materialsOpen, screenZoomOpen]);

  const isMobile = vpSize.width <= 900;

  // Compute exact 1376:768 fitted canvas so LED screen bezel coordinates align pixel-for-pixel
  const vpAspect = vpSize.width / Math.max(1, vpSize.height);
  const stageW =
    vpAspect > SEATED_ASPECT ? vpSize.height * SEATED_ASPECT : vpSize.width;
  const stageH = stageW / SEATED_ASPECT;

  function toggleVideoPlayback() {
    const activeVideo = screenZoomOpen
      ? zoomVideoRef.current
      : videoRef.current;
    if (!activeVideo) return;
    if (activeVideo.paused) {
      activeVideo
        .play()
        .then(() => setIsPlaying(true))
        .catch(() => setIsPlaying(false));
    } else {
      activeVideo.pause();
      setIsPlaying(false);
    }
  }

  function renderCompletionControl() {
    const resolvedMissionIdx =
      missionSessionIndex ??
      (() => {
        const idx = sessions.findIndex((item) => item.format === "mission");
        return idx >= 0 ? idx : null;
      })();

    return (
      <div className="aud-led-complete-bar" data-aud-complete-bar="true">
        {isCompleted ? (
          <>
            <span className="aud-led-done-pill">
              <IconCheck size={13} />{" "}
              {isReviewMode
                ? `이수 완료됨 (${completedAt ?? "기록 유지"})`
                : "공통교육 이수 완료"}
            </span>
            <div className="aud-led-complete-btns">
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={onGoToVirtualOffice}
              >
                가상 오피스로 이동 →
              </button>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={onGoToJourney}
              >
                여정 지도 보기
              </button>
            </div>
          </>
        ) : !canComplete ? (
          <div className="aud-led-blocked-box">
            <span>{canCompleteReason}</span>
            {firstMissingRequiredIndex !== null ? (
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => onSelectSession(firstMissingRequiredIndex)}
              >
                미확인 필수 세션으로 이동 →
              </button>
            ) : !practiceDone && resolvedMissionIdx !== null ? (
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => onSelectSession(resolvedMissionIdx)}
              >
                실무 판단 세션으로 이동 →
              </button>
            ) : null}
          </div>
        ) : (
          <button
            type="button"
            className="btn btn-primary btn-sm aud-led-cta"
            data-aud-complete-btn="true"
            onClick={onCompleteEducation}
          >
            공통교육 완료 기록하기 ✓
          </button>
        )}
      </div>
    );
  }

  function renderLedContent(isLarge: boolean) {
    const s = currentSession;
    const shouldShowCompletion =
      showCompletionControl ??
      (sessionIndex === sessions.length - 1 || s.format === "summary");

    return (
      <div
        className={`aud-led-inner ${isLarge ? "aud-led-large" : "aud-led-in-bezel"}`}
      >
        <div className="aud-led-header">
          <div className="aud-led-brand">
            <span className="aud-led-dot" aria-hidden="true" />
            <span>{companyName}</span>
            <span className="aud-led-sep">·</span>
            <span>{s.code}</span>
          </div>
          <span className="aud-led-step-badge">
            {sessionIndex + 1} / {sessions.length}
          </span>
        </div>

        {s.format === "video" ? (
          <div className="aud-led-video-layout">
            <div className="aud-led-video-frame">
              <video
                ref={isLarge ? zoomVideoRef : videoRef}
                src={s.videoSrc}
                className="aud-led-video"
                playsInline
                controls={isLarge}
                onPlay={() => setIsPlaying(true)}
                onPause={() => setIsPlaying(false)}
                onEnded={() => setIsPlaying(false)}
              />
              {!isPlaying && !isLarge && (
                <button
                  type="button"
                  className="aud-led-play-overlay"
                  onClick={toggleVideoPlayback}
                  aria-label="환영 영상 재생"
                >
                  <span className="aud-led-play-circle">▶</span>
                  <span>환영 영상 재생</span>
                </button>
              )}
              {showCaptions && s.transcript && s.transcript[0] && (
                <div className="aud-led-caption" role="status">
                  {s.transcript[0]}
                </div>
              )}
            </div>
            <div className="aud-led-video-meta">
              <h3>{s.headline}</h3>
              {isLarge && <p>{s.leadCopy}</p>}
            </div>
            {shouldShowCompletion && renderCompletionControl()}
          </div>
        ) : s.format === "mission" ? (
          <div className="aud-led-slide-layout">
            <span className="aud-led-kicker">{s.title}</span>
            <h3>{s.headline}</h3>
            <ul className="aud-led-bullets">
              {s.bullets.slice(0, 3).map((b, i) => (
                <li key={i}>{b}</li>
              ))}
            </ul>
            <div className="aud-led-mission-bar">
              {practiceDone || isCompleted ? (
                <span className="aud-led-done-pill">
                  <IconCheck size={13} /> 상황별 실무 판단 완료
                </span>
              ) : (
                <span className="aud-led-req-pill">
                  실무 판단 미션 참여 필요
                </span>
              )}
              <button
                type="button"
                className="btn btn-primary btn-sm aud-led-cta"
                data-aud-practice-trigger="true"
                onClick={onOpenPracticeModal}
              >
                {practiceDone || isCompleted
                  ? "실무 판단 다시 보기"
                  : "실무 판단 미션 시작 →"}
              </button>
            </div>
            {shouldShowCompletion && renderCompletionControl()}
          </div>
        ) : s.format === "summary" ? (
          <div className="aud-led-slide-layout">
            <span className="aud-led-kicker">{s.title}</span>
            <h3>{s.headline}</h3>
            <ul className="aud-led-bullets">
              {s.bullets.map((b, i) => (
                <li key={i}>{b}</li>
              ))}
            </ul>
            {shouldShowCompletion && renderCompletionControl()}
          </div>
        ) : (
          <div className="aud-led-slide-layout">
            <span className="aud-led-kicker">{s.title}</span>
            <h3>{s.headline}</h3>
            {s.cards ? (
              <div className="aud-led-cards">
                {s.cards.map((c, i) => (
                  <div key={i} className="aud-led-card">
                    <strong>{c.title}</strong>
                    <p>{c.detail}</p>
                  </div>
                ))}
              </div>
            ) : (
              <ul className="aud-led-bullets">
                {s.bullets.map((b, i) => (
                  <li key={i}>{b}</li>
                ))}
              </ul>
            )}
            {shouldShowCompletion && renderCompletionControl()}
          </div>
        )}
      </div>
    );
  }

  return (
    <div ref={stageWrapRef} className="aud-seated-shell">
      {isMobile ? (
        /* Mobile Seated Layout: Atmospheric header + crisp full-width interactive LED screen */
        <div className="aud-mobile-seated">
          <div className="aud-mobile-hero-strip">
            <img
              src="/media/hanbit-auditorium-seated.jpg"
              alt={`${companyName} 대강의장 착석 시점`}
            />
            <div className="aud-mobile-seat-tag">
              좌석 <strong>{assignedSeat.id}</strong> 착석 중 · {programTitle}
            </div>
          </div>
          <div className="aud-mobile-screen-card">{renderLedContent(true)}</div>
        </div>
      ) : (
        /* Desktop First-Person Seated Stage with Exact Bezel-Aligned Live LED Screen */
        <div
          className="aud-seated-stage"
          style={{ width: `${stageW}px`, height: `${stageH}px` }}
        >
          <img
            src="/media/hanbit-auditorium-seated.jpg"
            alt={`${companyName} 대강의장 ${assignedSeat.id} 좌석 착석 시점`}
            className="aud-seated-bg"
            draggable={false}
          />

          {/* Exact pixel-calibrated live LED Screen overlay inside dark bezel */}
          <div
            className="aud-led-bezel-slot"
            role="region"
            aria-label={`${programTitle} 대형 LED 스크린 — ${currentSession.code} ${currentSession.title}`}
          >
            {renderLedContent(false)}
          </div>

          {/* Subtle Dynamic Seat Confirmation Tag on Foreground Seat Back */}
          <div className="aud-seated-seat-badge" aria-hidden="true">
            내 좌석 <strong>{assignedSeat.id}</strong> 착석 중
          </div>
        </div>
      )}

      {/* Minimal Bottom Learning Control Bar */}
      <div
        className="aud-control-dock"
        role="toolbar"
        aria-label="대강의장 교육 진행 조작"
      >
        <button
          type="button"
          className="aud-ctrl-btn"
          disabled={sessionIndex === 0}
          onClick={() => onSelectSession(Math.max(0, sessionIndex - 1))}
          aria-label="이전 세션"
        >
          ← 이전
        </button>

        <div className="aud-session-dots" role="tablist" aria-label="세션 목차">
          {sessions.map((s) => {
            const active = s.index === sessionIndex;
            const visited = s.index < sessionIndex || isCompleted;
            return (
              <button
                key={s.code}
                type="button"
                role="tab"
                aria-selected={active}
                className={`aud-session-dot ${active ? "active" : ""} ${visited ? "visited" : ""}`}
                onClick={() => onSelectSession(s.index)}
                title={`${s.code}: ${s.title}`}
              >
                <span>{s.index + 1}</span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          className="aud-ctrl-btn aud-ctrl-next"
          disabled={sessionIndex >= sessions.length - 1}
          onClick={() =>
            onSelectSession(Math.min(sessions.length - 1, sessionIndex + 1))
          }
          aria-label="다음 세션"
        >
          다음 →
        </button>

        <span className="aud-ctrl-sep" aria-hidden="true" />

        {currentSession.format === "video" && (
          <button
            type="button"
            className="aud-ctrl-btn"
            onClick={toggleVideoPlayback}
          >
            {isPlaying ? "일시정지" : "▶ 재생"}
          </button>
        )}

        {currentSession.format === "video" && (
          <button
            type="button"
            className={`aud-ctrl-btn ${showCaptions ? "active" : ""}`}
            onClick={() => setShowCaptions((v) => !v)}
          >
            자막
          </button>
        )}

        {!isMobile && (
          <button
            type="button"
            className={`aud-ctrl-btn ${screenZoomOpen ? "active" : ""}`}
            onClick={() => setScreenZoomOpen((v) => !v)}
            aria-label="스크린 확대 보기"
          >
            스크린 확대
          </button>
        )}

        <button
          type="button"
          className={`aud-ctrl-btn ${materialsOpen ? "active" : ""}`}
          onClick={() => setMaterialsOpen((v) => !v)}
          aria-label="교육 자료 및 텍스트 열기"
        >
          자료<span className="aud-hide-xs"> · 텍스트</span>
        </button>
      </div>

      {/* Expanded Accessible LED Screen Overlay (When user wants larger crisp view) */}
      {screenZoomOpen && !isMobile && (
        <div
          className="mw-backdrop aud-zoom-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label={`${currentSession.code} ${currentSession.title} 스크린 확대 보기`}
          onClick={() => setScreenZoomOpen(false)}
        >
          <div className="aud-zoom-dialog" onClick={(e) => e.stopPropagation()}>
            <div className="aud-zoom-top">
              <strong>
                {programTitle} · {currentSession.code} {currentSession.title}
              </strong>
              <button
                type="button"
                className="guide-icon-btn"
                onClick={() => setScreenZoomOpen(false)}
                aria-label="스크린 확대 닫기"
              >
                ×
              </button>
            </div>
            <div className="aud-zoom-body">{renderLedContent(true)}</div>
            <div className="aud-zoom-foot">
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                disabled={sessionIndex === 0}
                onClick={() => onSelectSession(Math.max(0, sessionIndex - 1))}
              >
                ← 이전 세션
              </button>
              <span>
                {sessionIndex + 1} / {sessions.length} · {currentSession.title}
              </span>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                disabled={sessionIndex >= sessions.length - 1}
                onClick={() =>
                  onSelectSession(
                    Math.min(sessions.length - 1, sessionIndex + 1),
                  )
                }
              >
                다음 세션 →
              </button>
            </div>
          </div>
        </div>
      )}

      {/* On-Demand Educational Materials & Transcript Drawer */}
      {materialsOpen && (
        <aside
          className="vo-floating-drawer aud-materials-drawer"
          aria-label="대강의장 교육 자료 및 자막"
        >
          <div className="vo-floating-drawer-head">
            <div>
              <span className="pb-eyebrow">AUDITORIUM MATERIALS</span>
              <h2>교육 자료 · 텍스트</h2>
            </div>
            <button
              type="button"
              className="guide-icon-btn"
              onClick={() => setMaterialsOpen(false)}
              aria-label="교육 자료 닫기"
            >
              ×
            </button>
          </div>
          <p className="vo-drawer-desc">
            기준 자료:{" "}
            <strong>
              {content?.sourceTitle ?? "에어프레미아 공통교육 핸드북"}
            </strong>
          </p>

          <div className="vo-discovery-box">
            <span className="vo-box-label">
              {currentSession.code} · {currentSession.title}
            </span>
            <p>{currentSession.leadCopy}</p>
          </div>

          {currentSession.transcript && (
            <div className="aud-mat-block">
              <strong>환영 영상 자막 전문</strong>
              <ul>
                {currentSession.transcript.map((line, i) => (
                  <li key={i}>{line}</li>
                ))}
              </ul>
            </div>
          )}

          <div className="aud-mat-block">
            <strong>핵심 요약 포인트</strong>
            <ul>
              {currentSession.bullets.map((line, i) => (
                <li key={i}>{line}</li>
              ))}
            </ul>
          </div>
        </aside>
      )}
    </div>
  );
}
