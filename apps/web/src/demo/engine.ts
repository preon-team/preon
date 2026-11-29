import type {
  ContentKind,
  DemoState,
  HireDocument,
  LearningCheckpoint,
  LearningContent,
  PreboardingConfig,
  ReviewStatus,
  RoleMode,
  StageId,
  SyntheticHire,
  WelcomeKitChoice,
  ZoneId,
} from "./contracts";
import { checkpointKey, isHireAssigned } from "./helpers";
import { createInitialDemoState } from "./seed";
import { parseDemoState } from "./validate";

export const STORAGE_KEY = "preon.demo.mvp.v1";
export const STORAGE_LOCK_NAME = "preon.demo.mvp.v1.write";

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export interface ExclusiveLockProvider {
  runExclusive<T>(lockName: string, fn: () => Promise<T> | T): Promise<T>;
}

export interface LoadStateResult {
  state: DemoState;
  recoveredFromCorruption: boolean;
}

export interface CommitResult {
  ok: boolean;
  kind:
    | "committed"
    | "conflict"
    | "storage_error"
    | "rejected"
    | "lock_unavailable";
  state: DemoState;
  message: string;
  idempotent?: boolean | undefined;
}

let writeSeq = 0;
let completedSyncCommitSeq = 0;

export function createWriteId(revision: number): string {
  writeSeq += 1;
  return `w-r${revision}-${Date.now().toString(36)}-${writeSeq.toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

/**
 * In-process FIFO lock provider intended ONLY for single-process deterministic
 * unit tests. Not used as a browser fallback for cross-tab Web Locks.
 */
export function createInMemoryLockProvider(): ExclusiveLockProvider {
  const queues = new Map<string, Promise<unknown>>();
  return {
    async runExclusive<T>(
      lockName: string,
      fn: () => Promise<T> | T,
    ): Promise<T> {
      const prev = queues.get(lockName) ?? Promise.resolve();
      let releaseCurrent!: () => void;
      const current = new Promise<void>((resolve) => {
        releaseCurrent = resolve;
      });
      const tail = prev.then(() => current);
      queues.set(lockName, tail);

      await prev;
      try {
        return await fn();
      } finally {
        releaseCurrent();
        if (queues.get(lockName) === tail) {
          queues.delete(lockName);
        }
      }
    },
  };
}

interface WebLocksApi {
  request<T>(
    name: string,
    options: { mode: "exclusive" },
    callback: () => Promise<T> | T,
  ): Promise<T>;
}

function getNavigatorLocks(): WebLocksApi | null {
  if (typeof navigator === "undefined") return null;
  const nav = navigator as unknown as { locks?: WebLocksApi | undefined };
  if (nav.locks && typeof nav.locks.request === "function") {
    return nav.locks;
  }
  return null;
}

export function isWebLocksSupported(): boolean {
  return getNavigatorLocks() !== null;
}

const LOCK_UNAVAILABLE_MESSAGE =
  "저장 차단: 현재 브라우저 환경은 탭 간 동시 쓰기 잠금(Web Locks API)을 지원하지 않아 데이터 손실 방지를 위해 저장을 거부했습니다. 최신 Chrome 또는 localhost 환경에서 실행해 주세요.";

/**
 * Origin-wide browser exclusive lock backed strictly by Web Locks API.
 * Throws if Web Locks is unavailable rather than falling back to an unsafe
 * tab-local queue.
 */
export function createBrowserLockProvider(): ExclusiveLockProvider | null {
  const locks = getNavigatorLocks();
  if (!locks) return null;
  return {
    async runExclusive<T>(
      lockName: string,
      fn: () => Promise<T> | T,
    ): Promise<T> {
      return locks.request(lockName, { mode: "exclusive" }, () => fn());
    },
  };
}

export function shouldSyncIncomingState(
  current: DemoState,
  incoming: DemoState,
  rawIncoming?: string,
): boolean {
  if (incoming.revision !== current.revision) return true;
  if (incoming.writeId !== current.writeId) return true;
  if (incoming.resetEpoch !== current.resetEpoch) return true;
  if (rawIncoming !== undefined) {
    return rawIncoming !== JSON.stringify(current);
  }
  return JSON.stringify(incoming) !== JSON.stringify(current);
}

export function preboardingConfigFingerprint(cfg: PreboardingConfig): string {
  return JSON.stringify(cfg);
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
    // Best-effort overwrite of corrupted or outdated schema entry.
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

function statesDiverged(disk: DemoState, expected: DemoState): boolean {
  return (
    disk.revision !== expected.revision ||
    disk.writeId !== expected.writeId ||
    disk.resetEpoch !== expected.resetEpoch
  );
}

const CONFLICT_MESSAGE =
  "다른 탭에서 상태가 먼저 갱신되어 최신 데이터로 동기화했습니다. 최신 상태를 확인한 뒤 다시 실행해 주세요.";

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
  const entryCommitSeq = completedSyncCommitSeq;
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
    statesDiverged(diskState, currentState)
  ) {
    return {
      ok: false,
      kind: "conflict",
      state: diskState,
      message: CONFLICT_MESSAGE,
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

  // Pre-write re-read guard: detects concurrent writer interleaving between initial read and setItem
  if (!options?.forceReset) {
    let preWriteDisk: DemoState | null = null;
    try {
      const preRaw = storage.getItem(STORAGE_KEY);
      if (preRaw !== null) {
        preWriteDisk = parseDemoState(preRaw);
      }
    } catch {
      return {
        ok: false,
        kind: "storage_error",
        state: currentState,
        message:
          "저장소 확인에 실패해 변경을 적용하지 않았습니다. 다시 시도해 주세요.",
      };
    }
    if (preWriteDisk && statesDiverged(preWriteDisk, currentState)) {
      return {
        ok: false,
        kind: "conflict",
        state: preWriteDisk,
        message: CONFLICT_MESSAGE,
      };
    }
    // Re-entrant synchronous interleaving guard: detects a commit that ran
    // inside the final pre-write getItem hook right before setItem.
    if (completedSyncCommitSeq !== entryCommitSeq) {
      const latestAfterRace = readValidDiskState(storage);
      return {
        ok: false,
        kind: "conflict",
        state: latestAfterRace ?? preWriteDisk ?? currentState,
        message: CONFLICT_MESSAGE,
      };
    }
  }

  const baseRevision = Math.max(
    currentState.revision,
    diskState?.revision ?? 0,
  );
  const nextRevision = baseRevision + 1;
  const nextState: DemoState = {
    ...draft.next,
    revision: nextRevision,
    writeId: createWriteId(nextRevision),
  };

  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(nextState));
  } catch {
    return {
      ok: false,
      kind: "storage_error",
      state: currentState,
      message:
        "저장 실패: 브라우저 저장소에 기록하지 못해 변경을 적용하지 않았습니다. 저장 공간을 확인한 뒤 다시 시도해 주세요.",
    };
  }

  completedSyncCommitSeq += 1;

  // Post-write read-back check: verifies our writeId actually won if another writer raced setItem
  const verifiedDisk = readValidDiskState(storage);
  if (verifiedDisk && verifiedDisk.writeId !== nextState.writeId) {
    return {
      ok: false,
      kind: "conflict",
      state: verifiedDisk,
      message: CONFLICT_MESSAGE,
    };
  }

  return {
    ok: true,
    kind: "committed",
    state: nextState,
    message: draft.message,
  };
}

export async function commitDemoMutationLocked(
  storage: StorageLike,
  currentState: DemoState,
  buildNext: (state: DemoState) => {
    ok: boolean;
    next?: DemoState | undefined;
    message: string;
    idempotent?: boolean | undefined;
  },
  options?: {
    forceReset?: boolean | undefined;
    lockProvider?: ExclusiveLockProvider | undefined;
    lockName?: string | undefined;
  },
): Promise<CommitResult> {
  const provider = options?.lockProvider ?? createBrowserLockProvider();
  if (!provider) {
    return {
      ok: false,
      kind: "lock_unavailable",
      state: currentState,
      message: LOCK_UNAVAILABLE_MESSAGE,
    };
  }
  const lockName = options?.lockName ?? STORAGE_LOCK_NAME;
  return provider.runExclusive(lockName, () =>
    commitDemoMutation(storage, currentState, buildNext, {
      forceReset: options?.forceReset,
    }),
  );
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
    writeId: createWriteId(nextRevision),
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
      message: "데이터가 초기화되어 이전 초안 생성 결과를 폐기했습니다.",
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
        "정민호 (HR)",
        "교육 초안 생성",
        `${content.title} (${kind}유형 · 초안 생성됨)`,
      ),
    },
    message: `${content.title} 초안을 생성했습니다. (${disclaimer})`,
  };
}

export function buildUpdateDraftSummary(
  prev: DemoState,
  contentId: string,
  title: string,
  summaryText: string,
  expectedVersion?: number,
  expectedEditRevision?: number,
) {
  const trimmedTitle = title.trim();
  const cards = summaryText
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);
  if (!trimmedTitle || cards.length === 0) {
    return {
      ok: false,
      message: "콘텐츠 제목과 최소 1개 이상의 요약 문장을 입력해 주세요.",
    };
  }
  const target = prev.contents.find((c) => c.id === contentId);
  if (!target) {
    return { ok: false, message: "콘텐츠를 찾을 수 없습니다." };
  }
  if (target.status !== "draft") {
    return {
      ok: false,
      message:
        "수정 거부: 이미 승인 또는 게시된 콘텐츠는 제자리에서 수정할 수 없습니다. 새 초안 버전을 생성해 검토·승인 후 게시해 주세요.",
    };
  }
  if (expectedVersion !== undefined && target.version !== expectedVersion) {
    return {
      ok: false,
      message:
        "버전 충돌: 해당 초안의 버전이 변경되었습니다. 최신 내용을 확인한 뒤 다시 편집해 주세요.",
    };
  }
  if (
    expectedEditRevision !== undefined &&
    target.editRevision !== expectedEditRevision
  ) {
    return {
      ok: false,
      message:
        "편집 충돌: 다른 탭에서 해당 초안이 먼저 수정되었습니다. ‘최신 초안 불러오기’로 최신 내용을 확인한 뒤 다시 저장해 주세요.",
    };
  }
  const updatedAt = nowFull();
  const nextEditRevision = target.editRevision + 1;
  return {
    ok: true,
    next: {
      ...prev,
      contents: prev.contents.map((c) =>
        c.id === contentId
          ? {
              ...c,
              title: trimmedTitle,
              summaryCards: cards,
              editRevision: nextEditRevision,
              updatedAt,
            }
          : c,
      ),
      auditLogs: appendAudit(
        prev,
        "CA",
        "정민호 (HR)",
        "초안 수정",
        `${trimmedTitle} (v${target.version} · 개정 r${nextEditRevision})`,
      ),
    },
    message: "초안 내용을 저장했습니다.",
  };
}

export function buildForkContentAsNewDraft(prev: DemoState, contentId: string) {
  const target = prev.contents.find((c) => c.id === contentId);
  if (!target) {
    return { ok: false, message: "원본 콘텐츠를 찾을 수 없습니다." };
  }
  const nextVersion = target.version + 1;
  const newId = `cnt-draft-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`;
  const forked: LearningContent = {
    ...target,
    id: newId,
    title: `${target.title} (v${nextVersion} 개정 초안)`,
    status: "draft",
    version: nextVersion,
    editRevision: 1,
    summaryCards: [...target.summaryCards],
    steps: target.steps.map((st) => ({
      ...st,
      choices: st.choices.map((ch) => ({ ...ch })),
    })),
    updatedAt: nowFull(),
  };
  return {
    ok: true,
    next: {
      ...prev,
      contents: [forked, ...prev.contents],
      auditLogs: appendAudit(
        prev,
        "CA",
        "정민호 (HR)",
        "새 초안 버전 생성",
        `${target.title} v${target.version} 기반 새 초안 v${nextVersion} 생성 (기존 게시본 불변)`,
      ),
    },
    message: `‘${target.title}’의 새 초안 버전(v${nextVersion})을 생성했습니다. 기존 게시본과 배정 이수는 그대로 유지됩니다.`,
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
    return { ok: false, message: "입사자 이름을 입력해 주세요." };
  }
  const journey =
    journeyVersion !== null
      ? prev.publishedJourneys.find((j) => j.version === journeyVersion)
      : null;
  if (journeyVersion !== null && !journey) {
    return { ok: false, message: "게시된 온보딩 여정을 찾을 수 없습니다." };
  }

  const hireId = `hire-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`;
  const cleanRole = roleTitle.trim() || "신규 입사자";
  const cleanDept = department.trim() || "프로덕트 디자인팀";
  const newHire: SyntheticHire = {
    id: hireId,
    code: `EMP-${2601 + prev.hires.length}`,
    name: cleanName,
    roleTitle: cleanRole,
    department: cleanDept,
    startDate: "2026-12-08",
    hrContactName: "정민호 매니저 (피플·운영팀)",
    offerSummary: `정규직 · 주 5일 유연근무(10시 코어타임) · ${cleanDept} ${cleanRole}`,
    offerAccepted: false,
    offerAcceptedAt: null,
    offerSignatureName: null,
    onboardingPhase: "preboarding",
    preboardingStep: 0,
    preboardingCompletedSteps: [],
    preboardingFinished: false,
    welcomeKitChoice: "none",
    assignedJourneyVersion: journey ? journey.version : null,
    assignedAt: journey ? nowFull() : null,
    spaceEnabled,
    assignedActivities: journey
      ? journey.activities.map((a) => ({ ...a }))
      : [],
    completions: {},
    discoveredSpaces: ["lobby"],
    checklist: [
      {
        id: `chk-${hireId}-1`,
        label: "오피스 출입 보안 카드 사전 신청",
        kind: "prep",
        completed: false,
      },
      {
        id: `chk-${hireId}-2`,
        label: "전자근로계약서 확인",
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
    title: "정보보안 서약서",
    required: true,
    category: "core",
    ownerLabel: "피플·운영팀",
    materialGuide: "서명 완료된 서약서 예시 파일(PDF) 업로드",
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
        "정민호 (HR)",
        journey ? "입사자 등록·최초 배정" : "입사자 등록 (배정 대기)",
        journey
          ? `${cleanName} 등록 및 여정 v${journey.version} 최초 배정 (가상 오피스 ${spaceEnabled ? "활성" : "비활성"})`
          : `${cleanName} 등록 (여정 배정 대기)`,
      ),
    },
    message: journey
      ? `${cleanName} 님을 등록하고 여정 v${journey.version}을 최초 배정했습니다.`
      : `${cleanName} 님을 배정 대기 상태로 등록했습니다.`,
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
      message: `배정 교체 제한: ${hire.name} 님은 이미 여정 v${hire.assignedJourneyVersion} 스냅샷이 확정되어 기존 배정·필수 분모를 교체할 수 없습니다. 미배정 입사자에게 최신 여정을 배정해 주세요.`,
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
        "정민호 (HR)",
        "최초 여정 배정",
        `${hire.name} 님에게 여정 v${journey.version} 최초 배정 확정 (필수 ${journey.activities.filter((a) => a.required).length}개 · 가상 오피스 ${spaceEnabled ? "활성" : "비활성"})`,
      ),
    },
    message: `${hire.name} 님에게 여정 v${journey.version}을 최초 배정했습니다.`,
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
      message: `${hire.name} 님의 2.5D 가상 오피스 설정이 이미 ${spaceEnabled ? "활성" : "비활성"} 상태입니다.`,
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
        "정민호 (HR)",
        "가상 오피스 모듈 설정",
        `${hire.name} 가상 오피스 ${spaceEnabled ? "활성화" : "비활성화"} (기존 배정 스냅샷 유지)`,
      ),
    },
    message: `${hire.name} 님의 2.5D 가상 오피스 모듈을 ${spaceEnabled ? "활성화" : "비활성화"}했습니다.`,
  };
}

function addUniqueStep(steps: number[], step: number): number[] {
  if (step < 0 || step > 5) return steps;
  return steps.includes(step) ? steps : [...steps, step].sort((a, b) => a - b);
}

export function buildSetPreboardingStep(
  prev: DemoState,
  hireId: string,
  step: number,
) {
  const hire = prev.hires.find((h) => h.id === hireId);
  if (!hire) return { ok: false, message: "입사자 정보를 찾을 수 없습니다." };
  const clamped = Math.max(0, Math.min(5, Math.floor(step)));
  if (hire.preboardingStep === clamped) {
    return { ok: true, idempotent: true, message: "" };
  }
  return {
    ok: true,
    next: {
      ...prev,
      hires: prev.hires.map((h) =>
        h.id === hireId ? { ...h, preboardingStep: clamped } : h,
      ),
    },
    message: "",
  };
}

export function buildCompletePreboardingStep(
  prev: DemoState,
  hireId: string,
  step: number,
  advanceToNext = true,
) {
  const hire = prev.hires.find((h) => h.id === hireId);
  if (!hire) return { ok: false, message: "입사자 정보를 찾을 수 없습니다." };
  const clamped = Math.max(0, Math.min(5, Math.floor(step)));
  const nextCompleted = addUniqueStep(hire.preboardingCompletedSteps, clamped);
  const nextStep = advanceToNext
    ? Math.min(5, Math.max(hire.preboardingStep, clamped + 1))
    : hire.preboardingStep;
  return {
    ok: true,
    next: {
      ...prev,
      hires: prev.hires.map((h) =>
        h.id === hireId
          ? {
              ...h,
              preboardingCompletedSteps: nextCompleted,
              preboardingStep: nextStep,
            }
          : h,
      ),
    },
    message: "",
  };
}

export function buildAcceptOffer(
  prev: DemoState,
  hireId: string,
  signatureName?: string,
) {
  const hire = prev.hires.find((h) => h.id === hireId);
  if (!hire) return { ok: false, message: "입사자 정보를 찾을 수 없습니다." };
  if (hire.offerAccepted) {
    return {
      ok: true,
      idempotent: true,
      message: "입사 제안 수락이 이미 완료되었습니다.",
    };
  }
  const confirmedName = (signatureName ?? hire.name).trim();
  if (!confirmedName) {
    return {
      ok: false,
      message: "확인용 성함을 입력한 뒤 입사 제안을 수락해 주세요.",
    };
  }
  const acceptedAt = nowFull();
  return {
    ok: true,
    next: {
      ...prev,
      hires: prev.hires.map((h) =>
        h.id === hireId
          ? {
              ...h,
              offerAccepted: true,
              offerAcceptedAt: acceptedAt,
              offerSignatureName: confirmedName,
              preboardingCompletedSteps: addUniqueStep(
                addUniqueStep(h.preboardingCompletedSteps, 0),
                1,
              ),
              preboardingStep: Math.max(h.preboardingStep, 2),
            }
          : h,
      ),
      auditLogs: appendAudit(
        prev,
        "EM",
        hire.name,
        "입사 제안 수락",
        `${hire.name} 님이 입사 제안을 수락했습니다 (확인자: ${confirmedName} · 외부 전자근로계약과 별도 단계).`,
      ),
    },
    message: "입사 제안을 수락했습니다! 한빛테크에 합류하신 것을 환영해요.",
  };
}

export function buildSelectWelcomeKit(
  prev: DemoState,
  hireId: string,
  choice: WelcomeKitChoice,
) {
  const hire = prev.hires.find((h) => h.id === hireId);
  if (!hire) return { ok: false, message: "입사자 정보를 찾을 수 없습니다." };
  if (choice === "none") {
    return { ok: false, message: "환영 선물 수령 방식을 선택해 주세요." };
  }
  return {
    ok: true,
    next: {
      ...prev,
      hires: prev.hires.map((h) =>
        h.id === hireId ? { ...h, welcomeKitChoice: choice } : h,
      ),
      auditLogs: appendAudit(
        prev,
        "EM",
        hire.name,
        "환영 선물 수령 선택",
        choice === "office_pickup"
          ? `${hire.name} 님이 첫 출근 당일 로비 현장 수령을 선택했습니다.`
          : `${hire.name} 님이 사전 발송 안내 체험을 선택했습니다 (실제 주소 미수집).`,
      ),
    },
    message:
      choice === "office_pickup"
        ? "첫 출근 당일 1층 로비 현장 수령으로 선택했습니다."
        : "사전 발송 안내 체험을 선택했습니다. 실제 배송지 정보는 수집하지 않습니다.",
  };
}

export function buildFinishPreboarding(prev: DemoState, hireId: string) {
  const hire = prev.hires.find((h) => h.id === hireId);
  if (!hire) return { ok: false, message: "입사자 정보를 찾을 수 없습니다." };
  if (!hire.offerAccepted) {
    return {
      ok: false,
      message: "입사 제안 수락을 먼저 완료한 뒤 프리보딩을 마무리할 수 있어요.",
    };
  }
  if (hire.preboardingFinished) {
    return {
      ok: true,
      idempotent: true,
      message: "입사 전 안내가 이미 완료되었습니다.",
    };
  }
  return {
    ok: true,
    next: {
      ...prev,
      hires: prev.hires.map((h) =>
        h.id === hireId
          ? {
              ...h,
              preboardingFinished: true,
              preboardingStep: 5,
              preboardingCompletedSteps: [0, 1, 2, 3, 4, 5],
            }
          : h,
      ),
      auditLogs: appendAudit(
        prev,
        "EM",
        hire.name,
        "프리보딩 완료",
        `${hire.name} 님이 입사 전 안내 6단계를 마쳤습니다 (서류 승인 여부는 담당자 검수 기준 유지).`,
      ),
    },
    message:
      "입사 전 준비를 마쳤어요! 이제 첫 출근 온보딩 여정으로 바로 이어갈 수 있습니다.",
  };
}

export function buildStartOnboardingPhase(prev: DemoState, hireId: string) {
  const hire = prev.hires.find((h) => h.id === hireId);
  if (!hire) return { ok: false, message: "입사자 정보를 찾을 수 없습니다." };
  if (!hire.offerAccepted) {
    return {
      ok: false,
      message:
        "전환 불가: 입사 제안 수락을 먼저 완료해야 온보딩 여정으로 전환할 수 있습니다. 2단계 ‘입사 제안’에서 수락을 완료해 주세요.",
    };
  }
  if (hire.onboardingPhase === "onboarding") {
    return {
      ok: true,
      idempotent: true,
      message: "이미 온보딩 단계로 진입했습니다.",
    };
  }
  return {
    ok: true,
    next: {
      ...prev,
      hires: prev.hires.map((h) =>
        h.id === hireId
          ? {
              ...h,
              onboardingPhase: "onboarding" as const,
              preboardingFinished: true,
              preboardingCompletedSteps: [0, 1, 2, 3, 4, 5],
            }
          : h,
      ),
      auditLogs: appendAudit(
        prev,
        "EM",
        hire.name,
        "온보딩 여정 진입",
        `${hire.name} 님이 유효 입사 제안 수락을 마친 뒤 첫 출근 · 온보딩 여정 단계로 전환했습니다.`,
      ),
    },
    message: `${hire.name} 님의 첫 출근 온보딩 여정을 시작합니다!`,
  };
}

export function buildUpdatePreboardingConfig(
  prev: DemoState,
  patch: Partial<PreboardingConfig>,
  options?: {
    expectedFingerprint?: string | undefined;
    forceOverwrite?: boolean | undefined;
  },
) {
  if (
    !options?.forceOverwrite &&
    options?.expectedFingerprint &&
    preboardingConfigFingerprint(prev.preboardingConfig) !==
      options.expectedFingerprint
  ) {
    return {
      ok: false,
      message:
        "설정 충돌: 다른 관리자 탭에서 프리보딩 설정이 먼저 저장되었습니다. 최신 설정을 불러오거나 덮어쓰기 저장을 선택해 주세요.",
    };
  }

  const nextConfig: PreboardingConfig = {
    ...prev.preboardingConfig,
    ...patch,
    welcomeHeadline: (
      patch.welcomeHeadline ?? prev.preboardingConfig.welcomeHeadline
    ).trim(),
    welcomeSubcopy: (
      patch.welcomeSubcopy ?? prev.preboardingConfig.welcomeSubcopy
    ).trim(),
    firstDayLocation: (
      patch.firstDayLocation ?? prev.preboardingConfig.firstDayLocation
    ).trim(),
    firstDayTime: (
      patch.firstDayTime ?? prev.preboardingConfig.firstDayTime
    ).trim(),
  };
  if (!nextConfig.welcomeHeadline) {
    return { ok: false, message: "환영 문구 제목을 입력해 주세요." };
  }
  return {
    ok: true,
    next: {
      ...prev,
      preboardingConfig: nextConfig,
      auditLogs: appendAudit(
        prev,
        "CA",
        "정민호 (HR)",
        "프리보딩 안내 설정 변경",
        `환영 문구·첫 출근 안내·웰컴 키트 설정을 업데이트해 입사자 화면에 반영했습니다.`,
      ),
    },
    message: "프리보딩 설정을 저장했습니다. 입사자 화면에 즉시 반영됩니다.",
  };
}

export function buildDiscoverSpace(
  prev: DemoState,
  hireId: string,
  spaceId: string,
) {
  const hire = prev.hires.find((h) => h.id === hireId);
  if (!hire) return { ok: false, message: "입사자 정보를 찾을 수 없습니다." };
  if (hire.discoveredSpaces.includes(spaceId)) {
    return { ok: true, idempotent: true, message: "" };
  }
  return {
    ok: true,
    next: {
      ...prev,
      hires: prev.hires.map((h) =>
        h.id === hireId
          ? { ...h, discoveredSpaces: [...h.discoveredSpaces, spaceId] }
          : h,
      ),
    },
    message: "",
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
  const cleanFile = fileName.trim() || `${doc.title}_v${nextVersion}.pdf`;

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
        simulateScanFail ? "서류 보안 검사 실패" : "서류 제출",
        `${doc.title} v${nextVersion} (${cleanFile}) → ${scanState === "passed" ? "검수 대기" : "보안 검사 실패(격리)"}`,
      ),
    },
    message: simulateScanFail
      ? `‘${doc.title}’ v${nextVersion} 파일이 보안 검사에서 격리되었습니다. 정상 파일로 다시 제출해 주세요.`
      : `‘${doc.title}’ v${nextVersion}을(를) 제출했습니다. 담당자 검수 후 승인 결과가 안내됩니다.`,
  };
}

export function buildSendResubmitNotice(prev: DemoState, docId: string) {
  if (prev.reviewerAccessMode === "unassigned") {
    return {
      ok: false,
      message:
        "403 접근 제한: 비지정 관리자는 재제출 안내를 발송할 수 없습니다.",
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
      message: `‘${doc.title}’ v${failedVersion} 재제출 안내가 이미 발송되었습니다 (안내 ID: ${existing.noticeId}).`,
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
        "정민호 (서류 검수자)",
        "재제출 안내 발송",
        `${doc.title} v${failedVersion} 재제출 안내 발송 (안내 ID: ${noticeId})`,
      ),
    },
    message: `‘${doc.title}’ v${failedVersion} 재제출 안내를 발송했습니다 (안내 ID: ${noticeId}).`,
  };
}

export function buildSaveLearningCheckpoint(
  prev: DemoState,
  checkpoint: Omit<LearningCheckpoint, "updatedAt">,
) {
  const hire = prev.hires.find((h) => h.id === checkpoint.hireId);
  if (!hire) return { ok: false, message: "입사자 정보를 찾을 수 없습니다." };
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
  if (!hire) return { ok: false, message: "입사자 정보를 찾을 수 없습니다." };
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
        message: `‘${activity.title}’ 복습을 마쳤습니다 (기존 이수 기록 유지).`,
      };
    }
    return {
      ok: true,
      idempotent: true,
      message: `‘${activity.title}’ 복습을 마쳤습니다 (기존 이수 기록 유지).`,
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
        "학습 이수",
        `${activity.title} 완료 (${channel === "space" ? "가상 오피스" : "일반 여정"} · 시도 ${attempts}회)`,
      ),
    },
    message: `‘${activity.title}’ 활동을 완료했습니다!`,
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
      message: "승인 및 게시가 완료된 콘텐츠만 여정에 추가할 수 있습니다.",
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
