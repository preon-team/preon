import { Link } from "react-router-dom";
import { GuideCharacter } from "../components/GuideCharacter";
import { IconArrowRight, IconCheck, IconOffice } from "../components/Icons";
import {
  currentStageLabel,
  isHireAssigned,
  nextRecommendedActivity,
  reviewStatusLabel,
  summarizeProgress,
  zoneLabel,
} from "../demo/helpers";
import { SPACE_ROOMS } from "../demo/spaceMap";
import { useDemo } from "../demo/store";

export function EmployeeHomeView() {
  const { state, activeHire } = useDemo();
  const assigned = isHireAssigned(activeHire);
  const prog = summarizeProgress(activeHire);
  const nextAct = nextRecommendedActivity(activeHire);
  const stage = currentStageLabel(activeHire);

  const hireDocs = state.documents.filter((d) => d.hireId === activeHire.id);
  const actionDocs = hireDocs.filter(
    (d) =>
      d.reviewStatus === "not_submitted" ||
      d.reviewStatus === "scan_failed" ||
      d.reviewStatus === "changes_requested",
  );
  const openChecklist = activeHire.checklist.filter((c) => !c.completed);

  const ringRadius = 42;
  const ringCirc = 2 * Math.PI * ringRadius;
  const ringOffset = ringCirc - (prog.percent / 100) * ringCirc;

  return (
    <div className="em-stack">
      <section className="em-welcome-hero">
        <div className="em-welcome-copy">
          <div className="em-stage-row">
            <span className="pill pill-em-stage">{stage}</span>
            <span className="em-date-chip">
              입사 예정일 {activeHire.startDate}
            </span>
          </div>
          <h1>
            안녕하세요, {activeHire.name} 님!
            <br />
            {state.companyName}에서의 첫걸음을 응원해요
          </h1>
          <p className="em-hero-sub">
            {!activeHire.offerAccepted
              ? "입사 제안을 확인하고 필수 준비 항목을 하나씩 진행해 보세요."
              : !assigned
                ? "맞춤 온보딩 여정이 곧 배정됩니다. 입사 전 준비를 먼저 확인해 보세요."
                : nextAct
                  ? `지금 이어서 할 활동은 ‘${nextAct.title}’예요. 편한 속도로 하나씩 완료해 보세요.`
                  : "배정된 필수·선택 온보딩 활동을 모두 완주하셨어요!"}
          </p>
          <div className="hero-actions" style={{ marginTop: 18 }}>
            {!activeHire.offerAccepted ? (
              <Link className="btn btn-primary" to="/employee/preboarding">
                입사 제안 확인하기 <IconArrowRight size={16} />
              </Link>
            ) : nextAct ? (
              <Link
                className="btn btn-primary"
                to={`/employee/learn/${nextAct.id}?channel=journey`}
              >
                이어서 진행하기 <IconArrowRight size={16} />
              </Link>
            ) : (
              <Link className="btn btn-primary" to="/employee/journey">
                완료한 여정 보기 <IconArrowRight size={16} />
              </Link>
            )}
            {activeHire.spaceEnabled && assigned && (
              <Link className="btn btn-secondary" to="/employee/space">
                <IconOffice size={16} /> 2.5D 가상 오피스 탐험
              </Link>
            )}
          </div>
        </div>

        <div className="em-progress-widget" aria-label="전체 온보딩 진행률">
          <svg
            width="112"
            height="112"
            viewBox="0 0 112 112"
            className="em-ring-svg"
          >
            <circle
              cx="56"
              cy="56"
              r={ringRadius}
              fill="none"
              stroke="rgba(15, 118, 110, 0.14)"
              strokeWidth="10"
            />
            <circle
              cx="56"
              cy="56"
              r={ringRadius}
              fill="none"
              stroke="#0F766E"
              strokeWidth="10"
              strokeLinecap="round"
              strokeDasharray={ringCirc}
              strokeDashoffset={ringOffset}
              transform="rotate(-90 56 56)"
              className="em-ring-progress"
            />
            <text x="56" y="53" textAnchor="middle" className="em-ring-value">
              {prog.percent}%
            </text>
            <text x="56" y="70" textAnchor="middle" className="em-ring-label">
              필수 진도
            </text>
          </svg>
          <div className="em-ring-caption">
            <strong>
              {prog.completedRequiredCount} / {prog.requiredCount} 필수 완료
            </strong>
            <span>
              오피스 탐험 {activeHire.discoveredSpaces.length}/
              {SPACE_ROOMS.length}곳
            </span>
          </div>
        </div>
      </section>

      <div className="em-home-grid">
        <section className="em-card">
          <div className="card-header">
            <div>
              <h2>오늘 해야 할 일</h2>
              <p className="muted">
                입사 전 준비와 필수 온보딩 중 지금 바로 처리할 수 있는
                항목이에요.
              </p>
            </div>
            <Link className="em-text-link" to="/employee/preboarding">
              전체 준비 보기 →
            </Link>
          </div>

          <ul className="em-todo-list">
            {!activeHire.offerAccepted && (
              <li className="em-todo-item em-todo-highlight">
                <div>
                  <span className="pill pill-warn">우선 확인</span>
                  <strong>입사 제안 확인 및 수락</strong>
                  <p className="muted">
                    {state.companyName} {activeHire.department} 입사 제안을
                    확인해 주세요.
                  </p>
                </div>
                <Link
                  className="btn btn-primary btn-sm"
                  to="/employee/preboarding"
                >
                  확인하기
                </Link>
              </li>
            )}

            {actionDocs.map((doc) => (
              <li key={doc.id} className="em-todo-item">
                <div>
                  <span
                    className={`pill ${
                      doc.reviewStatus === "scan_failed" ||
                      doc.reviewStatus === "changes_requested"
                        ? "pill-warn"
                        : "pill-info"
                    }`}
                  >
                    서류 · {reviewStatusLabel(doc.reviewStatus)}
                  </span>
                  <strong>{doc.title} 제출</strong>
                  <p className="muted">기한: {doc.dueLabel}</p>
                </div>
                <Link
                  className="btn btn-secondary btn-sm"
                  to="/employee/preboarding"
                >
                  제출하기
                </Link>
              </li>
            ))}

            {nextAct && (
              <li className="em-todo-item">
                <div>
                  <span className="pill pill-brand">
                    {nextAct.required ? "필수 학습" : "선택 학습"}
                  </span>
                  <strong>{nextAct.title}</strong>
                  <p className="muted">
                    연결 공간: {zoneLabel(nextAct.zoneId)}
                  </p>
                </div>
                <Link
                  className="btn btn-primary btn-sm"
                  to={`/employee/learn/${nextAct.id}?channel=journey`}
                >
                  시작하기
                </Link>
              </li>
            )}

            {openChecklist.slice(0, 2).map((item) => (
              <li key={item.id} className="em-todo-item">
                <div>
                  <span className="pill pill-muted">입사 준비</span>
                  <strong>{item.label}</strong>
                  <p className="muted">
                    {item.kind === "external_contract"
                      ? item.contractVisited
                        ? "링크 확인 완료 · HR 최종 체결 확인 대기"
                        : "외부 전자계약 링크 확인 필요"
                      : "입사 전 미리 준비하면 좋아요"}
                  </p>
                </div>
                <Link
                  className="btn btn-secondary btn-sm"
                  to="/employee/preboarding"
                >
                  이동
                </Link>
              </li>
            ))}

            {activeHire.offerAccepted &&
              actionDocs.length === 0 &&
              !nextAct &&
              openChecklist.length === 0 && (
                <li className="em-empty-done">
                  <IconCheck size={18} />
                  <span>오늘 처리해야 할 항목을 모두 마쳤어요!</span>
                </li>
              )}
          </ul>
        </section>

        <div className="em-side-column">
          <section className="em-card em-guide-spotlight">
            <div className="em-guide-spot-head">
              <GuideCharacter
                mood={nextAct ? "guiding" : "celebrating"}
                size={52}
              />
              <div>
                <span className="pill pill-info">Guide 추천</span>
                <h3>
                  {nextAct
                    ? "다음 활동을 함께 시작해 볼까요?"
                    : "멋지게 완주하셨어요!"}
                </h3>
              </div>
            </div>
            <p className="muted">
              {nextAct
                ? `‘${nextAct.title}’은(는) ${zoneLabel(nextAct.zoneId)}와 연결된 활동이에요. 일반 화면에서 바로 시작하거나 2.5D 오피스를 직접 걸어가며 체험할 수 있어요.`
                : "배정된 필수 활동을 모두 마쳤습니다. 가상 오피스 휴게 라운지나 HR 오피스에서 회사 정보를 더 둘러보세요."}
            </p>
            <div className="hero-actions" style={{ marginTop: 12 }}>
              {nextAct && (
                <Link
                  className="btn btn-primary btn-sm"
                  to={`/employee/learn/${nextAct.id}?channel=journey`}
                >
                  바로 학습하기
                </Link>
              )}
              {activeHire.spaceEnabled && assigned && (
                <Link className="btn btn-secondary btn-sm" to="/employee/space">
                  오피스에서 이동하기
                </Link>
              )}
            </div>
          </section>

          <section className="em-card">
            <h3>소속 팀 & 회사 요약</h3>
            <dl className="em-info-dl">
              <div>
                <dt>소속 회사</dt>
                <dd>{state.companyName}</dd>
              </div>
              <div>
                <dt>부서 · 직무</dt>
                <dd>
                  {activeHire.department} · {activeHire.roleTitle}
                </dd>
              </div>
              <div>
                <dt>입사일</dt>
                <dd>{activeHire.startDate}</dd>
              </div>
              <div>
                <dt>온보딩 담당자</dt>
                <dd>{activeHire.hrContactName}</dd>
              </div>
            </dl>
          </section>
        </div>
      </div>

      {activeHire.spaceEnabled && assigned && (
        <section className="em-space-promo">
          <div>
            <span className="pill pill-success">2.5D 인터랙티브 오피스</span>
            <h2>{state.companyName} 가상 오피스를 미리 걸어보세요</h2>
            <p className="muted">
              웰컴 로비, HR 오피스, 소속팀 공간, 프로젝트룸, 휴게 라운지까지
              입사 전에 직접 탐색하고 Guide와 함께 온보딩 미션을 수행할 수
              있어요.
            </p>
          </div>
          <Link className="btn btn-primary" to="/employee/space">
            가상 오피스 입장하기 <IconArrowRight size={16} />
          </Link>
        </section>
      )}
    </div>
  );
}
