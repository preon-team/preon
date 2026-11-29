import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import type { ContentKind } from "../demo/contracts";
import { contentStatusLabel } from "../demo/helpers";
import { useDemo } from "../demo/store";

export function AdminStudioView() {
  const {
    state,
    createAiDraft,
    updateDraftSummary,
    approveContent,
    publishContent,
  } = useDemo();

  const [tab, setTab] = useState<"studio" | "ojt">("studio");
  const [sourceId, setSourceId] = useState(state.sources[0]?.id ?? "");
  const [kind, setKind] = useState<ContentKind>("B");
  const [customTitle, setCustomTitle] = useState("");
  const [generating, setGenerating] = useState(false);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editSummary, setEditSummary] = useState("");
  const [previewId, setPreviewId] = useState<string | null>(null);

  const [ojtFilter, setOjtFilter] = useState<"all" | "phase1" | "catalog_only">(
    "all",
  );

  const isMountedRef = useRef(true);
  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    if (!state.sources.some((s) => s.id === sourceId)) {
      setSourceId(state.sources[0]?.id ?? "");
    }
  }, [state.sources, sourceId]);

  const filteredOjt = state.ojtCatalog.filter((entry) => {
    if (ojtFilter === "phase1") return entry.phase1Target;
    if (ojtFilter === "catalog_only") return !entry.phase1Target;
    return true;
  });

  return (
    <div className="view-stack">
      <section className="hero-banner hero-ca">
        <div>
          <p className="eyebrow">HR AI 교육 스튜디오 & 공통 OJT 카탈로그</p>
          <h1>AI 교육 콘텐츠 제작 · 승인 · 게시 분리</h1>
          <p className="muted">
            외부 AI API를 실제 호출하지 않고 승인된 합성 교육자료를 바탕으로
            모의 AI 초안을 생성합니다. 초안 → 기업 승인 → 별도 게시 순서를
            강제합니다(BR-07).
          </p>
        </div>
        <div className="hero-actions">
          <button
            type="button"
            className={`btn btn-sm ${tab === "studio" ? "btn-primary" : "btn-secondary"}`}
            onClick={() => setTab("studio")}
          >
            AI 제작 스튜디오 ({state.contents.length})
          </button>
          <button
            type="button"
            className={`btn btn-sm ${tab === "ojt" ? "btn-primary" : "btn-secondary"}`}
            onClick={() => setTab("ojt")}
          >
            OJT 28개 카탈로그
          </button>
        </div>
      </section>

      {tab === "studio" ? (
        <div className="two-col-grid">
          <section className="card">
            <div className="card-header">
              <div>
                <h2>모의 AI 교육 초안 생성</h2>
                <span className="pill pill-info">
                  BR-13 · HR 입사서류·개인정보 출처 접근 불가
                </span>
              </div>
            </div>

            <form
              className="form-stack"
              onSubmit={async (e) => {
                e.preventDefault();
                setGenerating(true);
                try {
                  const created = await createAiDraft(
                    sourceId,
                    kind,
                    customTitle,
                  );
                  if (created && isMountedRef.current) {
                    setCustomTitle("");
                    setPreviewId(created.id);
                  }
                } finally {
                  if (isMountedRef.current) {
                    setGenerating(false);
                  }
                }
              }}
            >
              <label className="field">
                <span>승인된 합성 교육자료 선택</span>
                <select
                  value={sourceId}
                  onChange={(e) => setSourceId(e.target.value)}
                >
                  {state.sources.map((src) => (
                    <option key={src.id} value={src.id}>
                      {src.title}
                    </option>
                  ))}
                </select>
              </label>

              <label className="field">
                <span>학습 유형 선택 (유형 A / B / C)</span>
                <select
                  value={kind}
                  onChange={(e) => setKind(e.target.value as ContentKind)}
                >
                  <option value="A">유형 A · 핵심 요약 확인형</option>
                  <option value="B">유형 B · 실무 상황 선택·피드백형</option>
                  <option value="C">
                    유형 C · 요청 해석·회신 2단계 시뮬레이션형
                  </option>
                </select>
              </label>

              <label className="field">
                <span>콘텐츠 제목 (선택 입력)</span>
                <input
                  type="text"
                  value={customTitle}
                  placeholder="예: 신규 입사자 보안·협업 핵심 가이드"
                  onChange={(e) => setCustomTitle(e.target.value)}
                />
              </label>

              <button
                type="submit"
                className="btn btn-primary"
                disabled={generating}
              >
                {generating ? "모의 AI 초안 생성 중..." : "모의 AI 초안 생성"}
              </button>
            </form>
          </section>

          <section className="card">
            <div className="card-header">
              <h2>교육 콘텐츠 목록 · 검수 및 게시 관리</h2>
              <Link className="btn btn-secondary btn-sm" to="/admin/journey">
                여정 편집기로 이동 →
              </Link>
            </div>
            <ul className="content-card-list">
              {state.contents.map((c) => {
                const isPreviewOpen = previewId === c.id;
                return (
                  <li key={c.id} className="sub-panel">
                    <div className="mission-item-badges">
                      <span className="pill pill-muted">유형 {c.kind}</span>
                      {c.ojtCode && (
                        <span className="pill pill-accent">{c.ojtCode}</span>
                      )}
                      {c.generatedByMockAi && (
                        <span className="pill pill-info">모의 AI 생성</span>
                      )}
                      <span
                        className={`pill ${
                          c.status === "published"
                            ? "pill-success"
                            : c.status === "approved"
                              ? "pill-brand"
                              : "pill-warn"
                        }`}
                      >
                        {contentStatusLabel(c.status)}
                      </span>
                    </div>
                    <strong>{c.title}</strong>
                    <p className="muted" style={{ margin: "6px 0" }}>
                      출처: {c.sourceTitle} · v{c.version} · 문항{" "}
                      {c.steps.length}단계
                    </p>

                    {editingId === c.id ? (
                      <div className="form-stack" style={{ marginTop: 8 }}>
                        <input
                          type="text"
                          value={editTitle}
                          onChange={(e) => setEditTitle(e.target.value)}
                        />
                        <textarea
                          rows={3}
                          value={editSummary}
                          onChange={(e) => setEditSummary(e.target.value)}
                        />
                        <div className="hero-actions">
                          <button
                            type="button"
                            className="btn btn-primary btn-sm"
                            onClick={() => {
                              const res = updateDraftSummary(
                                c.id,
                                editTitle,
                                editSummary,
                              );
                              if (res.ok) setEditingId(null);
                            }}
                          >
                            수정 저장
                          </button>
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            onClick={() => setEditingId(null)}
                          >
                            취소
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="hero-actions" style={{ marginTop: 8 }}>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() =>
                            setPreviewId(isPreviewOpen ? null : c.id)
                          }
                        >
                          {isPreviewOpen
                            ? "미리보기 접기"
                            : "생성 내용 미리보기"}
                        </button>
                        {c.status === "draft" && (
                          <>
                            <button
                              type="button"
                              className="btn btn-secondary btn-sm"
                              onClick={() => {
                                setEditingId(c.id);
                                setEditTitle(c.title);
                                setEditSummary(c.summaryCards.join("\n"));
                              }}
                            >
                              초안 편집
                            </button>
                            <button
                              type="button"
                              className="btn btn-primary btn-sm"
                              onClick={() => approveContent(c.id)}
                            >
                              기업 승인
                            </button>
                          </>
                        )}
                        {c.status === "approved" && (
                          <button
                            type="button"
                            className="btn btn-primary btn-sm"
                            onClick={() => publishContent(c.id)}
                          >
                            별도 게시 (여정 연결 허용)
                          </button>
                        )}
                      </div>
                    )}

                    {isPreviewOpen && (
                      <div
                        className="ai-preview-box"
                        aria-label={`${c.title} 미리보기`}
                      >
                        <p className="ai-preview-title">
                          요약 카드 ({c.summaryCards.length}개)
                        </p>
                        <ul className="ai-preview-list">
                          {c.summaryCards.map((card, idx) => (
                            <li key={idx}>{card}</li>
                          ))}
                        </ul>
                        <p
                          className="ai-preview-title"
                          style={{ marginTop: 10 }}
                        >
                          생성된 학습 시나리오 ({c.steps.length}단계)
                        </p>
                        {c.steps.map((st, idx) => (
                          <div key={st.id} className="ai-preview-step">
                            <strong>
                              Q{idx + 1}. {st.prompt}
                            </strong>
                            <ul className="ai-preview-choices">
                              {st.choices.map((ch) => (
                                <li key={ch.id}>
                                  <span
                                    className={`pill ${ch.correct ? "pill-success" : "pill-muted"}`}
                                  >
                                    {ch.correct ? "권장" : "오답"}
                                  </span>{" "}
                                  {ch.label}
                                </li>
                              ))}
                            </ul>
                            {st.requesterReply && (
                              <p className="muted" style={{ marginTop: 4 }}>
                                {st.requesterReply}
                              </p>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          </section>
        </div>
      ) : (
        <section className="card">
          <div className="card-header">
            <div>
              <h2>공통 OJT 카탈로그 28개 (Phase 1 대상 3개 구분)</h2>
              <p className="muted">
                OJT-01·16·27만 기업 승인·게시본이 있을 때 여정에 배정할 수
                있으며, 나머지 25개는 카탈로그 조회 전용(배정 차단)입니다.
              </p>
            </div>
            <div className="hero-actions">
              <button
                type="button"
                className={`btn btn-sm ${ojtFilter === "all" ? "btn-primary" : "btn-secondary"}`}
                onClick={() => setOjtFilter("all")}
              >
                전체 28개
              </button>
              <button
                type="button"
                className={`btn btn-sm ${ojtFilter === "phase1" ? "btn-primary" : "btn-secondary"}`}
                onClick={() => setOjtFilter("phase1")}
              >
                Phase 1 시뮬레이션 3개
              </button>
              <button
                type="button"
                className={`btn btn-sm ${ojtFilter === "catalog_only" ? "btn-primary" : "btn-secondary"}`}
                onClick={() => setOjtFilter("catalog_only")}
              >
                카탈로그 전용 25개
              </button>
            </div>
          </div>

          <div className="ojt-grid">
            {filteredOjt.map((entry) => (
              <div key={entry.code} className="sub-panel">
                <div className="mission-item-badges">
                  <span className="pill pill-accent">{entry.code}</span>
                  {entry.phase1Target ? (
                    <span className="pill pill-success">
                      Phase 1 배정 가능 (게시됨)
                    </span>
                  ) : (
                    <span className="pill pill-muted">
                      카탈로그 전용 (배정 차단)
                    </span>
                  )}
                </div>
                <strong>{entry.title}</strong>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
