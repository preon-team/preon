import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import type {
  ContentKind,
  DemoState,
  HireDocument,
  LearningContent,
  RoleMode,
  StageId,
  SyntheticHire,
  ZoneId,
} from "./contracts";
import { generateMockAiDraft } from "./mockAi";
import { createInitialDemoState } from "./seed";

const STORAGE_KEY = "preon.demo.mvp.v1";

function nowHHMM(): string {
  const now = new Date();
  return `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
}

function nowFull(): string {
  return `2026-11-29 ${nowHHMM()}`;
}

function loadDemoState(): DemoState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return createInitialDemoState();
    }
    const parsed = JSON.parse(raw) as Partial<DemoState>;
    if (
      parsed &&
      parsed.version === 1 &&
      Array.isArray(parsed.hires) &&
      Array.isArray(parsed.contents) &&
      Array.isArray(parsed.documents) &&
      Array.isArray(parsed.publishedJourneys) &&
      parsed.draftJourney
    ) {
      return parsed as DemoState;
    }
  } catch {
    // Fallback cleanly to initial synthetic seed if localStorage is corrupt or blocked.
  }
  return createInitialDemoState();
}

export interface ActionFeedback {
  ok: boolean;
  message: string;
}

export interface DemoContextValue {
  state: DemoState;
  activeHire: SyntheticHire;
  lastNotice: ActionFeedback | null;
  clearNotice: () => void;
  resetDemo: () => void;
  setActiveHire: (hireId: string) => void;
  setReviewerAccessMode: (mode: "assigned" | "unassigned") => void;
  createAiDraft: (
    sourceId: string,
    kind: ContentKind,
    customTitle: string,
  ) => Promise<LearningContent | null>;
  updateDraftSummary: (
    contentId: string,
    title: string,
    summaryText: string,
  ) => ActionFeedback;
  approveContent: (contentId: string) => ActionFeedback;
  publishContent: (contentId: string) => ActionFeedback;
  addActivityToDraftJourney: (
    contentId: string,
    stageId: StageId,
    zoneId: ZoneId,
    required: boolean,
  ) => ActionFeedback;
  toggleDraftActivityRequired: (activityId: string) => void;
  updateDraftActivityZone: (activityId: string, zoneId: ZoneId) => void;
  removeDraftActivity: (activityId: string) => void;
  publishDraftJourney: (titleOverride?: string) => ActionFeedback;
  registerSyntheticHire: (
    name: string,
    roleTitle: string,
    department: string,
    journeyVersion: number,
    spaceEnabled: boolean,
  ) => ActionFeedback;
  assignJourneyToHire: (
    hireId: string,
    journeyVersion: number,
    spaceEnabled: boolean,
  ) => ActionFeedback;
  toggleChecklistItem: (hireId: string, itemId: string) => void;
  visitExternalContract: (hireId: string, itemId: string) => void;
  confirmExternalContractByHr: (hireId: string, itemId: string) => void;
  submitSyntheticDocument: (
    docId: string,
    fileName: string,
    simulateScanFail: boolean,
  ) => ActionFeedback;
  reviewDocument: (
    docId: string,
    decision: "approved" | "changes_requested",
    reason: string,
  ) => ActionFeedback;
  sendResubmitNotice: (docId: string) => ActionFeedback;
  completeActivity: (
    hireId: string,
    activityId: string,
    channel: "journey" | "space",
    attempts: number,
  ) => void;
}

const DemoContext = createContext<DemoContextValue | null>(null);

function appendAudit(
  prev: DemoState,
  actorRole: RoleMode,
  actorName: string,
  action: string,
  detail: string,
) {
  return [
    {
      id: `aud-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      timestamp: nowHHMM(),
      actorRole,
      actorName,
      action,
      detail,
    },
    ...prev.auditLogs,
  ].slice(0, 40);
}

