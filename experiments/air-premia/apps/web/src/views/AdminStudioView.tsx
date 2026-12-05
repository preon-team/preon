import { useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import type { ContentKind } from "../demo/contracts";
import { contentStatusLabel } from "../demo/helpers";
import { useDemo } from "../demo/store";
import { adminToday, updateAdminOperations } from "../demo/adminOperations";

export function AdminStudioView() {
  const [params, setParams] = useSearchParams();
  const sourceFilter = params.get("source") ?? "";
  const contentFilter = params.get("content") ?? "";
  const {
    state,
    createAiDraft,
    updateDraftSummary,
    forkContentAsNewDraft,
    approveContent,
    publishContent,
    commitAdminOperations,
  } = useDemo();

  const [sourceId, setSourceId] = useState(state.sources[0]?.id ?? "");
  const [kind, setKind] = useState<ContentKind>("B");
  const [customTitle, setCustomTitle] = useState("");
  const [generating, setGenerating] = useState(false);
  const [reviewFeedback, setReviewFeedback] = useState<{ id: string; text: string } | null>(null);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingVersion, setEditingVersion] = useState<number | undefined>(
    undefined,
  );
  const [editingEditRevision, setEditingEditRevision] = useState<
    number | undefined
  >(undefined);
  const [editTitle, setEditTitle] = useState("");
  const [editSummary, setEditSummary] = useState("");
  const [editConflictNotice, setEditConflictNotice] = useState<string | null>(
    null,
  );
  const [draftStaleConflict, setDraftStaleConflict] = useState(false);
  const [previewId, setPreviewId] = useState<string | null>(null);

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

  // DEMO72-V3-02 & DEMO72-R2-01:
  // - If the edited draft becomes approved/published in another tab, exit edit mode immediately.
  // - If another tab saves a newer editRevision of the same draft (even within the same clock minute),
  //   flag an explicit conflict and require reloading the latest draft before saving.
  useEffect(() => {
    if (!editingId) return;
    const current = state.contents.find((c) => c.id === editingId);
    if (!current) {
      setEditingId(null);
      setEditingVersion(undefined);
      setEditingEditRevision(undefined);
      setDraftStaleConflict(false);
      return;
    }
    if (current.status !== "draft") {
      setEditingId(null);
      setEditingVersion(undefined);
      setEditingEditRevision(undefined);
      setDraftStaleConflict(false);
      setEditConflictNotice(
        `‘${current.title}’이(가) 다른 탭에서 ${contentStatusLabel(current.status)} 상태로 전환되어 초안 편집을 종료했습니다. 게시본을 개정하려면 ‘새 초안 버전 생성’을 사용해 주세요.`,
      );
      return;
    }
    if (
      editingEditRevision !== undefined &&
      current.editRevision !== editingEditRevision
    ) {
      setDraftStaleConflict(true);
      setEditConflictNotice(
        `‘${current.title}’ 초안이 다른 탭에서 먼저 수정되었습니다 (개정 r${editingEditRevision} → r${current.editRevision}). 덮어쓰기를 방지하려면 ‘최신 초안 불러오기’ 후 다시 저장해 주세요.`,
      );
    }
  }, [editingId, editingEditRevision, state.contents]);

  return (
    <div className="biz-stack admin-secondary-flat">
      <section className="biz-page-header">
        <div>
          <h1>교육 콘텐츠 스튜디오</h1>
          <p className="muted">검토하고 게시한 콘텐츠를 온보딩 프로그램에 추가할 수 있어요.</p>
        </div>
        <div className="hero-actions">
          <Link className="btn btn-secondary" to="/admin/ojt">
            OJT 카탈로그 보기
          </Link>
          <Link className="btn btn-primary" to="/admin/journey">
            온보딩 프로그램 열기
          </Link>
        </div>
      </section>

      {editConflictNotice && (
        <div className="toast-banner alert-warn" role="alert">
          <span>{editConflictNotice}</span>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => setEditConflictNotice(null)}
          >
            닫기
          </button>
        </div>
      )}

      <div className="biz-step-strip" aria-label="콘텐츠 게시 절차">
        <span className="biz-step-item">1. 승인 자료 선택</span>
        <span className="biz-step-arrow">→</span>
        <span className="biz-step-item">2. AI 초안 생성·편집</span>
        <span className="biz-step-arrow">→</span>
        <span className="biz-step-item">3. 담당자 승인</span>
        <span className="biz-step-arrow">→</span>
        <span className="biz-step-item">4. 별도 게시·여정 연결</span>
      </div>

      <div className="biz-stack admin-content-workspace">
        <details className="admin-record-details admin-content-create">
          <summary>새 교육 초안 만들기</summary>
          <section className="biz-card">
          <div className="card-header">
            <div>
              <h2>AI 교육 초안 생성</h2>
              <span className="pill pill-info">
                HR 입사 서류·개인정보 출처 자동 차단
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
              <span>승인된 사내 교육자료 선택</span>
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
              <span>학습 방식</span>
              <select
                value={kind}
                onChange={(e) => setKind(e.target.value as ContentKind)}
              >
                <option value="A">핵심 내용 확인</option>
                <option value="B">실무 상황 선택과 피드백</option>
                <option value="C">
                  업무 요청 파악과 회신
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
              {generating ? "AI 초안 생성 중..." : "AI 교육 초안 생성"}
            </button>
          </form>
          </section>
        </details>

        <section className="biz-card admin-content-catalog">
          <header className="admin-flow-heading">
            <h2>콘텐츠 검수와 게시</h2>
            <label className="admin-flow-field">승인된 원본 자료<select value={sourceFilter} onChange={(event) => {
              const next = new URLSearchParams(params); next.delete("content");
              if (event.target.value) next.set("source", event.target.value); else next.delete("source");
              setParams(next);
            }}><option value="">전체 자료</option>{state.sources.map((item) => <option key={item.id} value={item.id}>{item.title}</option>)}</select></label>
            {contentFilter && <Link to="/admin/studio">전체 콘텐츠 보기</Link>}
          </header>
          <ul className="content-card-list">
            {state.contents.filter((item) => (!sourceFilter || item.sourceId === sourceFilter) && (!contentFilter || item.id === contentFilter)).map((c) => {
              const programs = state.programs.filter((program) => program.draftActivities.some((activity) => activity.contentId === c.id));
              const activeVersions = state.publishedJourneys.filter((journey) => journey.activities.some((activity) => activity.contentId === c.id) &&
                state.hires.some((hire) => hire.assignedJourneyVersion === journey.version));
              const review = state.adminOperations?.contentReviews?.[c.id];
              const isPreviewOpen = previewId === c.id;
              const isEditingThisDraft =
                editingId === c.id && c.status === "draft";
              return (
                <li key={c.id} className="sub-panel">
                  <details className="admin-content-row" open={contentFilter === c.id || isEditingThisDraft || isPreviewOpen ? true : undefined}>
                    <summary>
                      <strong>{c.title}</strong>
                      <span>{contentStatusLabel(c.status)} · v{c.version}</span>
                      <span>{c.sourceTitle}</span>
                      <span>{review?.nextReview || "검토일 미지정"}</span>
                    </summary>
                  <div className="mission-item-badges">
                    <span className="pill pill-muted">{{ A: "핵심 내용 확인", B: "상황 선택과 피드백", C: "업무 요청과 회신" }[c.kind]}</span>
                    {c.ojtCode && (
                      <span className="pill pill-accent">{c.ojtCode}</span>
                    )}
                    {c.generatedByMockAi && (
                      <span className="pill pill-info">AI 초안</span>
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
                  <p className="muted" style={{ margin: "6px 0" }}>
                    출처: <Link to={"/admin/studio?" + new URLSearchParams({ source: c.sourceId })}>{c.sourceTitle}</Link> · v{c.version} · {c.steps.length}단계
                  </p>
                  <p className="muted">
                    연결 프로그램 {programs.length ? programs.map((program) => program.name).join(", ") : "없음"}
                    {" · 배정 중인 버전 "}{activeVersions.length ? activeVersions.map((version) => "v" + version.version).join(", ") : "없음"}
                    {" · 최근 변경 "}{c.updatedAt || "기록 없음"}
                  </p>
                  <details className="admin-record-details">
                    <summary>{review?.owner ? "자료 담당 · " + review.owner : "자료 담당자 지정"}
                      {review?.nextReview && review.nextReview < adminToday() ? " · 재검토 기한 지남" : ""}
                    </summary>
                    {review?.reviewedAt && <p>최근 검토 {review.reviewedAt}</p>}
                    <form className="admin-content-review-form" onSubmit={async (event) => {
                      event.preventDefault();
                      const data = new FormData(event.currentTarget);
                      const owner = String(data.get("owner") ?? "").trim();
                      const nextReview = String(data.get("nextReview") ?? "");
                      if (!owner) { setReviewFeedback({ id: c.id, text: "자료 담당자를 입력해 주세요." }); return; }
                      const result = await commitAdminOperations((current) => updateAdminOperations(current, {
                        contentReviews: { ...current.adminOperations?.contentReviews, [c.id]: { owner, nextReview, reviewedAt: adminToday() } },
                      }, "교육 자료 검토", c.title + " · " + owner, { href: "/admin/studio" }));
                      setReviewFeedback({ id: c.id, text: result.message });
                    }}>
                      <label className="field">자료 담당<input name="owner" defaultValue={review?.owner ?? ""} required /></label>
                      <label className="field">다음 검토일<input name="nextReview" type="date" defaultValue={review?.nextReview ?? ""} /></label>
                      <button className="v4-btn" type="submit">검토 완료 기록</button>
                    </form>
                    {reviewFeedback?.id === c.id && <p role="status">{reviewFeedback.text}</p>}
                  </details>

                  {isEditingThisDraft ? (
                    <div className="form-stack" style={{ marginTop: 8 }}>
                      {draftStaleConflict && (
                        <div className="alert-banner alert-warn" role="alert">
                          다른 탭에서 이 초안이 먼저 수정되었습니다(최신 개정 r
                          {c.editRevision}). 최신 내용을 불러온 뒤 다시 편집해
                          주세요.
                        </div>
                      )}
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
                          onClick={async () => {
                            const res = await updateDraftSummary(
                              c.id,
                              editTitle,
                              editSummary,
                              editingVersion,
                              editingEditRevision,
                            );
                            if (res.ok) {
                              setEditingId(null);
                              setEditingVersion(undefined);
                              setEditingEditRevision(undefined);
                              setDraftStaleConflict(false);
                              setEditConflictNotice(null);
                            } else {
                              setEditConflictNotice(res.message);
                            }
                          }}
                        >
                          수정 저장
                        </button>
                        {draftStaleConflict && (
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            onClick={() => {
                              setEditTitle(c.title);
                              setEditSummary(c.summaryCards.join("\n"));
                              setEditingVersion(c.version);
                              setEditingEditRevision(c.editRevision);
                              setDraftStaleConflict(false);
                              setEditConflictNotice(null);
                            }}
                          >
                            최신 초안 불러오기
                          </button>
                        )}
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() => {
                            setEditingId(null);
                            setEditingVersion(undefined);
                            setEditingEditRevision(undefined);
                            setDraftStaleConflict(false);
                          }}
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
                        {isPreviewOpen ? "미리보기 접기" : "생성 내용 미리보기"}
                      </button>
                      {c.status === "draft" && (
                        <>
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            onClick={() => {
                              setEditConflictNotice(null);
                              setDraftStaleConflict(false);
                              setEditingId(c.id);
                              setEditingVersion(c.version);
                              setEditingEditRevision(c.editRevision);
                              setEditTitle(c.title);
                              setEditSummary(c.summaryCards.join("\n"));
                            }}
                          >
                            초안 편집
                          </button>
                          <button
                            type="button"
                            className="btn btn-primary btn-sm"
                            onClick={() => void approveContent(c.id)}
                          >
                            기업 승인
                          </button>
                        </>
                      )}
                      {c.status === "approved" && (
                        <button
                          type="button"
                          className="btn btn-primary btn-sm"
                          onClick={() => void publishContent(c.id)}
                        >
                          별도 게시 (여정 연결 허용)
                        </button>
                      )}
                      {c.status === "published" && (
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() => void forkContentAsNewDraft(c.id)}
                        >
                          새 초안 버전 생성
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
                      <p className="ai-preview-title" style={{ marginTop: 10 }}>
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
                  </details>
                </li>
              );
            })}
          </ul>
        </section>
      </div>
    </div>
  );
}
