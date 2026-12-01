import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import type { StageId, ZoneId } from "../demo/contracts";
import { contentStatusLabel, stageLabel, zoneLabel } from "../demo/helpers";
import { useDemo } from "../demo/store";

export function AdminJourneyView() {
  const {
    state,
    addActivityToDraftJourney,
    toggleDraftActivityRequired,
    updateDraftActivityZone,
    removeDraftActivity,
    publishDraftJourney,
  } = useDemo();

  const publishedContents = state.contents.filter(
    (c) => c.status === "published",
  );
  const unpublishedContents = state.contents.filter(
    (c) => c.status !== "published",
  );

  const [selectedContentId, setSelectedContentId] = useState(
    publishedContents[0]?.id ?? "",
  );
  const [stageId, setStageId] = useState<StageId>("week1");
  const [zoneId, setZoneId] = useState<ZoneId>("team-library");
  const [required, setRequired] = useState(true);
  const [journeyTitle, setJourneyTitle] = useState(state.draftJourney.title);

  useEffect(() => {
    if (!publishedContents.some((c) => c.id === selectedContentId)) {
      setSelectedContentId(publishedContents[0]?.id ?? "");
    }
  }, [publishedContents, selectedContentId]);

  useEffect(() => {
    setJourneyTitle(state.draftJourney.title);
  }, [state.draftJourney.version, state.draftJourney.title]);

  const requiredCount = state.draftJourney.activities.filter(
    (a) => a.required,
  ).length;

  return (
    <div className="biz-stack">
      <section className="biz-page-header">
        <div>
          <h1>온보딩 여정 관리</h1>
          <p className="muted">
            게시 완료된 교육·OJT 콘텐츠를 단계별로 배치하고 새 버전을
            게시합니다. 새 버전 게시는 기존 입사자 배정에 영향을 주지 않습니다.
          </p>
        </div>
        <div className="hero-actions">
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => publishDraftJourney(journeyTitle)}
          >
            새 여정 버전 게시 (필수 {requiredCount}개)
          </button>
          <Link className="btn btn-secondary" to="/admin/hires">
            입사자 배정으로 이동 →
          </Link>
        </div>
      </section>

      {requiredCount === 0 && (
        <div className="alert-banner alert-warn" role="alert">
          <strong>게시 차단 상태:</strong> 필수 활동이 0개입니다. 최소 1개
          이상의 활동을 ‘필수’로 지정해야 여정을 게시할 수 있습니다.
        </div>
      )}

      <div className="two-col-grid">
        <section className="biz-card">
          <h2>게시 완료 콘텐츠 추가</h2>
          <form
            className="form-stack"
            onSubmit={(e) => {
              e.preventDefault();
              addActivityToDraftJourney(
                selectedContentId,
                stageId,
                zoneId,
                required,
              );
            }}
          >
            <label className="field">
              <span>게시 완료 콘텐츠 ({publishedContents.length}개)</span>
              <select
                value={selectedContentId}
                onChange={(e) => setSelectedContentId(e.target.value)}
              >
                {publishedContents.map((c) => (
                  <option key={c.id} value={c.id}>
                    [유형 {c.kind}] {c.title}
                  </option>
                ))}
              </select>
            </label>
            <div className="two-col-inline">
              <label className="field">
                <span>여정 단계</span>
                <select
                  value={stageId}
                  onChange={(e) => setStageId(e.target.value as StageId)}
                >
                  <option value="day1">Day 1 · 첫날 안내</option>
                  <option value="week1">Week 1 · 핵심 협업·실무</option>
                  <option value="month1">Month 1 · 인계·심화</option>
                </select>
              </label>
              <label className="field">
                <span>2.5D 가상 공간 구역</span>
                <select
                  value={zoneId}
                  onChange={(e) => setZoneId(e.target.value as ZoneId)}
                >
                  <option value="auditorium">가상 대강의장 · 한빛홀</option>
                  <option value="lobby">웰컴 로비 · 리셉션</option>
                  <option value="team-library">소속팀 업무 공간</option>
                  <option value="ops-board">프로젝트룸 · 요청 보드</option>
                  <option value="handoff-lounge">교육 라운지 · 회의실</option>
                </select>
              </label>
            </div>
            <label className="checkbox-field">
              <input
                type="checkbox"
                checked={required}
                onChange={(e) => setRequired(e.target.checked)}
              />
              <span>필수 활동으로 지정 (진행률 분모 포함)</span>
            </label>
            <button type="submit" className="btn btn-primary">
              여정 초안에 추가
            </button>
          </form>

          {unpublishedContents.length > 0 && (
            <div className="sub-panel" style={{ marginTop: 16 }}>
              <strong>
                미게시 콘텐츠 연결 불가 ({unpublishedContents.length}건):
              </strong>
              <ul className="simple-list" style={{ marginTop: 8 }}>
                {unpublishedContents.map((c) => (
                  <li key={c.id}>
                    {c.title} —{" "}
                    <span className="pill pill-warn">
                      {contentStatusLabel(c.status)}
                    </span>{" "}
                    (교육 스튜디오에서 승인·게시 필요)
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>

        <section className="biz-card">
          <h2>
            편집 중인 여정 ({state.draftJourney.activities.length}개 활동)
          </h2>
          <label className="field" style={{ marginBottom: 12 }}>
            <span>게시될 여정 이름</span>
            <input
              type="text"
              value={journeyTitle}
              onChange={(e) => setJourneyTitle(e.target.value)}
            />
          </label>
          <ul className="journey-editor-list">
            {state.draftJourney.activities.map((act) => (
              <li key={act.id} className="journey-editor-item">
                <div>
                  <div className="mission-item-badges">
                    <span className="pill pill-muted">
                      {stageLabel(act.stageId)}
                    </span>
                    <span className="pill pill-muted">유형 {act.kind}</span>
                    {act.ojtCode && (
                      <span className="pill pill-accent">{act.ojtCode}</span>
                    )}
                  </div>
                  <strong>{act.title}</strong>
                </div>
                <div className="journey-item-controls">
                  <select
                    aria-label={`${act.title} 공간 구역`}
                    value={act.zoneId}
                    onChange={(e) =>
                      updateDraftActivityZone(act.id, e.target.value as ZoneId)
                    }
                  >
                    <option value="auditorium">가상 대강의장</option>
                    <option value="lobby">웰컴 로비</option>
                    <option value="team-library">소속팀 공간</option>
                    <option value="ops-board">프로젝트룸</option>
                    <option value="handoff-lounge">교육 라운지</option>
                  </select>
                  <button
                    type="button"
                    className={`btn btn-sm ${act.required ? "btn-primary" : "btn-secondary"}`}
                    onClick={() => toggleDraftActivityRequired(act.id)}
                  >
                    {act.required ? "필수" : "선택"}
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => removeDraftActivity(act.id)}
                  >
                    제외
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </section>
      </div>

      <section className="biz-card">
        <h2>게시된 여정 버전 이력</h2>
        <div className="version-cards">
          {state.publishedJourneys.map((j) => (
            <div key={j.version} className="sub-panel">
              <strong>
                v{j.version} · {j.title}
              </strong>
              <p className="muted" style={{ margin: "4px 0 8px" }}>
                게시 시각: {j.publishedAt ?? "—"} · 활동 {j.activities.length}개
                (필수 {j.activities.filter((a) => a.required).length}개)
              </p>
              <div className="mission-item-badges">
                {j.activities.map((a) => (
                  <span key={a.id} className="pill pill-muted">
                    {a.title} ({zoneLabel(a.zoneId)})
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