export function DemoProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<DemoState>(loadDemoState);
  const [lastNotice, setLastNotice] = useState<ActionFeedback | null>(null);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors in restricted preview sessions.
    }
  }, [state]);

  const activeHire =
    state.hires.find((h) => h.id === state.activeHireId) ??
    state.hires[0] ??
    createInitialDemoState().hires[0]!;

  function notify(ok: boolean, message: string): ActionFeedback {
    const fb = { ok, message };
    setLastNotice(fb);
    return fb;
  }

  function resetDemo() {
    const fresh = createInitialDemoState();
    setState(fresh);
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(fresh));
    } catch {
      // ignore
    }
    notify(true, "모든 시연 데이터를 초기 합성 기준선으로 되돌렸습니다.");
  }

  function setActiveHire(hireId: string) {
    setState((prev) => ({ ...prev, activeHireId: hireId }));
  }

  function setReviewerAccessMode(mode: "assigned" | "unassigned") {
    setState((prev) => ({
      ...prev,
      reviewerAccessMode: mode,
      auditLogs: appendAudit(
        prev,
        "CA",
        "보안 검증 모드",
        "검수 권한 전환",
        mode === "assigned"
          ? "지정 검수자 세션(서류 원문·검수 권한 활성)"
          : "비지정 관리자 세션(보호 원문 0바이트·검수 차단)",
      ),
    }));
  }

  async function createAiDraft(
    sourceId: string,
    kind: ContentKind,
    customTitle: string,
  ): Promise<LearningContent | null> {
    const source = state.sources.find((s) => s.id === sourceId);
    if (!source) {
      notify(false, "승인된 교육자료를 먼저 선택해 주세요.");
      return null;
    }
    const { content, disclaimer } = await generateMockAiDraft(
      source,
      kind,
      customTitle,
    );
    setState((prev) => ({
      ...prev,
      contents: [content, ...prev.contents],
      auditLogs: appendAudit(
        prev,
        "CA",
        "HR 교육 담당자 (합성)",
        "모의 AI 초안 생성",
        `${content.title} (${kind}유형 · 초안 생성됨)`,
      ),
    }));
    notify(true, `${content.title} 초안을 생성했습니다. (${disclaimer})`);
    return content;
  }

  function updateDraftSummary(
    contentId: string,
    title: string,
    summaryText: string,
  ): ActionFeedback {
    const trimmedTitle = title.trim();
    const cards = summaryText
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean);
    if (!trimmedTitle || cards.length === 0) {
      return notify(
        false,
        "콘텐츠 제목과 최소 1개 이상의 요약 문장을 입력해 주세요.",
      );
    }
    setState((prev) => ({
      ...prev,
      contents: prev.contents.map((c) =>
        c.id === contentId
          ? {
              ...c,
              title: trimmedTitle,
              summaryCards: cards,
              updatedAt: nowFull(),
            }
          : c,
      ),
    }));
    return notify(true, "초안 내용을 수정 저장했습니다.");
  }

  function approveContent(contentId: string): ActionFeedback {
    const target = state.contents.find((c) => c.id === contentId);
    if (!target) return notify(false, "콘텐츠를 찾을 수 없습니다.");
    if (target.status !== "draft") {
      return notify(false, "이미 승인되었거나 게시된 콘텐츠입니다.");
    }
    setState((prev) => ({
      ...prev,
      contents: prev.contents.map((c) =>
        c.id === contentId
          ? { ...c, status: "approved", updatedAt: nowFull() }
          : c,
      ),
      auditLogs: appendAudit(
        prev,
        "CA",
        "HR 승인자 (합성)",
        "콘텐츠 기업 승인",
        `${target.title} 승인 완료 (게시 전 단계 · 입사자 비공개)`,
      ),
    }));
    return notify(
      true,
      `‘${target.title}’ 기업 승인을 완료했습니다. 이제 별도 ‘게시’를 눌러 주세요.`,
    );
  }

  function publishContent(contentId: string): ActionFeedback {
    const target = state.contents.find((c) => c.id === contentId);
    if (!target) return notify(false, "콘텐츠를 찾을 수 없습니다.");
    if (target.status !== "approved") {
      return notify(
        false,
        "기업 승인이 먼저 완료되어야 게시할 수 있습니다(BR-07).",
      );
    }
    setState((prev) => ({
      ...prev,
      contents: prev.contents.map((c) =>
        c.id === contentId
          ? { ...c, status: "published", updatedAt: nowFull() }
          : c,
      ),
      auditLogs: appendAudit(
        prev,
        "CA",
        "HR 게시자 (합성)",
        "콘텐츠 게시",
        `${target.title} 게시 완료 (여정 편집기 연결 가능)`,
      ),
    }));
    return notify(
      true,
      `‘${target.title}’이(가) 게시되어 여정에 추가할 수 있습니다.`,
    );
  }

  function addActivityToDraftJourney(
    contentId: string,
    stageId: StageId,
    zoneId: ZoneId,
    required: boolean,
  ): ActionFeedback {
    const content = state.contents.find((c) => c.id === contentId);
    if (!content)
      return notify(false, "선택한 교육 콘텐츠를 찾을 수 없습니다.");
    if (content.status !== "published") {
      return notify(
        false,
        "미승인·미게시 콘텐츠는 온보딩 여정에 추가할 수 없습니다.",
      );
    }
    if (state.draftJourney.activities.some((a) => a.contentId === contentId)) {
      return notify(false, "이미 편집 중인 여정에 포함된 콘텐츠입니다.");
    }
    setState((prev) => ({
      ...prev,
      draftJourney: {
        ...prev.draftJourney,
        activities: [
          ...prev.draftJourney.activities,
          {
            id: `act-${Date.now().toString(36)}`,
            stageId,
            contentId: content.id,
            title: content.title,
            kind: content.kind,
            ojtCode: content.ojtCode,
            required,
            zoneId,
          },
        ],
      },
    }));
    return notify(true, `‘${content.title}’을(를) 여정 초안에 추가했습니다.`);
  }

  function toggleDraftActivityRequired(activityId: string) {
    setState((prev) => ({
      ...prev,
      draftJourney: {
        ...prev.draftJourney,
        activities: prev.draftJourney.activities.map((a) =>
          a.id === activityId ? { ...a, required: !a.required } : a,
        ),
      },
    }));
  }

  function updateDraftActivityZone(activityId: string, zoneId: ZoneId) {
    setState((prev) => ({
      ...prev,
      draftJourney: {
        ...prev.draftJourney,
        activities: prev.draftJourney.activities.map((a) =>
          a.id === activityId ? { ...a, zoneId } : a,
        ),
      },
    }));
  }

  function removeDraftActivity(activityId: string) {
    setState((prev) => ({
      ...prev,
      draftJourney: {
        ...prev.draftJourney,
        activities: prev.draftJourney.activities.filter(
          (a) => a.id !== activityId,
        ),
      },
    }));
  }

  function publishDraftJourney(titleOverride?: string): ActionFeedback {
    const requiredCount = state.draftJourney.activities.filter(
      (a) => a.required,
    ).length;
    if (requiredCount < 1) {
      return notify(
        false,
        "게시 차단: 유효한 필수 활동이 0개입니다. 최소 1개 이상의 필수 활동을 포함해야 게시할 수 있습니다.",
      );
    }
    const nextVersion =
      Math.max(0, ...state.publishedJourneys.map((j) => j.version)) + 1;
    const finalTitle = (
      titleOverride?.trim() || `신규 입사자 온보딩 v${nextVersion}`
    ).replace(" (편집 중)", "");
    const snapshotActivities = state.draftJourney.activities.map((a) => ({
      ...a,
    }));
    const newPublished = {
      version: nextVersion,
      title: finalTitle,
      published: true,
      publishedAt: nowFull(),
      activities: snapshotActivities,
    };
    setState((prev) => ({
      ...prev,
      publishedJourneys: [newPublished, ...prev.publishedJourneys],
      draftJourney: {
        version: nextVersion + 1,
        title: `신규 입사자 온보딩 (v${nextVersion + 1} 편집 중)`,
        published: false,
        publishedAt: null,
        activities: snapshotActivities.map((a) => ({ ...a })),
      },
      auditLogs: appendAudit(
        prev,
        "CA",
        "HR 여정 관리자 (합성)",
        "여정 게시",
        `${finalTitle} (v${nextVersion}) 게시 완료 · 기존 입사자 배정 이수 이력 보존`,
      ),
    }));
    return notify(
      true,
      `여정 v${nextVersion}을 게시했습니다. 입사자 관리 화면에서 원하는 입사자에게 배정하세요.`,
    );
  }

  function registerSyntheticHire(
    name: string,
    roleTitle: string,
    department: string,
    journeyVersion: number,
    spaceEnabled: boolean,
  ): ActionFeedback {
    const cleanName = name.trim();
    if (!cleanName) {
      return notify(false, "합성 입사자 이름/식별 라벨을 입력해 주세요.");
    }
    const journey = state.publishedJourneys.find(
      (j) => j.version === journeyVersion,
    );
    if (!journey) {
      return notify(false, "게시된 온보딩 여정을 찾을 수 없습니다.");
    }
    const hireId = `hire-${Date.now().toString(36)}`;
    const hireLabel = cleanName.includes("(합성)")
      ? cleanName
      : `${cleanName} (합성)`;
    const newHire: SyntheticHire = {
      id: hireId,
      code: `HIRE-SYN-${String(state.hires.length + 1).padStart(2, "0")}`,
      name: hireLabel,
      roleTitle: roleTitle.trim() || "신규 입사자",
      department: department.trim() || "프로덕트팀",
      startDate: "2026-12-08",
      assignedJourneyVersion: journey.version,
      spaceEnabled,
      assignedActivities: journey.activities.map((a) => ({ ...a })),
      completions: {},
      checklist: [
        {
          id: `chk-${hireId}-1`,
          label: "오피스 출입 보안 카드 사전 신청(합성)",
          kind: "prep",
          completed: false,
        },
        {
          id: `chk-${hireId}-2`,
          label: "전자근로계약서 외부 링크 확인(합성)",
          kind: "external_contract",
          completed: false,
          contractVisited: false,
          hrConfirmed: false,
        },
      ],
    };
    const newDoc: HireDocument = {
      id: `doc-${hireId}-pledge`,
      hireId,
      title: "정보보안 서약서 (합성)",
      required: true,
      dueLabel: "입사일 전 제출",
      latestReceivedVersion: 0,
      latestReviewableVersion: null,
      latestApprovedVersion: null,
      scanState: "none",
      reviewStatus: "not_submitted",
      revisionReason: null,
      reviewerAssigned: true,
      submissions: [],
      resubmitNoticeCount: 0,
    };
    setState((prev) => ({
      ...prev,
      hires: [...prev.hires, newHire],
      documents: [...prev.documents, newDoc],
      activeHireId: hireId,
      auditLogs: appendAudit(
        prev,
        "CA",
        "HR 관리자 (합성)",
        "합성 입사자 등록·배정",
        `${hireLabel} 등록 및 여정 v${journey.version} 배정 (가상회사 ${spaceEnabled ? "활성" : "비활성"})`,
      ),
    }));
    return notify(
      true,
      `${hireLabel} 등록 및 여정 v${journey.version} 배정을 완료했습니다.`,
    );
  }

  function assignJourneyToHire(
    hireId: string,
    journeyVersion: number,
    spaceEnabled: boolean,
  ): ActionFeedback {
    const hire = state.hires.find((h) => h.id === hireId);
    const journey = state.publishedJourneys.find(
      (j) => j.version === journeyVersion,
    );
    if (!hire || !journey) {
      return notify(
        false,
        "대상 입사자 또는 게시된 여정 버전을 찾을 수 없습니다.",
      );
    }
    setState((prev) => ({
      ...prev,
      hires: prev.hires.map((h) =>
        h.id === hireId
          ? {
              ...h,
              assignedJourneyVersion: journey.version,
              spaceEnabled,
              // Preserve completions for matching activity/content while updating assigned snapshot (FR-021).
              assignedActivities: journey.activities.map((a) => ({ ...a })),
            }
          : h,
      ),
      auditLogs: appendAudit(
        prev,
        "CA",
        "HR 관리자 (합성)",
        "여정 배정 갱신",
        `${hire.name}에게 여정 v${journey.version} 배정 (기존 이수 이력 보존 · 가상회사 ${spaceEnabled ? "ON" : "OFF"})`,
      ),
    }));
    return notify(
      true,
      `${hire.name}에게 여정 v${journey.version}을 배정했습니다(기존 완료 기록은 유지됩니다).`,
    );
  }

  function toggleChecklistItem(hireId: string, itemId: string) {
    setState((prev) => ({
      ...prev,
      hires: prev.hires.map((h) =>
        h.id === hireId
          ? {
              ...h,
              checklist: h.checklist.map((item) =>
                item.id === itemId && item.kind === "prep"
                  ? { ...item, completed: !item.completed }
                  : item,
              ),
            }
          : h,
      ),
    }));
  }

  function visitExternalContract(hireId: string, itemId: string) {
    const hire = state.hires.find((h) => h.id === hireId);
    setState((prev) => ({
      ...prev,
      hires: prev.hires.map((h) =>
        h.id === hireId
          ? {
              ...h,
              checklist: h.checklist.map((item) =>
                item.id === itemId ? { ...item, contractVisited: true } : item,
              ),
            }
          : h,
      ),
      auditLogs: appendAudit(
        prev,
        "EM",
        hire?.name ?? "입사자",
        "외부 계약 링크 방문",
        "외부 전자계약 링크 열람 기록(HR 체결 확인 전까지 미완료 유지 · FR-019)",
      ),
    }));
    notify(
      true,
      "외부 전자계약 링크를 방문했습니다. 최종 체결 완료는 HR 관리자 확인 후 반영됩니다(FR-019).",
    );
  }

  function confirmExternalContractByHr(hireId: string, itemId: string) {
    const hire = state.hires.find((h) => h.id === hireId);
    setState((prev) => ({
      ...prev,
      hires: prev.hires.map((h) =>
        h.id === hireId
          ? {
              ...h,
              checklist: h.checklist.map((item) =>
                item.id === itemId
                  ? { ...item, hrConfirmed: true, completed: true }
                  : item,
              ),
            }
          : h,
      ),
      auditLogs: appendAudit(
        prev,
        "CA",
        "HR 관리자 (합성)",
        "외부 계약 체결 확인",
        `${hire?.name ?? hireId} 전자근로계약 체결 확인 완료`,
      ),
    }));
    notify(
      true,
      `${hire?.name ?? "입사자"}의 외부 계약 체결을 확인 완료했습니다.`,
    );
  }

  function submitSyntheticDocument(
    docId: string,
    fileName: string,
    simulateScanFail: boolean,
  ): ActionFeedback {
    const doc = state.documents.find((d) => d.id === docId);
    if (!doc) return notify(false, "서류 항목을 찾을 수 없습니다.");
    const nextVersion = doc.latestReceivedVersion + 1;
    const scanState = simulateScanFail ? "failed" : "passed";
    const cleanFile =
      fileName.trim() || `synthetic_${doc.id}_v${nextVersion}.pdf`;
    setState((prev) => ({
      ...prev,
      documents: prev.documents.map((d) =>
        d.id === docId
          ? {
              ...d,
              latestReceivedVersion: nextVersion,
              latestReviewableVersion:
                scanState === "passed"
                  ? nextVersion
                  : d.latestReviewableVersion,
              scanState,
              reviewStatus:
                scanState === "passed" ? "pending_review" : "scan_failed",
              revisionReason: null,
              submissions: [
                ...d.submissions,
                {
                  version: nextVersion,
                  fileName: cleanFile,
                  scanState,
                  submittedAt: nowFull(),
                },
              ],
            }
          : d,
      ),
      auditLogs: appendAudit(
        prev,
        "EM",
        activeHire.name,
        simulateScanFail ? "서류 모의 검사 실패" : "서류 제출·검사 통과",
        `${doc.title} v${nextVersion} (${cleanFile}) → ${scanState === "passed" ? "검수 대기" : "검사 실패(원문 격리)"}`,
      ),
    }));
    return simulateScanFail
      ? notify(
          false,
          `‘${doc.title}’ v${nextVersion}이 모의 악성코드 검사에서 격리되었습니다(관리자 재제출 안내 가능).`,
        )
      : notify(
          true,
          `‘${doc.title}’ v${nextVersion} 제출 및 모의 검사가 통과되어 HR 검수 대기 중입니다.`,
        );
  }

  function reviewDocument(
    docId: string,
    decision: "approved" | "changes_requested",
    reason: string,
  ): ActionFeedback {
    if (state.reviewerAccessMode === "unassigned") {
      return notify(
        false,
        "403 차단: 비지정 관리자는 해당 입사 서류를 열람·검수할 수 없습니다.",
      );
    }
    const doc = state.documents.find((d) => d.id === docId);
    if (!doc) return notify(false, "404: 서류를 찾을 수 없습니다.");
    if (
      doc.latestReceivedVersion === 0 ||
      doc.latestReviewableVersion !== doc.latestReceivedVersion ||
      doc.scanState !== "passed"
    ) {
      return notify(
        false,
        "409 충돌 차단: 최신 접수본이 검사 통과 상태이며 검수 가능본과 일치할 때만 검수할 수 있습니다.",
      );
    }
    if (decision === "changes_requested" && !reason.trim()) {
      return notify(false, "보완 요청 사유를 입력해 주세요.");
    }
    setState((prev) => ({
      ...prev,
      documents: prev.documents.map((d) =>
        d.id === docId
          ? {
              ...d,
              latestApprovedVersion:
                decision === "approved"
                  ? d.latestReviewableVersion
                  : d.latestApprovedVersion,
              reviewStatus: decision,
              revisionReason:
                decision === "changes_requested" ? reason.trim() : null,
            }
          : d,
      ),
      auditLogs: appendAudit(
        prev,
        "CA",
        "지정 서류 검수자 (합성)",
        decision === "approved" ? "서류 승인" : "서류 보완 요청",
        `${doc.title} v${doc.latestReviewableVersion} → ${decision === "approved" ? "최종 승인" : `보완 요청 (${reason.trim()})`}`,
      ),
    }));
    return decision === "approved"
      ? notify(
          true,
          `‘${doc.title}’ v${doc.latestReviewableVersion}을(를) 승인했습니다.`,
        )
      : notify(
          true,
          `‘${doc.title}’ v${doc.latestReviewableVersion}에 보완을 요청했습니다.`,
        );
  }

  function sendResubmitNotice(docId: string): ActionFeedback {
    if (state.reviewerAccessMode === "unassigned") {
      return notify(
        false,
        "403 차단: 비지정 관리자는 재제출 안내를 발송할 수 없습니다.",
      );
    }
    const doc = state.documents.find((d) => d.id === docId);
    if (!doc || doc.reviewStatus !== "scan_failed") {
      return notify(
        false,
        "현재 최신 접수본이 검사 실패 상태일 때만 재제출 안내를 보낼 수 있습니다.",
      );
    }
    setState((prev) => ({
      ...prev,
      documents: prev.documents.map((d) =>
        d.id === docId
          ? { ...d, resubmitNoticeCount: d.resubmitNoticeCount + 1 }
          : d,
      ),
      auditLogs: appendAudit(
        prev,
        "CA",
        "지정 서류 검수자 (합성)",
        "실패본 재제출 안내",
        `${doc.title} v${doc.latestReceivedVersion} 재제출 안내 발송 (기존 승인본·이수 보존)`,
      ),
    }));
    return notify(
      true,
      `‘${doc.title}’ 검사 실패본에 대한 재제출 안내를 등록했습니다.`,
    );
  }

  function completeActivity(
    hireId: string,
    activityId: string,
    channel: "journey" | "space",
    attempts: number,
  ) {
    const hire = state.hires.find((h) => h.id === hireId);
    if (!hire) return;
    const activity = hire.assignedActivities.find((a) => a.id === activityId);
    if (!activity) return;
    if (hire.completions[activityId]) {
      notify(
        true,
        `‘${activity.title}’ 복습을 마쳤습니다(기존 완료 이력 1건 유지 · 중복 집계 안 함).`,
      );
      return;
    }
    setState((prev) => ({
      ...prev,
      hires: prev.hires.map((h) =>
        h.id === hireId
          ? {
              ...h,
              completions: {
                ...h.completions,
                [activityId]: {
                  activityId,
                  completedAt: nowFull(),
                  channel,
                  attempts,
                },
              },
            }
          : h,
      ),
      auditLogs: appendAudit(
        prev,
        "EM",
        hire.name,
        "온보딩 미션 이수",
        `${activity.title} 완료 (진입 경로: ${channel === "space" ? "2.5D 가상 회사" : "일반 여정"} · 시도 ${attempts}회)`,
      ),
    }));
    notify(
      true,
      `‘${activity.title}’ 미션을 완료했습니다(${channel === "space" ? "2.5D 가상 회사" : "일반 여정"}).`,
    );
  }

  return (
    <DemoContext.Provider
      value={{
        state,
        activeHire,
        lastNotice,
        clearNotice: () => setLastNotice(null),
        resetDemo,
        setActiveHire,
        setReviewerAccessMode,
        createAiDraft,
        updateDraftSummary,
        approveContent,
        publishContent,
        addActivityToDraftJourney,
        toggleDraftActivityRequired,
        updateDraftActivityZone,
        removeDraftActivity,
        publishDraftJourney,
        registerSyntheticHire,
        assignJourneyToHire,
        toggleChecklistItem,
        visitExternalContract,
        confirmExternalContractByHr,
        submitSyntheticDocument,
        reviewDocument,
        sendResubmitNotice,
        completeActivity,
      }}
    >
      {children}
    </DemoContext.Provider>
  );
}

export function useDemo(): DemoContextValue {
  const ctx = useContext(DemoContext);
  if (!ctx) {
    throw new Error("useDemo must be used inside DemoProvider");
  }
  return ctx;
}
