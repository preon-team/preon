import { arrivalSource, hireReadiness } from "../demo/adminReadiness";
import { AdminHireRouting } from "../components/AdminHireRouting";
import { adminAssignmentJourney, adminSite, defaultAdminProfile } from "../demo/adminOperations";
import { AdminHireReadiness, workflowHref } from "../components/AdminWorkflow";
import { AdminPopover } from "../components/AdminPopover";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import type { ZoneId } from "../demo/contracts";
import type { CsvImportRowInput } from "../demo/engine";
import {
  AUDITORIUM_SEAT_CAPACITY,
  isHireAssigned,
  reviewStatusLabel,
  stageLabel,
  summarizeCohort,
  summarizeProgress,
  zoneLabel,
} from "../demo/helpers";
import { useDemo } from "../demo/store";

const SAMPLE_CSV_TEXT = `이름,직무,부서,입사예정일
정다은,운항관리 담당자,운영센터(OCC),2026-12-08
한도윤,여객서비스 담당자,공항 여객서비스,2026-12-08
오지민,화물사업 운영 담당자,화물사업,2026-12-08`;

function parseCsvRows(text: string): CsvImportRowInput[] {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length === 0) return [];
  const startIdx = lines[0]!.includes("이름") ? 1 : 0;
  return lines.slice(startIdx).map((line) => {
    const cols = line.split(",").map((c) => c.trim());
    return {
      name: cols[0] ?? "",
      roleTitle: cols[1] ?? "신규 입사자",
      department: cols[2] ?? "공항 여객서비스",
      startDate: cols[3] ?? "2026-12-08",
    };
  });
}

