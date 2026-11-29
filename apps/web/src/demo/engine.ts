import type {
  ContentKind,
  DemoState,
  HireDocument,
  LearningCheckpoint,
  LearningContent,
  ReviewStatus,
  RoleMode,
  StageId,
  SyntheticHire,
  ZoneId,
} from "./contracts";
import { checkpointKey, isHireAssigned } from "./helpers";
import { createInitialDemoState } from "./seed";
import { parseDemoState } from "./validate";

export const STORAGE_KEY = "preon.demo.mvp.v1";

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export interface LoadStateResult {
  state: DemoState;
  recoveredFromCorruption: boolean;
}

export interface CommitResult {
  ok: boolean;
  kind: "committed" | "conflict" | "storage_error" | "rejected";
  state: DemoState;
  message: string;
  idempotent?: boolean | undefined;
}

export function nowHHMM(): string {
  const now = new Date();
  return `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
}

export function nowFull(): string {
  return `2026-11-29 ${nowHHMM()}`;
}

export function appendAudit(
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

export function loadPersistedDemoState(storage: StorageLike): LoadStateResult {
  let raw: string | null;
  try {
    raw = storage.getItem(STORAGE_KEY);
  } catch {
    return {
      state: createInitialDemoState(),
      recoveredFromCorruption: false,
    };
  }

  if (raw === null) {
    const fresh = createInitialDemoState();
    try {
      storage.setItem(STORAGE_KEY, JSON.stringify(fresh));
    } catch {
      // Allow read-only preview startup without crashing.
    }
    return { state: fresh, recoveredFromCorruption: false };
  }

  const parsed = parseDemoState(raw);
  if (parsed) {
    return { state: parsed, recoveredFromCorruption: false };
  }

  const fresh = createInitialDemoState();
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(fresh));
  } catch {
    // Best-effort overwrite of corrupted entry.
  }
  return { state: fresh, recoveredFromCorruption: true };
}

export function readValidDiskState(storage: StorageLike): DemoState | null {
  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (!raw) return null;
    return parseDemoState(raw);
  } catch {
    return null;
  }
}

export function commitDemoMutation(
  storage: StorageLike,
  currentState: DemoState,
  buildNext: (state: DemoState) => {
    ok: boolean;
    next?: DemoState | undefined;
    message: string;
    idempotent?: boolean | undefined;
  },
  options?: { forceReset?: boolean | undefined },
): CommitResult {
  let diskState: DemoState | null = null;
  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (raw !== null) {
      diskState = parseDemoState(raw);
    }
  } catch {
    return {
      ok: false,
      kind: "storage_error",
      state: currentState,
      message:
        "저장소 접근에 실패해 변경을 적용하지 않았습니다. 브라우저 저장소 설정을 확인한 뒤 다시 시도해 주세요.",
    };
  }

  if (
    !options?.forceReset &&
    diskState &&
    diskState.revision !== currentState.revision
  ) {
    return {
      ok: false,
      kind: "conflict",
      state: diskState,
      message:
        "다른 탭에서 상태가 먼저 갱신되어 최신 데이터로 동기화했습니다. 최신 상태를 확인한 뒤 다시 실행해 주세요.",
    };
  }

  const draft = buildNext(currentState);
  if (!draft.ok) {
    return {
      ok: false,
      kind: "rejected",
      state: currentState,
      message: draft.message,
    };
  }

  if (draft.idempotent || !draft.next) {
    return {
      ok: true,
      kind: "committed",
      state: currentState,
      message: draft.message,
      idempotent: true,
    };
  }

  const baseRevision = Math.max(
    currentState.revision,
    diskState?.revision ?? 0,
  );
  const nextState: DemoState = {
    ...draft.next,
    revision: baseRevision + 1,
  };

  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(nextState));
  } catch {
    return {
      ok: false,
      kind: "storage_error",
      state: currentState,
      message:
        "저장 실패: 브라우저 저장소(localStorage)에 기록하지 못해 변경을 적용하지 않았습니다. 저장 공간을 확인한 뒤 다시 시도해 주세요.",
    };
  }

  return {
    ok: true,
    kind: "committed",
    state: nextState,
    message: draft.message,
  };
}

export function buildResetState(
  currentState: DemoState,
  diskState: DemoState | null,
): DemoState {
  const fresh = createInitialDemoState();
  const nextEpoch =
    Math.max(currentState.resetEpoch, diskState?.resetEpoch ?? 0) + 1;
  const nextRevision =
    Math.max(currentState.revision, diskState?.revision ?? 0) + 1;
  return {
    ...fresh,
    resetEpoch: nextEpoch,
    revision: nextRevision,
  };
}

export function buildAiDraftAppend(
  prev: DemoState,
  content: LearningContent,
  kind: ContentKind,
  startedEpoch: number,
  disclaimer: string,
) {
  if (prev.resetEpoch !== startedEpoch) {
    return {
      ok: false,
      message: "데모가 초기화되어 이전 모의 AI 생성 결과를 폐기했습니다.",
    };
  }
  return {
    ok: true,
    next: {
      ...prev,
      contents: [content, ...prev.contents],
      auditLogs: appendAudit(
        prev,
        "CA",
        "HR 교육 담당자 (합성)",
        "모의 AI 초안 생성",
        `${content.title} (${kind}유형 · 초안 생성됨)`,
      ),
    },
    message: `${content.title} 초안을 생성했습니다. (${disclaimer})`,
  };
}

export function buildRegisterSyntheticHire(
  prev: DemoState,
  name: string,
  roleTitle: string,
  department: string,
  journeyVersion: number | null,
  spaceEnabled: boolean,
) {
  const cleanName = name.trim();
  if (!cleanName) {
    return {
      ok: false,
      message: "합성 입사자 이름/식별 라벨을 입력해 주세요.",
    };
  }
  const journey =
    journeyVersion !== null
      ? prev.publishedJourneys.find((j) => j.version === journeyVersion)
      : null;
  if (journeyVersion !== null && !journey) {
    return { ok: false, message: "게시된 온보딩 여정을 찾을 수 없습니다." };
  }

  const hireId = `hire-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`;
  const hireLabel = cleanName.includes("(합성)")
    ? cleanName
    : `${cleanName} (합성)`;
  const newHire: SyntheticHire = {
    id: hireId,
    code: `HIRE-SYN-${String(prev.hires.length + 1).padStart(2, "0")}`,
    name: hireLabel,
    roleTitle: roleTitle.trim() || "신규 입사자",
    department: department.trim() || "프로덕트팀",
    startDate: "2026-12-08",
    assignedJourneyVersion: journey ? journey.version : null,
    assignedAt: journey ? nowFull() : null,
    spaceEnabled,
    assignedActivities: journey
      ? journey.activities.map((a) => ({ ...a }))
      : [],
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
    resubmitNotices: {},
    resubmitNoticeCount: 0,
  };

  return {
    ok: true,
    next: {
      ...prev,
      hires: [...prev.hires, newHire],
      documents: [...prev.documents, newDoc],
      activeHireId: hireId,
      auditLogs: appendAudit(
        prev,
        "CA",
        "HR 관리자 (합성)",
        journey ? "합성 입사자 등록·최초 배정" : "합성 입사자 등록 (배정 대기)",
        journey
          ? `${hireLabel} 등록 및 여정 v${journey.version} 최초 배정 (가상회사 ${spaceEnabled ? "활성" : "비활성"})`
          : `${hireLabel} 등록 (여정 미배정 · 최초 배정 대기)`,
      ),
    },
    message: journey
      ? `${hireLabel} 등록 및 여정 v${journey.version} 최초 배정을 완료했습니다.`
      : `${hireLabel}을(를) 배정 대기 상태로 등록했습니다. 아래에서 최신 여정을 최초 배정할 수 있습니다.`,
  };
}

export function buildAssignJourneyToHire(
  prev: DemoState,
  hireId: string,
  journeyVersion: number,
  spaceEnabled: boolean,
) {
  const hire = prev.hires.find((h) => h.id === hireId);
  const journey = prev.publishedJourneys.find(
    (j) => j.version === journeyVersion,
  );
  if (!hire || !journey) {
    return {
      ok: false,
      message: "대상 입사자 또는 게시된 여정 버전을 찾을 수 없습니다.",
    };
  }
  if (isHireAssigned(hire)) {
    return {
      ok: false,
      message: `배정 교체 차단(BR-04/07 · FR-021): ${hire.name}은(는) 이미 여정 v${hire.assignedJourneyVersion} 스냅샷이 확정되어 기존 배정·필수 분모를 교체할 수 없습니다. 신규·미배정 입사자에게 최신 여정을 최초 배정해 주세요.`,
    };
  }
  const assignedAt = nowFull();
  return {
    ok: true,
    next: {
      ...prev,
      hires: prev.hires.map((h) =>
        h.id === hireId
          ? {
              ...h,
              assignedJourneyVersion: journey.version,
              assignedAt,
              spaceEnabled,
              assignedActivities: journey.activities.map((a) => ({ ...a })),
            }
          : h,
      ),
      auditLogs: appendAudit(
        prev,
        "CA",
        "HR 관리자 (합성)",
        "신규 대상 최초 여정 배정",
        `${hire.name}에게 여정 v${journey.version} 최초 배정 확정 (필수 ${journey.activities.filter((a) => a.required).length}개 · 가상회사 ${spaceEnabled ? "ON" : "OFF"})`,
      ),
    },
    message: `${hire.name}에게 여정 v${journey.version} 최초 배정을 확정했습니다(배정 스냅샷 고정 · 기존 배정자 영향 없음).`,
  };
}

export function buildSetHireSpaceEnabled(
  prev: DemoState,
  hireId: string,
  spaceEnabled: boolean,
) {
  const hire = prev.hires.find((h) => h.id === hireId);
  if (!hire) {
    return { ok: false, message: "대상 입사자를 찾을 수 없습니다." };
  }
  if (hire.spaceEnabled === spaceEnabled) {
    return {
      ok: true,
      idempotent: true,
      message: `${hire.name}의 2.5D 가상 회사 설정이 이미 ${spaceEnabled ? "활성" : "비활성"} 상태입니다.`,
    };
  }
  return {
    ok: true,
    next: {
      ...prev,
      hires: prev.hires.map((h) =>
        h.id === hireId ? { ...h, spaceEnabled } : h,
      ),
      auditLogs: appendAudit(
        prev,
        "CA",
        "HR 관리자 (합성)",
        "2.5D 가상 회사 모듈 설정",
        `${hire.name} 가상 회사 ${spaceEnabled ? "활성화" : "비활성화"} (기존 배정 버전·이수 스냅샷 유지)`,
      ),
    },
    message: `${hire.name}의 2.5D 가상 회사 모듈을 ${spaceEnabled ? "활성화" : "비활성화"}했습니다.`,
  };
}

export function buildSubmitSyntheticDocument(
  prev: DemoState,
  docId: string,
  fileName: string,
  simulateScanFail: boolean,
  actorName: string,
) {
  const doc = prev.documents.find((d) => d.id === docId);
  if (!doc) return { ok: false, message: "서류 항목을 찾을 수 없습니다." };
  const nextVersion = doc.latestReceivedVersion + 1;
  const scanState: "passed" | "failed" = simulateScanFail ? "failed" : "passed";
  const reviewStatus: ReviewStatus =
    scanState === "passed" ? "pending_review" : "scan_failed";
  const cleanFile =
    fileName.trim() || `synthetic_${doc.id}_v${nextVersion}.pdf`;

  return {
    ok: true,
    next: {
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
              reviewStatus,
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
        actorName,
        simulateScanFail ? "서류 모의 검사 실패" : "서류 제출·검사 통과",
        `${doc.title} v${nextVersion} (${cleanFile}) → ${scanState === "passed" ? "검수 대기" : "검사 실패(원문 격리)"}`,
      ),
    },
    message: simulateScanFail
      ? `‘${doc.title}’ v${nextVersion}이 모의 악성코드 검사에서 격리되었습니다(관리자 재제출 안내 가능).`
      : `‘${doc.title}’ v${nextVersion} 제출 및 모의 검사가 통과되어 HR 검수 대기 중입니다.`,
  };
}

export function buildSendResubmitNotice(prev: DemoState, docId: string) {
  if (prev.reviewerAccessMode === "unassigned") {
    return {
      ok: false,
      message: "403 차단: 비지정 관리자는 재제출 안내를 발송할 수 없습니다.",
    };
  }
  const doc = prev.documents.find((d) => d.id === docId);
  if (
    !doc ||
    doc.reviewStatus !== "scan_failed" ||
    doc.latestReceivedVersion < 1
  ) {
    return {
      ok: false,
      message:
        "현재 최신 접수본이 보안 검사 실패 상태일 때만 재제출 안내를 보낼 수 있습니다.",
    };
  }
  const failedVersion = doc.latestReceivedVersion;
  const versionKey = String(failedVersion);
  const existing = doc.resubmitNotices[versionKey];
  if (existing) {
    return {
      ok: true,
      idempotent: true,
      message: `‘${doc.title}’ v${failedVersion} 재제출 안내가 이미 발송되었습니다(안내 ID: ${existing.noticeId} · 동일 실패본 중복 발송 차단).`,
    };
  }

  const noticeId = `ntc-${doc.id}-v${failedVersion}`;
  const nextNotices = {
    ...doc.resubmitNotices,
    [versionKey]: {
      noticeId,
      failedVersion,
      sentAt: nowFull(),
    },
  };
  return {
    ok: true,
    next: {
      ...prev,
      documents: prev.documents.map((d) =>
        d.id === docId
          ? {
              ...d,
              resubmitNotices: nextNotices,
              resubmitNoticeCount: Object.keys(nextNotices).length,
            }
          : d,
      ),
      auditLogs: appendAudit(
        prev,
        "CA",
        "지정 서류 검수자 (합성)",
        "실패본 재제출 안내",
        `${doc.title} v${failedVersion} 재제출 안내 발송 (안내 ID: ${noticeId} · 기존 승인본·이수 보존)`,
      ),
    },
    message: `‘${doc.title}’ v${failedVersion} 검사 실패본 재제출 안내를 발송했습니다(안내 ID: ${noticeId}).`,
  };
}

export function buildSaveLearningCheckpoint(
  prev: DemoState,
  checkpoint: Omit<LearningCheckpoint, "updatedAt">,
) {
  const hire = prev.hires.find((h) => h.id === checkpoint.hireId);
  if (!hire) return { ok: false, message: "대상 입사자를 찾을 수 없습니다." };
  const activity = hire.assignedActivities.find(
    (a) => a.id === checkpoint.activityId,
  );
  if (!activity)
    return { ok: false, message: "배정된 미션을 찾을 수 없습니다." };
  const key = checkpointKey(checkpoint.hireId, checkpoint.activityId);
  return {
    ok: true,
    next: {
      ...prev,
      learningCheckpoints: {
        ...prev.learningCheckpoints,
        [key]: {
          ...checkpoint,
          updatedAt: nowFull(),
        },
      },
    },
    message: "중간 학습 진행 상태를 저장했습니다.",
  };
}

export function buildCompleteActivity(
  prev: DemoState,
  hireId: string,
  activityId: string,
  channel: "journey" | "space",
  attempts: number,
) {
  const hire = prev.hires.find((h) => h.id === hireId);
  if (!hire) return { ok: false, message: "대상 입사자를 찾을 수 없습니다." };
  const activity = hire.assignedActivities.find((a) => a.id === activityId);
  if (!activity) {
    return { ok: false, message: "배정된 미션을 찾을 수 없습니다." };
  }
  const key = checkpointKey(hireId, activityId);
  if (hire.completions[activityId]) {
    if (prev.learningCheckpoints[key]) {
      const nextCheckpoints = { ...prev.learningCheckpoints };
      delete nextCheckpoints[key];
      return {
        ok: true,
        next: { ...prev, learningCheckpoints: nextCheckpoints },
        message: `‘${activity.title}’ 복습을 마쳤습니다(기존 완료 이력 1건 유지 · 중복 집계 안 함).`,
      };
    }
    return {
      ok: true,
      idempotent: true,
      message: `‘${activity.title}’ 복습을 마쳤습니다(기존 완료 이력 1건 유지 · 중복 집계 안 함).`,
    };
  }

  const nextCheckpoints = { ...prev.learningCheckpoints };
  delete nextCheckpoints[key];

  return {
    ok: true,
    next: {
      ...prev,
      learningCheckpoints: nextCheckpoints,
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
    },
    message: `‘${activity.title}’ 미션을 완료했습니다(${channel === "space" ? "2.5D 가상 회사" : "일반 여정"}).`,
  };
}

export function buildAddActivityToDraftJourney(
  prev: DemoState,
  contentId: string,
  stageId: StageId,
  zoneId: ZoneId,
  required: boolean,
) {
  const content = prev.contents.find((c) => c.id === contentId);
  if (!content) {
    return { ok: false, message: "선택한 교육 콘텐츠를 찾을 수 없습니다." };
  }
  if (content.status !== "published") {
    return {
      ok: false,
      message: "미승인·미게시 콘텐츠는 온보딩 여정에 추가할 수 없습니다.",
    };
  }
  if (prev.draftJourney.activities.some((a) => a.contentId === contentId)) {
    return { ok: false, message: "이미 편집 중인 여정에 포함된 콘텐츠입니다." };
  }
  return {
    ok: true,
    next: {
      ...prev,
      draftJourney: {
        ...prev.draftJourney,
        activities: [
          ...prev.draftJourney.activities,
          {
            id: `act-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 4)}`,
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
    },
    message: `‘${content.title}’을(를) 여정 초안에 추가했습니다.`,
  };
}