export function AdminHiresView() {
  const {
    state,
    activeHire,
    setActiveHire,
    registerSyntheticHire,
    assignJourneyToHire,
    setHireSpaceEnabled,
    confirmExternalContractByHr,
    createCohort,
    updateCohort,
    addHiresToCohort,
    setCohortRoleAddon,
    bulkImportHiresCsv,
    bulkAssignCohortProgram,
  } = useDemo();

  const [params, setParams] = useSearchParams();
  const requestedHire = params.get("hire");
  const navigate = useNavigate();
  const adminReturn = (useLocation().state as { adminReturn?: { search: string; scroll: number } } | null)?.adminReturn;
  const [assignmentReviewOpen, setAssignmentReviewOpen] = useState(params.get("task") === "assignment");
  const [savingAssignment, setSavingAssignment] = useState(false);
  const [assignmentError, setAssignmentError] = useState("");
  const latestPublishedVersion = state.publishedJourneys[0]?.version ?? 1;

  const [selectedCohortId, setSelectedCohortId] = useState<string>(
    state.cohorts.find((group) => requestedHire && group.hireIds.includes(requestedHire))?.id ?? params.get("cohort") ?? state.cohorts[0]?.id ?? "",
  );
  const [activeTab, setActiveTab] = useState<"overview" | "hires" | "assign">(
    "overview",
  );
  const [searchQuery, setSearchQuery] = useState("");
  const [deptFilter, setDeptFilter] = useState("all");
  const [assignStatusFilter, setAssignStatusFilter] = useState<
    "all" | "assigned" | "unassigned"
  >("all");
  const [selectedHireIds, setSelectedHireIds] = useState<string[]>([]);
  const [detailHireId, setDetailHireId] = useState<string | null>(null);
  const shownHireId = requestedHire ?? detailHireId;
  useEffect(() => {
    setAssignmentReviewOpen(params.get("task") === "assignment");
    setAssignmentError("");
  }, [requestedHire, params]);

  // Bulk assignment controls
  const [assignVersion, setAssignVersion] = useState<number>(
    latestPublishedVersion,
  );
  const [assignSpace, setAssignSpace] = useState<boolean>(true);
  const [includeRoleAddons, setIncludeRoleAddons] = useState<boolean>(true);
  const [assignModalOpen, setAssignModalOpen] = useState(false);

  // Create/Edit cohort modal
  const [cohortModal, setCohortModal] = useState<"create" | "edit" | null>(
    null,
  );
  const [cohortNameInput, setCohortNameInput] = useState("");
  const [cohortDateInput, setCohortDateInput] = useState("2026-12-15");
  const [cohortProgInput, setCohortProgInput] = useState(state.activeProgramId);
  const [cohortStatusInput, setCohortStatusInput] = useState<
    "active" | "completed"
  >("active");
  const [cohortInitHireIds, setCohortInitHireIds] = useState<string[]>([]);

  // CSV Bulk Import modal
  const [csvModalOpen, setCsvModalOpen] = useState(false);
  const [csvText, setCsvText] = useState(SAMPLE_CSV_TEXT);

  // Single Hire Register modal
  const [singleModalOpen, setSingleModalOpen] = useState(false);
  const [newName, setNewName] = useState("");
  const [newRole, setNewRole] = useState("운항관리 담당자");
  const [newDept, setNewDept] = useState("운영센터(OCC)");
  const [newJourneyMode, setNewJourneyMode] = useState<string>("unassigned");
  const [newSpaceEnabled, setNewSpaceEnabled] = useState(true);

  // Add Existing Hire to Cohort modal
  const [addExistingOpen, setAddExistingOpen] = useState(false);
  const [existingPickIds, setExistingPickIds] = useState<string[]>([]);

  // Role Addon modal
  const [addonDept, setAddonDept] = useState<string | null>(null);
  const [addonContentId, setAddonContentId] = useState<string>("");
  const [addonTitle, setAddonTitle] = useState<string>("");
  const [addonZone, setAddonZone] = useState<ZoneId>("team-library");

  useEffect(() => {
    if (!state.cohorts.some((c) => c.id === selectedCohortId)) {
      setSelectedCohortId(state.cohorts[0]?.id ?? "");
    }
  }, [selectedCohortId, state.cohorts]);

  useEffect(() => {
    setAssignVersion(latestPublishedVersion);
  }, [latestPublishedVersion]);

  const activeCohort =
    state.cohorts.find((c) => c.id === selectedCohortId) ?? state.cohorts[0];

  const cohortSummary = useMemo(
    () =>
      activeCohort
        ? summarizeCohort(activeCohort, state.hires)
        : {
            members: state.hires,
            total: state.hires.length,
            assignedCount: state.hires.filter(isHireAssigned).length,
            pendingCount: state.hires.filter((h) => !isHireAssigned(h)).length,
            assignmentRate: state.hires.length
              ? Math.round(
                  (state.hires.filter(isHireAssigned).length /
                    state.hires.length) *
                    100,
                )
              : 0,
            avgProgress: 0,
            departments: [],
            versionBreakdown: [],
            exceedsAuditoriumCapacity: false,
            recommendedSessionsCount: 1,
          },
    [activeCohort, state.hires],
  );

  const cohortProgram = useMemo(
    () =>
      activeCohort
        ? (state.programs.find((p) => p.id === activeCohort.programId) ??
          state.programs[0])
        : state.programs[0],
    [activeCohort, state.programs],
  );

  const publishedContents = useMemo(
    () => state.contents.filter((c) => c.status === "published"),
    [state.contents],
  );

  const allDepartments = useMemo(() => {
    const set = new Set<string>(cohortSummary.members.map((h) => h.department));
    return [...set];
  }, [cohortSummary.members]);

  const filteredMembers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return cohortSummary.members.filter((h) => {
      if (deptFilter !== "all" && h.department !== deptFilter) return false;
      if (assignStatusFilter === "assigned" && !isHireAssigned(h)) return false;
      if (assignStatusFilter === "unassigned" && isHireAssigned(h))
        return false;
      if (!q) return true;
      return (
        h.name.toLowerCase().includes(q) ||
        h.department.toLowerCase().includes(q) ||
        h.roleTitle.toLowerCase().includes(q) ||
        h.code.toLowerCase().includes(q)
      );
    });
  }, [assignStatusFilter, cohortSummary.members, deptFilter, searchQuery]);

  // Pre-assignment impact calculation
  const targetAssignIds = useMemo(() => {
    if (selectedHireIds.length > 0) return selectedHireIds;
    return cohortSummary.members.map((h) => h.id);
  }, [cohortSummary.members, selectedHireIds]);

  const impactPreview = useMemo(() => {
    const eligible = targetAssignIds
      .map((id) => state.hires.find((h) => h.id === id))
      .filter((h): h is NonNullable<typeof h> =>
        Boolean(h && !isHireAssigned(h)),
      );
    const skipped = targetAssignIds
      .map((id) => state.hires.find((h) => h.id === id))
      .filter((h): h is NonNullable<typeof h> =>
        Boolean(h && isHireAssigned(h)),
      );
    return { eligible, skipped };
  }, [state.hires, targetAssignIds]);

  const [editingCsvRow, setEditingCsvRow] = useState<number | null>(null);

  function fixCsvRow(index: number, field: keyof CsvImportRowInput, value: string) {
    setEditingCsvRow(index);
    const rows = parseCsvRows(csvText).map((row, i) => i === index ? { ...row, [field]: value.replaceAll(",", " ").replaceAll("\n", " ") } : row);
    setCsvText("이름,직무,부서,입사예정일\n" + rows.map((row) => [row.name, row.roleTitle, row.department, row.startDate].join(",")).join("\n"));
  }

  // CSV preview validation
  const csvPreview = useMemo(() => {
    const rows = parseCsvRows(csvText);
    const existingKeys = new Set(
      state.hires.map((h) => `${h.name.trim()}::${h.department.trim()}`),
    );
    const seen = new Set<string>();
    return rows.map((row, idx) => {
      const key = `${row.name.trim()}::${row.department.trim()}`;
      if (!row.name.trim()) {
        return { row, idx, status: "error" as const, reason: "이름 누락" };
      }
      if (existingKeys.has(key) || seen.has(key)) {
        return {
          row,
          idx,
          status: "duplicate" as const,
          reason: "동일 부서 중복",
        };
      }
      seen.add(key);
      return { row, idx, status: "valid" as const, reason: "등록 가능" };
    });
  }, [csvText, state.hires]);

  const detailHire =
    (shownHireId
      ? state.hires.find((h) => h.id === shownHireId)
      : undefined) ?? null;

  const hiresOutsideCohort = useMemo(() => {
    if (!activeCohort) return [];
    const inSet = new Set(activeCohort.hireIds);
    return state.hires.filter((h) => !inSet.has(h.id));
  }, [activeCohort, state.hires]);

  const individualCohort = detailHire && (
    (activeCohort?.hireIds.includes(detailHire.id) ? activeCohort : undefined) ??
    state.cohorts.find((cohort) => cohort.hireIds.includes(detailHire.id)));
  const individualJourney = adminAssignmentJourney(state, individualCohort);
  const individualProgram = state.programs.find((program) => program.id === individualJourney?.programId)?.name ??
    individualJourney?.title;
  const actionableDocuments = state.documents.filter((doc) => doc.hireId === detailHire?.id &&
    (doc.reviewStatus === "pending_review" || doc.reviewStatus === "scan_failed" ||
      doc.reviewStatus === "changes_requested" || (doc.required && doc.reviewStatus === "not_submitted")));

  function closeHireDetail(assignmentMessage?: string) {
    setDetailHireId(null);
    setAssignmentReviewOpen(false);
    setAssignmentError("");
    if (adminReturn) {
      navigate({ pathname: "/admin", search: adminReturn.search ? "?" + adminReturn.search : "" }, {
        replace: true,
        state: { restoreScroll: adminReturn.scroll, assignmentMessage },
      });
    } else if (requestedHire) {
      const next = new URLSearchParams(params);
      next.delete("hire");
      next.delete("task");
      setParams(next, { replace: true });
    }
  }

  async function confirmIndividualAssignment() {
    if (!detailHire || !individualJourney || savingAssignment) return;
    setSavingAssignment(true);
    setAssignmentError("");
    try {
      const result = await assignJourneyToHire(detailHire.id, individualJourney.version, assignSpace);
      if (!result.ok) {
        setAssignmentError(result.message);
      } else if (adminReturn) {
        closeHireDetail(detailHire.name + "님에게 " + individualProgram + "을 배정했어요.");
      } else {
        setAssignmentReviewOpen(false);
      }
    } catch {
      setAssignmentError("배정을 저장하지 못했어요. 잠시 후 다시 시도해 주세요.");
    } finally {
      setSavingAssignment(false);
    }
  }

  function toggleHireSelection(hireId: string) {
    setSelectedHireIds((prev) =>
      prev.includes(hireId)
        ? prev.filter((id) => id !== hireId)
        : [...prev, hireId],
    );
  }

  function openCreateCohortModal() {
    setCohortNameInput("");
    setCohortDateInput("2026-12-15");
    setCohortProgInput(state.activeProgramId);
    setCohortStatusInput("active");
    // Pre-select unassigned hires so user can add them in 1 click
    setCohortInitHireIds(
      state.hires.filter((h) => !isHireAssigned(h)).map((h) => h.id),
    );
    setCohortModal("create");
  }

  function openEditCohortModal() {
    if (!activeCohort) return;
    setCohortNameInput(activeCohort.name);
    setCohortDateInput(activeCohort.startDate);
    setCohortProgInput(activeCohort.programId);
    setCohortStatusInput(activeCohort.status);
    setCohortModal("edit");
  }

  function openAddonModal(department: string) {
    const existing = activeCohort?.roleAddons.find(
      (r) => r.department === department,
    );
    setAddonDept(department);
    setAddonContentId(existing?.extraContentId ?? "");
    setAddonTitle(existing?.extraActivityTitle ?? "");
    setAddonZone(existing?.extraZoneId ?? "team-library");
  }

  return (
    <div className="admin-secondary-flat admin-cohort-flat">
      {/* Header matching Codex cohort.png */}
      <div className="v4-pagehead">
        <div>
          <div className="v4-pagehead-title">
            <h1>{activeCohort?.name ?? "입사자 및 기수 관리"}</h1>
            {activeCohort && (
              <span
                className={`v4-badge ${activeCohort.status === "active" ? "v4-badge-blue" : "v4-badge-green"}`}
              >
                {activeCohort.status === "active"
                  ? "진행 중 기수"
                  : "종료 기수"}
              </span>
            )}
          </div>
          <p className="v4-pagehead-sub">
            입사 예정일 {activeCohort?.startDate ?? "-"} ·{" "}
            {cohortSummary.departments.length}개 부서 · 전체{" "}
            {cohortSummary.total}명 · 평균 필수 진도 {cohortSummary.avgProgress}
            %
          </p>
        </div>

        <div className="v4-actions-bar">
          <Link to="/admin/journey" className="v4-btn">
            프로그램 보기
          </Link>
          <AdminPopover className="admin-hire-add" accessibleLabel="입사자 추가" label="입사자 추가">
            {(close) => <div className="admin-hire-add-actions">
              <button type="button" className="v4-btn" onClick={() => { close(); setSingleModalOpen(true); }}>개별 등록</button>
              <button type="button" className="v4-btn" onClick={() => {
              close();
              setCsvText(SAMPLE_CSV_TEXT);
              setCsvModalOpen(true);
              }}>CSV 일괄 등록</button>
              {!!hiresOutsideCohort.length && activeCohort && <button type="button" className="v4-btn" onClick={() => {
                close(); setExistingPickIds([]); setAddExistingOpen(true);
              }}>기존 입사자 추가 ({hiresOutsideCohort.length})</button>}
            </div>}
          </AdminPopover>
          <button
            type="button"
            className="v4-btn v4-btn-primary"
            onClick={() => setAssignModalOpen(true)}
          >
            기수 배정 검토
          </button>
        </div>
      </div>

      {/* Main Split: Left Cohort Rail + Right Cohort Workspace */}
      <div className="v4-cohort-layout">
        {/* LEFT COHORT RAIL */}
        <aside className="admin-cohort-rail" aria-label="입사 기수 목록">
          <header className="v4-panelhead">
            <div>
              <h2>기수 목록</h2>
            </div>
            <button
              type="button"
              className="admin-text-action"
              onClick={openCreateCohortModal}
            >
              + 기수 생성
            </button>
          </header>

          <div className="v4-pad">
            <div className="v4-eyebrow" style={{ marginBottom: 6 }}>
              진행 중 기수
            </div>
            {state.cohorts
              .filter((c) => c.status === "active")
              .map((cohort) => {
                const sum = summarizeCohort(cohort, state.hires);
                const isSel = cohort.id === activeCohort?.id;
                return (
                  <button
                    key={cohort.id}
                    type="button"
                    className={`v4-cohort-rail-item ${isSel ? "v4-cohort-rail-active" : ""}`}
                    onClick={() => {
                      setSelectedCohortId(cohort.id);
                      setSelectedHireIds([]);
                    }}
                  >
                    <strong>{cohort.name}</strong>
                    <small>
                      {cohort.startDate} · {sum.total}명 (배정{" "}
                      {sum.assignedCount}
                      /대기 {sum.pendingCount})
                    </small>
                  </button>
                );
              })}

            <div className="v4-eyebrow" style={{ margin: "14px 0 6px" }}>
              종료 기수
            </div>
            {state.cohorts
              .filter((c) => c.status === "completed")
              .map((cohort) => {
                const sum = summarizeCohort(cohort, state.hires);
                const isSel = cohort.id === activeCohort?.id;
                return (
                  <button
                    key={cohort.id}
                    type="button"
                    className={`v4-cohort-rail-item ${isSel ? "v4-cohort-rail-active" : ""}`}
                    onClick={() => {
                      setSelectedCohortId(cohort.id);
                      setSelectedHireIds([]);
                    }}
                  >
                    <strong>{cohort.name}</strong>
                    <small>
                      {cohort.startDate} · {sum.total}명 (평균 진도{" "}
                      {sum.avgProgress}%)
                    </small>
                  </button>
                );
              })}

            {activeCohort && (
              <div
                style={{
                  marginTop: 10,
                  display: "flex",
                }}
              >
                <button
                  type="button"
                  className="admin-text-action"
                  onClick={openEditCohortModal}
                >
                  선택 기수 설정 편집
                </button>
              </div>
            )}
          </div>
        </aside>

        {/* RIGHT COHORT CONTENT */}
        <div>
          <dl className="admin-cohort-metrics" aria-label="기수 배정 현황">
            <div><dt>전체 입사자</dt><dd><strong>{cohortSummary.total}</strong>명</dd></div>
            <div><dt>공통 프로그램 배정</dt><dd><strong>{cohortSummary.assignedCount}</strong>명</dd></div>
            <div><dt>배정 대기</dt><dd className={cohortSummary.pendingCount ? "has-pending" : undefined}><strong>{cohortSummary.pendingCount}</strong>명</dd></div>
          </dl>

          <div className="admin-cohort-tabs">
            <div className="v4-seg" role="tablist" aria-label="기수 관리 탭">
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === "overview"}
                className={`v4-seg-btn ${activeTab === "overview" ? "v4-seg-btn-active" : ""}`}
                onClick={() => setActiveTab("overview")}
              >
                기수 개요
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === "hires"}
                className={`v4-seg-btn ${activeTab === "hires" ? "v4-seg-btn-active" : ""}`}
                onClick={() => setActiveTab("hires")}
              >
                입사자 목록 ({cohortSummary.total})
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === "assign"}
                className={`v4-seg-btn ${activeTab === "assign" ? "v4-seg-btn-active" : ""}`}
                onClick={() => setActiveTab("assign")}
              >
                교육 배정 (대기 {cohortSummary.pendingCount})
              </button>
            </div>

            {activeCohort && <Link className="admin-text-action" to={workflowHref + "&view=closeout&cohort=" + encodeURIComponent(activeCohort.id)}>기수 마감 검토 ›</Link>}
          </div>

          {/* TAB 1: 기수 개요 (Matching Codex cohort.png) */}
          {activeTab === "overview" && (
            <div className="v4-ops-grid admin-cohort-overview">
              <section className="admin-cohort-assignment" aria-label="직무별 교육 배정">
                <header className="v4-panelhead">
                  <div>
                    <h2>직무·부서별 교육 배정</h2>
                  </div>

                </header>

                <div className="v4-pad">
                  <div className="admin-cohort-program">
                    <p>공통 프로그램 <strong>{cohortProgram?.name ?? "신규 입사자 표준 온보딩"}</strong></p>
                    <div style={{ fontSize: 12.5, color: "#4b647b" }}>
                      {cohortSummary.versionBreakdown.length > 0
                        ? `현재 배정 버전: ${cohortSummary.versionBreakdown
                            .map(([v, c]) => `v${v} · ${c}명`)
                            .join(" / ")}`
                        : "아직 배정된 입사자가 없습니다."}
                    </div>
                  </div>

                  <div
                    className="table-scroll admin-assignment-table-scroll"
                    role="region"
                    aria-label="부서별 교육 배정 현황"
                    tabIndex={0}
                  >
                    <table className="v4-table admin-assignment-table">
                      <thead>
                        <tr>
                          <th scope="col">부서</th>
                          <th scope="col">전체</th>
                          <th scope="col">배정</th>
                          <th scope="col">대기</th>
                          <th scope="col">직무별 추가 교육</th>
                        </tr>
                      </thead>
                      <tbody>
                        {cohortSummary.departments.length === 0 ? (
                          <tr>
                            <td colSpan={5} className="muted">
                              이 기수에 등록된 입사자가 없습니다.
                            </td>
                          </tr>
                        ) : (
                          cohortSummary.departments.map((dept) => {
                            const addon = activeCohort?.roleAddons.find(
                              (r) => r.department === dept.department,
                            );
                            return (
                              <tr key={dept.department}>
                                <th scope="row">{dept.department}</th>
                                <td>{dept.total}명</td>
                                <td>{dept.assigned}명</td>
                                <td>{dept.pending}명</td>
                                <td>
                                  <button
                                    type="button"
                                    className="admin-text-action admin-assignment-course"
                                    aria-label={dept.department + " 추가 교육 설정"}
                                    onClick={() =>
                                      openAddonModal(dept.department)
                                    }
                                  >
                                    {addon?.extraActivityTitle ??
                                      "추가 교육 설정"} <span aria-hidden="true">›</span>
                                  </button>
                                </td>
                              </tr>
                            );
                          })
                        )}
                      </tbody>
                    </table>
                  </div>

                  <div style={{ marginTop: 16 }}>
                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        fontSize: 13,
                      }}
                    >
                      <span style={{ color: "#586c7d" }}>
                        공통 프로그램 배정률
                      </span>
                      <strong>{cohortSummary.assignmentRate}%</strong>
                    </div>
                    <div className="v4-progress-track">
                      <div
                        className="v4-progress-fill"
                        style={{ width: `${cohortSummary.assignmentRate}%` }}
                      />
                    </div>
                  </div>
                </div>
              </section>

              <aside className="admin-cohort-secondary" aria-label="대강의장 정원">
                <header className="v4-panelhead">
                  <div>
                    <h2>대강의장 정원</h2>
                  </div>
                </header>
                <div className="v4-pad">
                  <div
                    className={`v4-hint-box ${cohortSummary.exceedsAuditoriumCapacity ? "v4-hint-warn" : ""}`}
                  >
                    <strong>
                      지정 좌석 {AUDITORIUM_SEAT_CAPACITY}석
                    </strong>
                    <br />
                    {cohortSummary.exceedsAuditoriumCapacity
                      ? `현재 기수 인원(${cohortSummary.total}명)이 1회차 동시 지정 좌석 정원(${AUDITORIUM_SEAT_CAPACITY}석)을 초과합니다. 동시 진행 회차는 ${cohortSummary.recommendedSessionsCount}개 회차로 분할 운영을 권장합니다.`
                      : `현재 기수 대상은 ${cohortSummary.total}명으로, 가상 교육장 ${AUDITORIUM_SEAT_CAPACITY}석 내에서 중복 없이 지정 좌석을 배정할 수 있습니다. 자기주도형 비동기 온라인 학습은 정원 제한 없이 운영됩니다.`}
                  </div>
                </div>
              </aside>
            </div>
          )}

          {/* TAB 2: 입사자 목록 */}
          {activeTab === "hires" && (
            <section className="v4-panel" aria-label="기수 입사자 목록">
              <header className="v4-panelhead" style={{ flexWrap: "wrap" }}>
                <div>
                  <h2>입사자 ({filteredMembers.length}명)</h2>
                </div>
                <div className="v4-actions-bar">
                  <input
                    type="search"
                    className="v4-input"
                    style={{ width: 200 }}
                    placeholder="이름·부서·사번 검색..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    aria-label="입사자 검색"
                  />
                  <select
                    aria-label="부서 필터"
                    className="v4-select"
                    style={{ width: 160 }}
                    value={deptFilter}
                    onChange={(e) => setDeptFilter(e.target.value)}
                  >
                    <option value="all">전체 부서</option>
                    {allDepartments.map((dep) => (
                      <option key={dep} value={dep}>
                        {dep}
                      </option>
                    ))}
                  </select>
                  <select
                    aria-label="배정 상태 필터"
                    className="v4-select"
                    style={{ width: 130 }}
                    value={assignStatusFilter}
                    onChange={(e) =>
                      setAssignStatusFilter(
                        e.target.value as "all" | "assigned" | "unassigned",
                      )
                    }
                  >
                    <option value="all">전체 상태</option>
                    <option value="assigned">배정 완료</option>
                    <option value="unassigned">배정 대기</option>
                  </select>
                </div>
              </header>

              {selectedHireIds.length > 0 && (
                <div
                  style={{
                    padding: "10px 18px",
                    background: "#eef4ff",
                    borderBottom: "1px solid #c9dcf9",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: 10,
                  }}
                >
                  <strong style={{ fontSize: 13.5, color: "#164e9c" }}>
                    {selectedHireIds.length}명 선택됨
                  </strong>
                  <div className="v4-actions-bar">
                    <button
                      type="button"
                      className="v4-btn v4-btn-compact v4-btn-primary"
                      onClick={() => setAssignModalOpen(true)}
                    >
                      선택 인원 프로그램 일괄 배정
                    </button>
                    <button
                      type="button"
                      className="v4-btn v4-btn-compact"
                      onClick={() => setSelectedHireIds([])}
                    >
                      선택 해제
                    </button>
                  </div>
                </div>
              )}

              <div className="table-scroll">
                <table className="v4-table">
                  <thead>
                    <tr>
                      <th style={{ width: 38 }}>
                        <input
                          type="checkbox"
                          aria-label="현재 목록 전체 선택"
                          checked={
                            filteredMembers.length > 0 &&
                            filteredMembers.every((h) =>
                              selectedHireIds.includes(h.id),
                            )
                          }
                          onChange={(e) =>
                            setSelectedHireIds(
                              e.target.checked
                                ? filteredMembers.map((h) => h.id)
                                : [],
                            )
                          }
                        />
                      </th>
                      <th>입사자</th>
                      <th>부서 · 직무</th>
                      <th>입사일</th>
                      <th>배정 버전</th>
                      <th>필수 진도</th>
                      <th>상세 · 관리</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredMembers.map((hire) => {
                      const assigned = isHireAssigned(hire);
                      const prog = summarizeProgress(hire);
                      const checked = selectedHireIds.includes(hire.id);
                      return (
                        <tr key={hire.id}>
                          <td>
                            <input
                              type="checkbox"
                              aria-label={`${hire.name} 선택`}
                              checked={checked}
                              onChange={() => toggleHireSelection(hire.id)}
                            />
                          </td>
                          <td>
                            <strong>{hire.name}</strong>
                            <div style={{ fontSize: 11.5, color: "#586c7d" }}>
                              {hire.code}
                            </div>
                          </td>
                          <td>
                            {hire.department}
                            <div style={{ fontSize: 11.5, color: "#586c7d" }}>
                              {hire.roleTitle}
                            </div>
                          </td>
                          <td>{hire.startDate}</td>
                          <td>
                            {assigned ? (
                              <span className="v4-badge v4-badge-blue">
                                v{hire.assignedJourneyVersion} 고정
                              </span>
                            ) : (
                              <span className="v4-badge v4-badge-amber">
                                배정 대기
                              </span>
                            )}
                          </td>
                          <td>
                            {assigned ? (
                              <span className="tabular-num">
                                {prog.completedRequired}/{prog.requiredCount} (
                                {prog.percent}%)
                              </span>
                            ) : (
                              <span style={{ color: "#6c7f92" }}>-</span>
                            )}
                          </td>
                          <td>
                            <div style={{ display: "flex", gap: 6 }}>
                              <button
                                type="button"
                                className="v4-btn v4-btn-compact"
                                onClick={() => {
                                  void setActiveHire(hire.id);
                                  setDetailHireId(hire.id);
                                }}
                              >
                                상세 보기
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {/* TAB 3: 교육 배정 */}
          {activeTab === "assign" && (
            <section className="v4-panel" aria-label="기수 프로그램 일괄 배정">
              <header className="v4-panelhead">
                <div>
                  <h2>공통 프로그램 및 직무별 추가 교육 일괄 배정</h2>
                </div>
                <span className="v4-badge v4-badge-blue">
                  기존 배정 유지
                </span>
              </header>

              <div className="v4-pad">
                <div className="v4-form-row-2">
                  <div>
                    <label className="v4-field-label" htmlFor="bulk-ver-sel">
                      배정할 게시 프로그램 버전
                    </label>
                    <select
                      id="bulk-ver-sel"
                      className="v4-select"
                      value={assignVersion}
                      onChange={(e) => setAssignVersion(Number(e.target.value))}
                    >
                      {state.publishedJourneys.map((j) => (
                        <option key={j.version} value={j.version}>
                          v{j.version} · {j.title} (필수{" "}
                          {j.activities.filter((a) => a.required).length}개 /
                          전체 {j.activities.length}개)
                        </option>
                      ))}
                    </select>
                  </div>
                  <div
                    style={{
                      display: "flex",
                      flexDirection: "column",
                      justifyContent: "flex-end",
                      gap: 8,
                    }}
                  >
                    <label
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: 8,
                        fontSize: 13.5,
                      }}
                    >
                      <input
                        type="checkbox"
                        checked={assignSpace}
                        onChange={(e) => setAssignSpace(e.target.checked)}
                      />
                      가상 오피스 및 대강의장 활성화
                    </label>
                    <label
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: 8,
                        fontSize: 13.5,
                      }}
                    >
                      <input
                        type="checkbox"
                        checked={includeRoleAddons}
                        onChange={(e) => setIncludeRoleAddons(e.target.checked)}
                      />
                      부서·직무별 추가 교육 함께 배정
                    </label>
                  </div>
                </div>

                <div
                  style={{
                    marginTop: 16,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    marginBottom: 8,
                  }}
                >
                  <strong style={{ fontSize: 14 }}>
                    배정 대상 사전 영향 분석
                  </strong>
                  <button
                    type="button"
                    className="v4-btn v4-btn-compact"
                    onClick={() =>
                      setSelectedHireIds(
                        cohortSummary.members
                          .filter((h) => !isHireAssigned(h))
                          .map((h) => h.id),
                      )
                    }
                  >
                    미배정 전원 선택 ({cohortSummary.pendingCount}명)
                  </button>
                </div>

                <div className="v4-form-row-2">
                  <div className="v4-hint-box" style={{ marginTop: 0 }}>
                    <strong>
                      신규 배정 적용 대상 ({impactPreview.eligible.length}명)
                    </strong>
                    <div style={{ marginTop: 6 }}>
                      {impactPreview.eligible.length > 0
                        ? impactPreview.eligible
                            .map((h) => `${h.name} (${h.department})`)
                            .join(", ")
                        : "현재 선택 범위 내 미배정 입사자가 없습니다."}
                    </div>
                  </div>
                  <div className="v4-hint-box" style={{ marginTop: 0 }}>
                    <strong>
                      기존 배정 보존 · 자동 제외 ({impactPreview.skipped.length}
                      명)
                    </strong>
                    <div style={{ marginTop: 6 }}>
                      {impactPreview.skipped.length > 0
                        ? impactPreview.skipped
                            .map(
                              (h) =>
                                `${h.name} (v${h.assignedJourneyVersion} 유지)`,
                            )
                            .join(", ")
                        : "제외 대상 없음"}
                    </div>
                  </div>
                </div>

                <div
                  style={{
                    marginTop: 16,
                    display: "flex",
                    justifyContent: "flex-end",
                  }}
                >
                  <button
                    type="button"
                    className="v4-btn v4-btn-primary"
                    disabled={
                      !activeCohort || impactPreview.eligible.length === 0
                    }
                    onClick={async () => {
                      if (!activeCohort) return;
                      await bulkAssignCohortProgram({
                        cohortId: activeCohort.id,
                        hireIds: targetAssignIds,
                        journeyVersion: assignVersion,
                        spaceEnabled: assignSpace,
                        includeRoleAddons,
                      });
                      setSelectedHireIds([]);
                    }}
                  >
                    미배정 {impactPreview.eligible.length}명에게 v
                    {assignVersion} 배정 확정
                  </button>
                </div>
              </div>
            </section>
          )}
        </div>
      </div>

      {/* Individual hire detail opens beside the list. */}
      {detailHire && (
        <div
          className="v4-modal-backdrop admin-hire-drawer"
          role="dialog"
          aria-modal="true"
          aria-label={`${detailHire.name} 상세 현황`}
          onClick={() => { if (!savingAssignment) closeHireDetail(); }}
        >
          <div
            className="v4-modal v4-modal-wide"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="v4-modal-head">
              <div>
                <h2>
                  {detailHire.name} ({detailHire.code})
                </h2>
                <p className="v4-pagehead-sub">
                  {detailHire.department} · {detailHire.roleTitle} · 입사일{" "}
                  {detailHire.startDate} · HR 담당 {detailHire.hrContactName}
                </p>
              </div>
              <button
                type="button"
                className="v4-btn v4-btn-compact v4-btn-quiet"
                onClick={() => closeHireDetail()} disabled={savingAssignment}
                aria-label="닫기"
              >
                ×
              </button>
            </div>

            <section className="admin-readiness-strip" aria-label="첫 출근 전 준비 상태">
              <h3>첫 출근 전 준비 상태</h3>
              <ul>{hireReadiness(state, detailHire).map((item) => <li key={item.label}>
                <span>{item.label}</span>
                {item.href && !item.done && item.label !== "입사 준비"
                  ? <Link to={item.href} state={adminReturn ? { adminReturn } : undefined}>{item.status} ›</Link>
                  : <strong>{item.status}</strong>}
              </li>)}</ul>
              {(() => {
                const arrival = arrivalSource(state, detailHire);
                return <p>첫 출근 장소 · <strong>{arrival.location || "미설정"}</strong> · {
                  arrival.href ? <Link to={arrival.href}>{arrival.source}</Link> : arrival.source}</p>;
              })()}
            </section>
            <AdminHireRouting key={detailHire.id} hire={detailHire} />
            <AdminHireReadiness key={detailHire.id + "-readiness"} hire={detailHire} />
            {individualCohort && <div className="admin-flow-actions">
              <Link className="admin-text-action" to={workflowHref + "&view=closeout&cohort=" + encodeURIComponent(individualCohort.id)}>기수 마감 검토 ›</Link>
            </div>}
            <section className="admin-hire-operations">
              <h3>다음 할 일</h3>
              {actionableDocuments.length > 0 && <ul className="biz-action-queue">
                {actionableDocuments.map((doc) => <li key={doc.id} className="biz-queue-row">
                  <div><strong>{doc.title}</strong> · {reviewStatusLabel(doc.reviewStatus)}</div>
                  <Link className="btn btn-secondary btn-sm" to={"/admin/documents?" +
                    new URLSearchParams({ document: doc.id, status: doc.reviewStatus })}>서류 보기</Link>
                </li>)}
              </ul>}
              {actionableDocuments.length === 0 && <p className="muted">확인할 서류가 없어요.</p>}
            </section>
            {isHireAssigned(detailHire) ? (
              <div
                className="v4-hint-box"
                style={{ marginTop: 0, marginBottom: 14 }}
              >
                <strong>
                  배정된 프로그램 v{detailHire.assignedJourneyVersion}
                </strong>

                <div style={{ marginTop: 8, display: "flex", gap: 8 }}>
                  <button
                    type="button"
                    className="v4-btn v4-btn-compact"
                    onClick={() =>
                      void setHireSpaceEnabled(
                        detailHire.id,
                        !detailHire.spaceEnabled,
                      )
                    }
                  >
                    가상 오피스 {detailHire.spaceEnabled ? "끄기" : "켜기"}
                  </button>
                  <button
                    type="button"
                    className="v4-btn v4-btn-compact"
                    onClick={() => void setActiveHire(detailHire.id)}
                  >
                    입사자 서비스 체험 대상 전환
                    {activeHire.id === detailHire.id ? " (현재 선택됨)" : ""}
                  </button>
                </div>
              </div>
            ) : state.adminOperations?.hires?.[detailHire.id]?.status !== "cancelled" && (
              <div
                className="v4-hint-box"
                style={{ marginTop: 0, marginBottom: 14 }}
              >
                <strong>교육 미배정</strong>
                {!individualJourney ? <p>게시된 교육 프로그램이 없어요.</p> :
                  assignmentReviewOpen ? <div className="admin-workflow-review">
                    <h3>배정 내용 확인</h3>
                    <dl className="admin-workflow-status">
                      <div><dt>대상</dt><dd>{detailHire.name} · {detailHire.department}</dd></div>
                      <div><dt>교육 프로그램</dt><dd>{individualProgram} · v{individualJourney.version}</dd></div>
                      <div><dt>입사일</dt><dd>{detailHire.startDate}</dd></div>
                      <div><dt>가상 오피스</dt><dd>{assignSpace ? "사용" : "미사용"}</dd></div>
                    </dl>
                    {assignmentError && <p role="alert">{assignmentError}</p>}
                    <div className="hero-actions">
                      <button type="button" className="v4-btn" disabled={savingAssignment} onClick={() => { setAssignmentReviewOpen(false); setAssignmentError(""); }}>취소</button>
                      <button type="button" className="v4-btn v4-btn-primary" disabled={savingAssignment} onClick={() => void confirmIndividualAssignment()}>
                        {savingAssignment ? "배정 중…" : "배정 확정"}
                      </button>
                    </div>
                  </div> : <div className="hero-actions">
                    <button type="button" className="v4-btn v4-btn-primary" onClick={() => setAssignmentReviewOpen(true)}>배정 내용 확인</button>
                  </div>}

              </div>
            )}

            <h3 style={{ fontSize: 15, margin: "0 0 8px" }}>
              배정 활동 이수 현황 (
              {summarizeProgress(detailHire).completedRequired}/
              {summarizeProgress(detailHire).requiredCount} 필수 ·{" "}
              {summarizeProgress(detailHire).percent}%)
            </h3>
            {detailHire.assignedActivities.length === 0 ? (
              <p className="muted" style={{ fontSize: 13 }}>
                아직 배정된 활동이 없습니다.
              </p>
            ) : (
              <div className="table-scroll" style={{ marginBottom: 14 }}>
                <table className="v4-table">
                  <thead>
                    <tr>
                      <th>단계</th>
                      <th>활동명</th>
                      <th>구분</th>
                      <th>이수 상태</th>
                    </tr>
                  </thead>
                  <tbody>
                    {detailHire.assignedActivities.map((act) => {
                      const rec = detailHire.completions[act.id];
                      return (
                        <tr key={act.id}>
                          <td>{stageLabel(act.stageId)}</td>
                          <td>
                            <strong>{act.title}</strong>
                          </td>
                          <td>
                            <span className="v4-badge">
                              {act.required ? "필수" : "선택"}
                            </span>
                          </td>
                          <td>
                            {rec ? (
                              <span className="v4-badge v4-badge-green">
                                완료 ({rec.completedAt})
                              </span>
                            ) : (
                              <span className="v4-badge v4-badge-amber">
                                미완료
                              </span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}

            <div className="v4-form-row-2">
              <div className="v4-panel v4-pad">
                <strong style={{ display: "block", marginBottom: 8 }}>
                  입사 준비 · 전자근로계약
                </strong>
                {detailHire.checklist.map((item) => (
                  <div key={item.id} className="v4-list-row">
                    <span>{item.label}</span>
                    <div
                      style={{ display: "flex", gap: 6, alignItems: "center" }}
                    >
                      <span
                        className={`v4-badge ${item.completed ? "v4-badge-green" : "v4-badge-amber"}`}
                      >
                        {item.completed
                          ? "완료"
                          : item.contractVisited
                            ? "HR 확인 대기"
                            : "미완료"}
                      </span>
                      {item.kind === "external_contract" &&
                        !item.hrConfirmed && (
                          <button
                            type="button"
                            className="v4-btn v4-btn-compact"
                            onClick={() =>
                              void confirmExternalContractByHr(
                                detailHire.id,
                                item.id,
                              )
                            }
                          >
                            체결 확인
                          </button>
                        )}
                    </div>
                  </div>
                ))}
              </div>
              <div className="v4-panel v4-pad">
                <strong style={{ display: "block", marginBottom: 8 }}>
                  제출 서류 현황
                </strong>
                {state.documents
                  .filter((d) => d.hireId === detailHire.id)
                  .map((doc) => (
                    <div key={doc.id} className="v4-list-row">
                      <span>{doc.title}</span>
                      <span className="v4-badge">
                        {reviewStatusLabel(doc.reviewStatus)}
                      </span>
                    </div>
                  ))}
              </div>
            </div>

            <div className="v4-modal-foot">
              <button
                type="button"
                className="v4-btn v4-btn-primary"
                onClick={() => closeHireDetail()} disabled={savingAssignment}
              >
                {adminReturn ? "운영 홈으로 돌아가기" : "닫기"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Bulk Assign Pre-Confirmation Modal */}
      {assignModalOpen && activeCohort && (
        <div
          className="v4-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="기수 프로그램 일괄 배정 검토"
          onClick={() => setAssignModalOpen(false)}
        >
          <div className="v4-modal" onClick={(e) => e.stopPropagation()}>
            <div className="v4-modal-head">
              <h2>기수 프로그램 배정 검토</h2>
              <button
                type="button"
                className="v4-btn v4-btn-compact v4-btn-quiet"
                onClick={() => setAssignModalOpen(false)}
                aria-label="닫기"
              >
                ×
              </button>
            </div>
            <p className="v4-pagehead-sub" style={{ marginBottom: 12 }}>
              대상 기수: <strong>{activeCohort.name}</strong> · 기존 배정자는
              현재 버전과 완료 기록을 그대로 유지합니다.
            </p>
            <label className="v4-field-label" htmlFor="modal-assign-ver">
              배정할 게시 프로그램 버전
            </label>
            <select
              id="modal-assign-ver"
              className="v4-select"
              value={assignVersion}
              onChange={(e) => setAssignVersion(Number(e.target.value))}
            >
              {state.publishedJourneys.map((j) => (
                <option key={j.version} value={j.version}>
                  v{j.version} · {j.title} (필수{" "}
                  {j.activities.filter((a) => a.required).length}개)
                </option>
              ))}
            </select>
            <label
              style={{
                display: "flex",
                alignItems: "center",
                gap: 8,
                marginTop: 12,
                fontSize: 13.5,
              }}
            >
              <input
                type="checkbox"
                checked={includeRoleAddons}
                onChange={(e) => setIncludeRoleAddons(e.target.checked)}
              />
              부서별 추가 교육 함께 연결
            </label>
            <div className="v4-hint-box">
              신규 배정 대상: <strong>{impactPreview.eligible.length}명</strong>
              {" · "}기존 배정 보존(중복 배정 제외):{" "}
              <strong>{impactPreview.skipped.length}명</strong>
            </div>
            <div className="v4-modal-foot">
              <button
                type="button"
                className="v4-btn"
                onClick={() => setAssignModalOpen(false)}
              >
                취소
              </button>
              <button
                type="button"
                className="v4-btn v4-btn-primary"
                disabled={impactPreview.eligible.length === 0}
                onClick={async () => {
                  const res = await bulkAssignCohortProgram({
                    cohortId: activeCohort.id,
                    hireIds: targetAssignIds,
                    journeyVersion: assignVersion,
                    spaceEnabled: assignSpace,
                    includeRoleAddons,
                  });
                  if (res.ok) {
                    setSelectedHireIds([]);
                    setAssignModalOpen(false);
                  }
                }}
              >
                배정 확정 ({impactPreview.eligible.length}명)
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Create / Edit Cohort Modal */}
      {cohortModal && (
        <div
          className="v4-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label={cohortModal === "create" ? "신규 기수 생성" : "기수 편집"}
          onClick={() => setCohortModal(null)}
        >
          <div className="v4-modal" onClick={(e) => e.stopPropagation()}>
            <div className="v4-modal-head">
              <h2>
                {cohortModal === "create"
                  ? "신규 입사자 기수 생성"
                  : "기수 정보 수정"}
              </h2>
              <button
                type="button"
                className="v4-btn v4-btn-compact v4-btn-quiet"
                onClick={() => setCohortModal(null)}
                aria-label="닫기"
              >
                ×
              </button>
            </div>

            <label className="v4-field-label" htmlFor="coh-name">
              기수 이름
            </label>
            <input
              id="coh-name"
              className="v4-input"
              placeholder="예: 2027년 1월 신입 공채 1기"
              value={cohortNameInput}
              onChange={(e) => setCohortNameInput(e.target.value)}
            />

            <div className="v4-form-row-2">
              <div>
                <label className="v4-field-label" htmlFor="coh-date">
                  입사 예정일
                </label>
                <input
                  id="coh-date"
                  type="date"
                  className="v4-input"
                  value={cohortDateInput}
                  onChange={(e) => setCohortDateInput(e.target.value)}
                />
              </div>
              <div>
                <label className="v4-field-label" htmlFor="coh-prog">
                  연결 온보딩 프로그램
                </label>
                <select
                  id="coh-prog"
                  className="v4-select"
                  value={cohortProgInput}
                  onChange={(e) => setCohortProgInput(e.target.value)}
                >
                  {state.programs.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {cohortModal === "edit" ? (
              <>
                <label className="v4-field-label" htmlFor="coh-status">
                  기수 운영 상태
                </label>
                <select
                  id="coh-status"
                  className="v4-select"
                  value={cohortStatusInput}
                  onChange={(e) =>
                    setCohortStatusInput(
                      e.target.value as "active" | "completed",
                    )
                  }
                >
                  <option value="active">진행 중</option>
                  <option value="completed">종료됨</option>
                </select>
              </>
            ) : (
              <div style={{ marginTop: 12 }}>
                <div className="v4-field-label">
                  초기 포함할 기존 입사자 선택 (선택 사항)
                </div>
                <div
                  style={{
                    maxHeight: 140,
                    overflowY: "auto",
                    border: "1px solid #dce3eb",
                    borderRadius: 8,
                    padding: 8,
                  }}
                >
                  {state.hires.map((h) => (
                    <label
                      key={h.id}
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: 8,
                        padding: "4px 2px",
                        fontSize: 13,
                      }}
                    >
                      <input
                        type="checkbox"
                        checked={cohortInitHireIds.includes(h.id)}
                        onChange={(e) =>
                          setCohortInitHireIds((prev) =>
                            e.target.checked
                              ? [...prev, h.id]
                              : prev.filter((id) => id !== h.id),
                          )
                        }
                      />
                      <span>
                        {h.name} ({h.department} ·{" "}
                        {isHireAssigned(h)
                          ? `v${h.assignedJourneyVersion}`
                          : "미배정"}
                        )
                      </span>
                    </label>
                  ))}
                </div>
              </div>
            )}

            <div className="v4-modal-foot">
              <button
                type="button"
                className="v4-btn"
                onClick={() => setCohortModal(null)}
              >
                취소
              </button>
              <button
                type="button"
                className="v4-btn v4-btn-primary"
                onClick={async () => {
                  const res =
                    cohortModal === "create"
                      ? await createCohort(
                          cohortNameInput,
                          cohortDateInput,
                          cohortProgInput,
                          cohortInitHireIds,
                        )
                      : activeCohort
                        ? await updateCohort(activeCohort.id, {
                            name: cohortNameInput,
                            startDate: cohortDateInput,
                            programId: cohortProgInput,
                            status: cohortStatusInput,
                          })
                        : { ok: false };
                  if (res.ok) setCohortModal(null);
                }}
              >
                {cohortModal === "create" ? "기수 생성" : "변경 저장"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* CSV Bulk Import Modal (Example Template + Validation, Zero Real PII Solicitation) */}
      {csvModalOpen && (
        <div
          className="v4-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="입사자 일괄 등록"
          onClick={() => setCsvModalOpen(false)}
        >
          <div
            className="v4-modal v4-modal-wide"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="v4-modal-head">
              <div>
                <h2>입사자 일괄 등록 (예시 CSV 양식)</h2>
                <p className="v4-pagehead-sub">
                  이름, 직무, 부서, 입사예정일 형식의 예시 데이터로 일괄 등록을
                  검증합니다. 실제 직원 개인정보(주민번호·연락처·계좌번호)는
                  입력하지 마세요.
                </p>
              </div>
              <button
                type="button"
                className="v4-btn v4-btn-compact v4-btn-quiet"
                onClick={() => setCsvModalOpen(false)}
                aria-label="닫기"
              >
                ×
              </button>
            </div>

            <div style={{ marginBottom: 8, display: "flex", gap: 8 }}>
              <button
                type="button"
                className="v4-btn v4-btn-compact"
                onClick={() => setCsvText(SAMPLE_CSV_TEXT)}
              >
                예시 3명 데이터 불러오기
              </button>
            </div>

            <textarea
              aria-label="CSV 입사자 목록 입력"
              className="v4-textarea"
              style={{
                minHeight: 110,
                fontFamily: "monospace",
                fontSize: 12.5,
              }}
              value={csvText}
              onChange={(e) => setCsvText(e.target.value)}
            />

            <div style={{ marginTop: 12 }}>
              <strong style={{ fontSize: 13.5 }}>
                사전 유효성 검증 결과 (등록 가능{" "}
                {csvPreview.filter((r) => r.status === "valid").length}명 /
                중복·오류{" "}
                {csvPreview.filter((r) => r.status !== "valid").length}건)
              </strong>
              <div className="table-scroll" style={{ marginTop: 8 }}>
                <table className="v4-table">
                  <thead>
                    <tr>
                      <th>이름</th>
                      <th>직무</th>
                      <th>부서</th>
                      <th>입사예정일</th>
                      <th>예정 프로그램</th>
                      <th>첫 출근 장소</th>
                      <th>입사 담당자</th>
                      <th>검증 상태</th>
                    </tr>
                  </thead>
                  <tbody>
                    {csvPreview.map((item) => (
                      <tr key={item.idx}>
                        <td>{item.status === "valid" && editingCsvRow !== item.idx ? item.row.name : <input className="v4-input admin-csv-input" aria-label={`행 ${item.idx + 1} 이름`} value={item.row.name} onChange={(event) => fixCsvRow(item.idx, "name", event.target.value)} />}</td>
                        <td>{item.status === "valid" && editingCsvRow !== item.idx ? item.row.roleTitle : <input className="v4-input admin-csv-input" aria-label={`행 ${item.idx + 1} 직무`} value={item.row.roleTitle} onChange={(event) => fixCsvRow(item.idx, "roleTitle", event.target.value)} />}</td>
                        <td>{item.status === "valid" && editingCsvRow !== item.idx ? item.row.department : <input className="v4-input admin-csv-input" aria-label={`행 ${item.idx + 1} 부서`} value={item.row.department} onChange={(event) => fixCsvRow(item.idx, "department", event.target.value)} />}</td>
                        <td>{item.status === "valid" && editingCsvRow !== item.idx ? item.row.startDate : <input className="v4-input admin-csv-input" aria-label={`행 ${item.idx + 1} 입사예정일`} value={item.row.startDate} onChange={(event) => fixCsvRow(item.idx, "startDate", event.target.value)} />}</td>
                        <td>{activeCohort ? state.programs.find((program) => program.id === activeCohort.programId)?.name ?? "등록 후 선택" : "기수 배정 후 선택"}</td>
                        <td>{state.preboardingConfig.firstDayLocationsByDepartment?.find((site) => site.department === item.row.department)?.location || state.preboardingConfig.firstDayLocation}</td>
                        <td>{defaultAdminProfile.name}</td>
                        <td>
                          <span
                            className={`v4-badge ${
                              item.status === "valid"
                                ? "v4-badge-green"
                                : item.status === "duplicate"
                                  ? "v4-badge-amber"
                                  : "v4-badge-red"
                            }`}
                          >
                            {item.reason}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="v4-modal-foot">
              <button
                type="button"
                className="v4-btn"
                onClick={() => setCsvModalOpen(false)}
              >
                취소
              </button>
              <button
                type="button"
                className="v4-btn v4-btn-primary"
                disabled={
                  csvPreview.filter((r) => r.status === "valid").length === 0
                }
                onClick={async () => {
                  const res = await bulkImportHiresCsv(
                    activeCohort?.id ?? null,
                    parseCsvRows(csvText),
                  );
                  if (res.ok) setCsvModalOpen(false);
                }}
              >
                유효 대상{" "}
                {csvPreview.filter((r) => r.status === "valid").length}명 일괄
                등록
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Single Hire Registration Modal */}
      {singleModalOpen && (
        <div
          className="v4-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="개별 입사자 등록"
          onClick={() => setSingleModalOpen(false)}
        >
          <div className="v4-modal" onClick={(e) => e.stopPropagation()}>
            <div className="v4-modal-head">
              <h2>개별 입사자 등록</h2>
              <button
                type="button"
                className="v4-btn v4-btn-compact v4-btn-quiet"
                onClick={() => setSingleModalOpen(false)}
                aria-label="닫기"
              >
                ×
              </button>
            </div>
            <label className="v4-field-label" htmlFor="single-name">
              이름
            </label>
            <input
              id="single-name"
              className="v4-input"
              placeholder="예: 정다은"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
            />
            <div className="v4-form-row-2">
              <div>
                <label className="v4-field-label" htmlFor="single-role">
                  직무
                </label>
                <input
                  id="single-role"
                  className="v4-input"
                  value={newRole}
                  onChange={(e) => setNewRole(e.target.value)}
                />
              </div>
              <div>
                <label className="v4-field-label" htmlFor="single-dept">
                  부서
                </label>
                <input
                  id="single-dept"
                  className="v4-input"
                  value={newDept}
                  onChange={(e) => setNewDept(e.target.value)}
                />
              </div>
            </div>
            <label className="v4-field-label" htmlFor="single-ver">
              최초 배정 여부
            </label>
            <select
              id="single-ver"
              className="v4-select"
              value={newJourneyMode}
              onChange={(e) => setNewJourneyMode(e.target.value)}
            >
              <option value="unassigned">배정 대기 상태로 등록</option>
              {state.publishedJourneys.map((j) => (
                <option key={j.version} value={String(j.version)}>
                  v{j.version} · {j.title} 즉시 배정
                </option>
              ))}
            </select>
            <label
              style={{
                display: "flex",
                alignItems: "center",
                gap: 8,
                marginTop: 12,
                fontSize: 13.5,
              }}
            >
              <input
                type="checkbox"
                checked={newSpaceEnabled}
                onChange={(e) => setNewSpaceEnabled(e.target.checked)}
              />
              가상 오피스 모듈 활성
            </label>
            <div className="v4-modal-foot">
              <button
                type="button"
                className="v4-btn"
                onClick={() => setSingleModalOpen(false)}
              >
                취소
              </button>
              <button
                type="button"
                className="v4-btn v4-btn-primary"
                onClick={async () => {
                  const ver =
                    newJourneyMode === "unassigned"
                      ? null
                      : Number(newJourneyMode);
                  const res = await registerSyntheticHire(
                    newName,
                    newRole,
                    newDept,
                    ver,
                    newSpaceEnabled,
                  );
                  if (res.ok) {
                    setNewName("");
                    setSingleModalOpen(false);
                  }
                }}
              >
                입사자 등록
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Add Existing Hires to Cohort Modal */}
      {addExistingOpen && activeCohort && (
        <div
          className="v4-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="기존 입사자 기수 추가"
          onClick={() => setAddExistingOpen(false)}
        >
          <div className="v4-modal" onClick={(e) => e.stopPropagation()}>
            <div className="v4-modal-head">
              <h2>기존 입사자를 ‘{activeCohort.name}’에 추가</h2>
              <button
                type="button"
                className="v4-btn v4-btn-compact v4-btn-quiet"
                onClick={() => setAddExistingOpen(false)}
                aria-label="닫기"
              >
                ×
              </button>
            </div>
            {hiresOutsideCohort.map((h) => (
              <label
                key={h.id}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 8,
                  padding: "7px 4px",
                  borderBottom: "1px solid #edf1f5",
                  fontSize: 13.5,
                }}
              >
                <input
                  type="checkbox"
                  checked={existingPickIds.includes(h.id)}
                  onChange={(e) =>
                    setExistingPickIds((prev) =>
                      e.target.checked
                        ? [...prev, h.id]
                        : prev.filter((id) => id !== h.id),
                    )
                  }
                />
                <span>
                  <strong>{h.name}</strong> ({h.department} · {h.roleTitle})
                </span>
              </label>
            ))}
            <div className="v4-modal-foot">
              <button
                type="button"
                className="v4-btn"
                onClick={() => setAddExistingOpen(false)}
              >
                취소
              </button>
              <button
                type="button"
                className="v4-btn v4-btn-primary"
                disabled={existingPickIds.length === 0}
                onClick={async () => {
                  const res = await addHiresToCohort(
                    activeCohort.id,
                    existingPickIds,
                  );
                  if (res.ok) setAddExistingOpen(false);
                }}
              >
                기수에 추가 ({existingPickIds.length}명)
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Role-Track Addon Configuration Modal */}
      {addonDept && activeCohort && (
        <div
          className="v4-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label={`${addonDept} 추가 교육 설정`}
          onClick={() => setAddonDept(null)}
        >
          <div className="v4-modal" onClick={(e) => e.stopPropagation()}>
            <div className="v4-modal-head">
              <h2>{addonDept} 직무별 추가 교육</h2>
              <button
                type="button"
                className="v4-btn v4-btn-compact v4-btn-quiet"
                onClick={() => setAddonDept(null)}
                aria-label="닫기"
              >
                ×
              </button>
            </div>
            <label className="v4-field-label" htmlFor="addon-content-sel">
              신규 배정에 연결할 게시 콘텐츠
            </label>
            <select
              id="addon-content-sel"
              className="v4-select"
              value={addonContentId}
              onChange={(e) => {
                const cid = e.target.value;
                setAddonContentId(cid);
                const c = publishedContents.find((x) => x.id === cid);
                if (c) setAddonTitle(c.title);
              }}
            >
              <option value="">추가 교육 없음</option>
              {publishedContents.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.title} (v{c.version})
                </option>
              ))}
            </select>
            {addonContentId && (
              <>
                <label className="v4-field-label" htmlFor="addon-title-inp">
                  표시 활동 이름
                </label>
                <input
                  id="addon-title-inp"
                  className="v4-input"
                  value={addonTitle}
                  onChange={(e) => setAddonTitle(e.target.value)}
                />
                <label className="v4-field-label" htmlFor="addon-zone-sel">
                  연결 가상 공간
                </label>
                <select
                  id="addon-zone-sel"
                  className="v4-select"
                  value={addonZone}
                  onChange={(e) => setAddonZone(e.target.value as ZoneId)}
                >
                  <option value="team-library">
                    {zoneLabel("team-library")}
                  </option>
                  <option value="ops-board">{zoneLabel("ops-board")}</option>
                  <option value="handoff-lounge">
                    {zoneLabel("handoff-lounge")}
                  </option>
                </select>
              </>
            )}
            <div className="v4-hint-box">
              직무별 추가 교육은 새로 배정되는 해당 부서 입사자에게만 추가되며,
              기존 배정자의 스냅샷 및 이수 기록은 유지됩니다.
            </div>
            <div className="v4-modal-foot">
              <button
                type="button"
                className="v4-btn"
                onClick={() => setAddonDept(null)}
              >
                취소
              </button>
              <button
                type="button"
                className="v4-btn v4-btn-primary"
                onClick={async () => {
                  const res = await setCohortRoleAddon(
                    activeCohort.id,
                    addonDept,
                    addonContentId || null,
                    addonTitle || null,
                    addonZone,
                  );
                  if (res.ok) setAddonDept(null);
                }}
              >
                추가 교육 설정 저장
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
