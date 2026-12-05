import type {
  ActivityType,
  AttendanceRecord,
  AuditoriumCourseConfig,
  CompletionPolicy,
  ContentKind,
  DeliveryMode,
  DemoState,
  HireDocument,
  JourneyActivity,
  LearningCheckpoint,
  LearningContent,
  OnboardingCohort,
  OnboardingProgram,
  PreboardingConfig,
  ProgramStage,
  ReviewStatus,
  RoleMode,
  SpaceSpotId,
  StageId,
  SyntheticHire,
  VirtualSpaceOverride,
  WelcomeKitChoice,
  ZoneId,
} from "./contracts";
import {
  allocateSynchronousSeats,
  attendanceKey,
  AUDITORIUM_SEAT_CAPACITY,
  checkpointKey,
  getActivityTypeMeta,
  getValidProjectSubmission,
  isAdminConfirmedPolicy,
  isHireAssigned,
  legacyStageForDayOffset,
  resolveActivityMeta,
} from "./helpers";
import { createInitialDemoState } from "./seed";
import { migratePersistedDemoState, parseDemoState } from "./validate";

export const STORAGE_KEY = "preon.demo.mvp.v1";
export const STORAGE_LOCK_NAME = "preon.demo.mvp.v1.write";
export const STORAGE_CORRUPT_BACKUP_KEY = "preon.demo.mvp.v1.corrupt_backup";

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export interface ExclusiveLockProvider {
  runExclusive<T>(lockName: string, fn: () => Promise<T> | T): Promise<T>;
}

export type PendingBootstrapAction =
  "none" | "seed" | "migrate" | "corrupted_hold";

export interface LoadStateResult {
  state: DemoState;
  recoveredFromCorruption: boolean;
  migratedFromPriorV3: boolean;
  pendingAction: PendingBootstrapAction;
  corruptedRaw: string | null;
}

export interface InitializeStorageResult {
  ok: boolean;
  kind:
    | "valid"
    | "seeded"
    | "migrated"
    | "corrupted_pending_recovery"
    | "lock_unavailable"
    | "storage_error";
  state: DemoState;
  didWrite: boolean;
  corruptedRaw: string | null;
  message: string;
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

/** Calendar date of the synthetic workspace; every engine timestamp uses it. */
export const DEMO_TODAY_ISO = "2026-11-29";

export function nowFull(): string {
  return `${DEMO_TODAY_ISO} ${nowHHMM()}`;
}

export function appendAudit(
  prev: DemoState,
  actorRole: RoleMode,
  actorName: string,
  action: string,
  detail: string,
  adminContext?: DemoState["auditLogs"][number]["adminContext"],
) {
  return [
    {
      id: `aud-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      timestamp: nowHHMM(),
      actorRole,
      actorName,
      action,
      detail,
      ...(adminContext ? { adminContext } : {}),
    },
    ...prev.auditLogs,
  ].slice(0, 40);
}

/**
 * Pure read-only initial hydration. NEVER calls `storage.setItem`.
 * - Valid current payload -> returns as-is (`pendingAction: "none"`).
 * - Valid prior v3 payload (e.g. missing `editRevision`/`writeId`) -> returns
 *   deterministically migrated state preserving all business data (`pendingAction: "migrate"`).
 * - Empty storage -> returns initial seed in memory (`pendingAction: "seed"`).
 * - Corrupted payload -> returns safe seed in memory WITHOUT overwriting disk
 *   (`recoveredFromCorruption: true`, `pendingAction: "corrupted_hold"`).
 */
export function loadPersistedDemoState(storage: StorageLike): LoadStateResult {
  let raw: string | null;
  try {
    raw = storage.getItem(STORAGE_KEY);
  } catch {
    return {
      state: createInitialDemoState(),
      recoveredFromCorruption: false,
      migratedFromPriorV3: false,
      pendingAction: "none",
      corruptedRaw: null,
    };
  }

  if (raw === null) {
    return {
      state: createInitialDemoState(),
      recoveredFromCorruption: false,
      migratedFromPriorV3: false,
      pendingAction: "seed",
      corruptedRaw: null,
    };
  }

  const migrated = migratePersistedDemoState(raw);
  if (migrated) {
    return {
      state: migrated.state,
      recoveredFromCorruption: false,
      migratedFromPriorV3: migrated.migrated,
      pendingAction: migrated.migrated ? "migrate" : "none",
      corruptedRaw: null,
    };
  }

  return {
    state: createInitialDemoState(),
    recoveredFromCorruption: true,
    migratedFromPriorV3: false,
    pendingAction: "corrupted_hold",
    corruptedRaw: raw,
  };
}

/**
 * Origin-locked initialization for empty or prior-v3 storage.
 * - Fails closed with `didWrite: false` and 0 `setItem` calls when Web Locks is absent.
 * - Re-reads storage INSIDE the exclusive lock so concurrent tab boots or writes
 *   never clobber each other.
 * - Never silently overwrites corrupted data; returns `corrupted_pending_recovery`
 *   so the user can trigger explicit backup + recovery.
 */
export async function initializePersistedDemoStateLocked(
  storage: StorageLike,
  options?: {
    lockProvider?: ExclusiveLockProvider | undefined;
    lockName?: string | undefined;
  },
): Promise<InitializeStorageResult> {
  const preCheck = loadPersistedDemoState(storage);
  if (preCheck.pendingAction === "none") {
    return {
      ok: true,
      kind: "valid",
      state: preCheck.state,
      didWrite: false,
      corruptedRaw: null,
      message: "",
    };
  }

  const provider = options?.lockProvider ?? createBrowserLockProvider();
  if (!provider) {
    return {
      ok: false,
      kind: "lock_unavailable",
      state: preCheck.state,
      didWrite: false,
      corruptedRaw: preCheck.corruptedRaw,
      message: LOCK_UNAVAILABLE_MESSAGE,
    };
  }

  const lockName = options?.lockName ?? STORAGE_LOCK_NAME;
  return provider.runExclusive(lockName, () => {
    let raw: string | null;
    try {
      raw = storage.getItem(STORAGE_KEY);
    } catch {
      return {
        ok: false,
        kind: "storage_error" as const,
        state: createInitialDemoState(),
        didWrite: false,
        corruptedRaw: null,
        message:
          "저장소 접근에 실패해 읽기 전용 기본 상태로 표시합니다. 브라우저 저장소 설정을 확인해 주세요.",
      };
    }

    if (raw === null) {
      const fresh = createInitialDemoState();
      try {
        storage.setItem(STORAGE_KEY, JSON.stringify(fresh));
      } catch {
        return {
          ok: false,
          kind: "storage_error" as const,
          state: fresh,
          didWrite: false,
          corruptedRaw: null,
          message:
            "초기 데이터 저장에 실패해 읽기 전용 기본 상태로 표시합니다.",
        };
      }
      return {
        ok: true,
        kind: "seeded" as const,
        state: fresh,
        didWrite: true,
        corruptedRaw: null,
        message: "",
      };
    }

    const migrated = migratePersistedDemoState(raw);
    if (migrated) {
      if (!migrated.migrated) {
        return {
          ok: true,
          kind: "valid" as const,
          state: migrated.state,
          didWrite: false,
          corruptedRaw: null,
          message: "",
        };
      }
      try {
        storage.setItem(STORAGE_KEY, JSON.stringify(migrated.state));
      } catch {
        return {
          ok: false,
          kind: "storage_error" as const,
          state: migrated.state,
          didWrite: false,
          corruptedRaw: null,
          message:
            "이전 버전 데이터의 마이그레이션 저장에 실패했습니다. 기존 원본은 그대로 보존되었습니다.",
        };
      }
      return {
        ok: true,
        kind: "migrated" as const,
        state: migrated.state,
        didWrite: true,
        corruptedRaw: null,
        message:
          "저장된 데모를 최신 설정으로 불러왔습니다. 기존 진행·제출 기록은 유지됩니다.",
      };
    }

    // Corrupted payload: hold original raw string untouched until explicit user backup+recovery
    return {
      ok: true,
      kind: "corrupted_pending_recovery" as const,
      state: createInitialDemoState(),
      didWrite: false,
      corruptedRaw: raw,
      message:
        "저장된 데이터가 손상되어 원본을 덮어쓰지 않고 읽기 전용 기본 화면으로 열었습니다. ‘원본 백업 후 기본 상태로 복구’를 눌러 안전하게 복구할 수 있습니다.",
    };
  });
}

/**
 * Explicit user-approved recovery for corrupted storage, executed strictly inside
 * the origin Web Lock. Preserves the raw corrupted string in
 * `STORAGE_CORRUPT_BACKUP_KEY` before writing a fresh valid seed.
 */
export async function recoverCorruptedStateLocked(
  storage: StorageLike,
  currentState: DemoState,
  options?: {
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
  return provider.runExclusive(lockName, () => {
    let raw: string | null;
    try {
      raw = storage.getItem(STORAGE_KEY);
    } catch {
      return {
        ok: false,
        kind: "storage_error" as const,
        state: currentState,
        message: "저장소 접근에 실패해 복구를 진행하지 못했습니다.",
      };
    }

    if (raw !== null) {
      const migrated = migratePersistedDemoState(raw);
      if (migrated) {
        if (migrated.migrated) {
          try {
            storage.setItem(STORAGE_KEY, JSON.stringify(migrated.state));
          } catch {
            return {
              ok: false,
              kind: "storage_error" as const,
              state: migrated.state,
              message: "마이그레이션 저장에 실패했습니다.",
            };
          }
        }
        return {
          ok: true,
          kind: "committed" as const,
          state: migrated.state,
          message: "유효한 최신 저장 데이터를 확인해 복원했습니다.",
        };
      }

      try {
        storage.setItem(
          STORAGE_CORRUPT_BACKUP_KEY,
          JSON.stringify({
            backedUpAt: nowFull(),
            raw,
          }),
        );
      } catch {
        return {
          ok: false,
          kind: "storage_error" as const,
          state: currentState,
          message:
            "원본 백업 저장에 실패해 기존 손상 데이터를 덮어쓰지 않았습니다.",
        };
      }
    }

    const fresh = createInitialDemoState();
    try {
      storage.setItem(STORAGE_KEY, JSON.stringify(fresh));
    } catch {
      return {
        ok: false,
        kind: "storage_error" as const,
        state: currentState,
        message: "기본 상태 저장에 실패했습니다. 저장 공간을 확인해 주세요.",
      };
    }

    return {
      ok: true,
      kind: "committed" as const,
      state: fresh,
      message:
        "손상된 원본을 별도 백업 키에 보관하고 기본 시연 상태로 안전하게 복구했습니다.",
    };
  });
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
  let rawDisk: string | null;
  let diskState: DemoState | null = null;
  try {
    rawDisk = storage.getItem(STORAGE_KEY);
    if (rawDisk !== null) {
      diskState = parseDemoState(rawDisk);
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

  // Guard against silently overwriting unmigrated prior-v3 or unrecovered corrupted disk data
  if (!options?.forceReset && rawDisk !== null && diskState === null) {
    const migrated = migratePersistedDemoState(rawDisk);
    if (migrated) {
      return {
        ok: false,
        kind: "conflict",
        state: migrated.state,
        message:
          "이전 v3 저장 데이터를 감지해 기존 기록을 유지한 상태로 동기화했습니다. 확인 후 다시 실행해 주세요.",
      };
    }
    return {
      ok: false,
      kind: "rejected",
      state: currentState,
      message:
        "손상된 원본 데이터가 보관 대기 중이어서 변경을 저장하지 않았습니다. 상단의 ‘원본 백업 후 기본 상태로 복구’를 먼저 실행해 주세요.",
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

  // If forceReset is overwriting an unparseable disk entry, back it up first
  if (options?.forceReset && rawDisk !== null && diskState === null) {
    try {
      storage.setItem(
        STORAGE_CORRUPT_BACKUP_KEY,
        JSON.stringify({ backedUpAt: nowFull(), raw: rawDisk }),
      );
    } catch {
      return {
        ok: false,
        kind: "storage_error",
        state: currentState,
        message:
          "기존 원본 백업에 실패해 초기화를 중단했습니다. 저장 공간을 확인해 주세요.",
      };
    }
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
  const cleanDept = department.trim() || "공항 여객서비스";
  const newHire: SyntheticHire = {
    id: hireId,
    code: `EMP-${2601 + prev.hires.length}`,
    name: cleanName,
    roleTitle: cleanRole,
    department: cleanDept,
    startDate: "2026-12-08",
    hrContactName: "정민호 매니저 (피플팀)",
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
    ownerLabel: "피플팀",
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
    message: "입사 제안을 수락했습니다! 에어프레미아에 합류하신 것을 환영해요.",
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
          ? `${hire.name} 님이 첫 출근 당일 직접 수령을 선택했습니다.`
          : `${hire.name} 님이 사전 발송 안내 체험을 선택했습니다 (실제 주소 미수집).`,
      ),
    },
    message:
      choice === "office_pickup"
        ? "웰컴 키트를 첫 출근 때 직접 받는 것으로 저장했어요."
        : "웰컴 키트 배송 받기를 저장했어요. 발송 일정은 피플팀이 안내해요.",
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
        { hireId: doc.hireId, documentId: doc.id, occurredAt: new Date().toISOString(), version: nextVersion,
          before: doc.reviewStatus, after: reviewStatus },
      ),
    },
    message: simulateScanFail
      ? `‘${doc.title}’ v${nextVersion} 파일이 보안 검사에서 격리되었습니다. 정상 파일로 다시 제출해 주세요.`
      : `‘${doc.title}’ v${nextVersion}을(를) 제출했습니다. 담당자 검수 후 승인 결과가 안내됩니다.`,
  };
}

export function buildReviewSyntheticDocument(prev: DemoState, docId: string, decision: "approved" | "changes_requested", reason: string) {
  if (prev.reviewerAccessMode === "unassigned") {
    return {
      ok: false,
      message:
        "403 접근 제한: 비지정 관리자는 해당 입사 서류를 열람·검수할 수 없습니다.",
    };
  }
  const doc = prev.documents.find((d) => d.id === docId);
  if (!doc) return { ok: false, message: "404: 서류를 찾을 수 없습니다." };
  if (
    doc.latestReceivedVersion === 0 ||
    doc.latestReviewableVersion !== doc.latestReceivedVersion ||
    doc.scanState !== "passed"
  ) {
    return {
      ok: false,
      message:
        "검수 불가: 최신 접수본이 보안 검사를 통과하고 검수 가능본과 일치할 때만 검수할 수 있습니다.",
    };
  }
  if (
    decision === "approved" &&
    doc.reviewStatus === "approved" &&
    doc.latestApprovedVersion === doc.latestReviewableVersion
  ) {
    return {
      ok: true,
      idempotent: true,
      message: `‘${doc.title}’ v${doc.latestApprovedVersion}은(는) 이미 승인 완료 상태입니다.`,
    };
  }
  if (decision === "changes_requested" && !reason.trim()) {
    return { ok: false, message: "보완 요청 사유를 입력해 주세요." };
  }
  return {
    ok: true,
    next: {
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
        "정민호 (서류 검수자)",
        decision === "approved" ? "서류 승인" : "서류 보완 요청",
        `${doc.title} v${doc.latestReviewableVersion} → ${decision === "approved" ? "최종 승인" : `보완 요청 (${reason.trim()})`}`,
        { hireId: doc.hireId, documentId: doc.id, occurredAt: new Date().toISOString(), version: doc.latestReceivedVersion,
          before: doc.reviewStatus, after: decision },
      ),
    },
    message:
      decision === "approved"
        ? `‘${doc.title}’ v${doc.latestReviewableVersion}을(를) 승인했습니다.`
        : `‘${doc.title}’ v${doc.latestReviewableVersion}에 보완을 요청했습니다.`,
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
  if (hire.assignedJourneyVersion === null) {
    return {
      ok: false,
      message:
        "여정이 배정되지 않은 상태에서는 활동을 완료 처리할 수 없습니다.",
    };
  }
  const activity = hire.assignedActivities.find((a) => a.id === activityId);
  if (!activity) {
    return { ok: false, message: "배정된 미션을 찾을 수 없습니다." };
  }
  const linkedContent = prev.contents.find((c) => c.id === activity.contentId);
  if (!linkedContent || linkedContent.status !== "published") {
    return {
      ok: false,
      message:
        "게시되지 않은 교육 콘텐츠가 연결된 활동은 완료 처리할 수 없습니다.",
    };
  }
  const meta = resolveActivityMeta(activity);
  if (isAdminConfirmedPolicy(meta.completionPolicy)) {
    return {
      ok: false,
      message:
        meta.completionPolicy === "admin_review"
          ? "과제·프로젝트 활동은 제출 후 담당자 검토 확인을 거쳐 완료 반영됩니다."
          : "오프라인 교육 및 팀 미팅은 담당자의 출석 확인 후 완료 반영됩니다.",
    };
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

function syncActiveProgramDraft(
  prev: DemoState,
  updater: (prog: OnboardingProgram) => OnboardingProgram,
): DemoState {
  const updatedPrograms = prev.programs.map((p) =>
    p.id === prev.activeProgramId ? updater(p) : p,
  );
  const activeProg =
    updatedPrograms.find((p) => p.id === prev.activeProgramId) ??
    updatedPrograms[0]!;
  return {
    ...prev,
    programs: updatedPrograms,
    draftJourney: {
      ...prev.draftJourney,
      title: `${activeProg.name} (편집 중)`,
      programId: activeProg.id,
      stages: activeProg.stages.map((s) => ({ ...s })),
      activities: activeProg.draftActivities.map((a) => ({ ...a })),
    },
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
  const activeProg =
    prev.programs.find((p) => p.id === prev.activeProgramId) ??
    prev.programs[0];
  const matchedStage =
    activeProg?.stages.find((s) => s.legacyStageId === stageId) ??
    activeProg?.stages[0];
  const inferredType: ActivityType =
    zoneId === "auditorium"
      ? "auditorium"
      : content.ojtCode || content.kind === "C"
        ? "ojt_mission"
        : zoneId === "team-library"
          ? "office_explore"
          : "online_learning";
  const typeMeta = getActivityTypeMeta(inferredType);
  const newAct: JourneyActivity = {
    id: `act-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
    stageId,
    stageKey: matchedStage?.id,
    contentId: content.id,
    title: content.title,
    kind: content.kind,
    ojtCode: content.ojtCode,
    required,
    zoneId,
    activityType: inferredType,
    deliveryMode: typeMeta.defaultMode,
    dayOffset:
      matchedStage?.dayOffset ??
      (stageId === "day1" ? 0 : stageId === "week1" ? 1 : 7),
    startTime: "10:00",
    durationMinutes: typeMeta.defaultDuration,
    ownerName: typeMeta.defaultOwner,
    locationLabel: typeMeta.defaultLocation,
    completionPolicy: typeMeta.defaultPolicy,
    auditoriumCourseId:
      inferredType === "auditorium" ? "course-welcome" : undefined,
  };
  const next = syncActiveProgramDraft(prev, (prog) => ({
    ...prog,
    draftActivities: [...prog.draftActivities, newAct],
    dirty: true,
  }));
  return {
    ok: true,
    next,
    message: `‘${content.title}’을(를) 여정 초안에 추가했습니다.`,
  };
}

// ---------------------------------------------------------------------------
// PreOn MVP v4 — ADM-001 Workflow Designer Builders
// ---------------------------------------------------------------------------

export function buildSelectProgram(prev: DemoState, programId: string) {
  const prog = prev.programs.find((p) => p.id === programId);
  if (!prog)
    return { ok: false, message: "선택한 프로그램을 찾을 수 없습니다." };
  if (prev.activeProgramId === programId) {
    return { ok: true, idempotent: true, message: "" };
  }
  return {
    ok: true,
    next: {
      ...prev,
      activeProgramId: prog.id,
      draftJourney: {
        ...prev.draftJourney,
        title: `${prog.name} (편집 중)`,
        programId: prog.id,
        stages: prog.stages.map((s) => ({ ...s })),
        activities: prog.draftActivities.map((a) => ({ ...a })),
      },
    },
    message: `‘${prog.name}’ 프로그램으로 전환했습니다.`,
  };
}

export function buildCreateProgram(
  prev: DemoState,
  name: string,
  description = "",
) {
  const cleanName = name.trim();
  if (!cleanName) {
    return { ok: false, message: "새 온보딩 프로그램 이름을 입력해 주세요." };
  }
  const progId = `prog-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`;
  const stages: ProgramStage[] = [
    {
      id: `${progId}-s1`,
      title: "Day 1 · 회사 이해",
      dayOffset: 0,
      durationDays: 1,
      legacyStageId: "day1",
    },
    {
      id: `${progId}-s2`,
      title: "Day 2 · 조직 적응",
      dayOffset: 1,
      durationDays: 1,
      legacyStageId: "week1",
    },
    {
      id: `${progId}-s3`,
      title: "Day 3 · 실무 경험",
      dayOffset: 2,
      durationDays: 2,
      legacyStageId: "week1",
    },
  ];
  const newProg: OnboardingProgram = {
    id: progId,
    name: cleanName,
    description:
      description.trim() ||
      "기업 맞춤형 신규 입사자 온보딩 프로그램 초안입니다.",
    stages,
    draftActivities: [],
    dirty: true,
    savedAt: null,
    publishedVersions: [],
  };
  return {
    ok: true,
    next: {
      ...prev,
      programs: [newProg, ...prev.programs],
      activeProgramId: progId,
      draftJourney: {
        ...prev.draftJourney,
        title: `${cleanName} (편집 중)`,
        programId: progId,
        stages: stages.map((s) => ({ ...s })),
        activities: [],
      },
      auditLogs: appendAudit(
        prev,
        "CA",
        "정민호 (HR)",
        "온보딩 프로그램 생성",
        `${cleanName} 프로그램 생성`,
      ),
    },
    message: `새 온보딩 프로그램 ‘${cleanName}’을(를) 생성했습니다.`,
  };
}

export function buildDuplicateProgram(
  prev: DemoState,
  sourceProgramId: string,
) {
  const source = prev.programs.find((p) => p.id === sourceProgramId);
  if (!source) {
    return { ok: false, message: "복제할 프로그램을 찾을 수 없습니다." };
  }
  const progId = `prog-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`;
  const stageIdMap = new Map<string, string>();
  const clonedStages: ProgramStage[] = source.stages.map((s, idx) => {
    const nextId = `${progId}-s${idx + 1}`;
    stageIdMap.set(s.id, nextId);
    return { ...s, id: nextId };
  });
  const clonedActs: JourneyActivity[] = source.draftActivities.map(
    (a, idx) => ({
      ...a,
      id: `act-${progId.slice(-5)}-${idx + 1}`,
      stageKey: a.stageKey
        ? (stageIdMap.get(a.stageKey) ?? clonedStages[0]?.id)
        : clonedStages[0]?.id,
    }),
  );
  const copyName = `${source.name} (복사본)`;
  const duplicated: OnboardingProgram = {
    id: progId,
    name: copyName,
    description: source.description,
    stages: clonedStages,
    draftActivities: clonedActs,
    dirty: true,
    savedAt: null,
    publishedVersions: [],
  };
  return {
    ok: true,
    next: {
      ...prev,
      programs: [duplicated, ...prev.programs],
      activeProgramId: progId,
      draftJourney: {
        ...prev.draftJourney,
        title: `${copyName} (편집 중)`,
        programId: progId,
        stages: clonedStages.map((s) => ({ ...s })),
        activities: clonedActs.map((a) => ({ ...a })),
      },
      auditLogs: appendAudit(
        prev,
        "CA",
        "정민호 (HR)",
        "온보딩 프로그램 복제",
        `${source.name} → ${copyName} 복제`,
      ),
    },
    message: `‘${copyName}’ 프로그램을 복제했습니다.`,
  };
}

export function buildRenameProgram(
  prev: DemoState,
  programId: string,
  nextName: string,
  nextDescription?: string,
) {
  const cleanName = nextName.trim();
  if (!cleanName) {
    return { ok: false, message: "프로그램 이름을 입력해 주세요." };
  }
  if (!prev.programs.some((p) => p.id === programId)) {
    return { ok: false, message: "프로그램을 찾을 수 없습니다." };
  }
  const updatedPrograms = prev.programs.map((p) =>
    p.id === programId
      ? {
          ...p,
          name: cleanName,
          description:
            nextDescription !== undefined
              ? nextDescription.trim()
              : p.description,
          dirty: true,
        }
      : p,
  );
  const nextDraftJourney =
    prev.activeProgramId === programId
      ? { ...prev.draftJourney, title: `${cleanName} (편집 중)` }
      : prev.draftJourney;
  return {
    ok: true,
    next: {
      ...prev,
      programs: updatedPrograms,
      draftJourney: nextDraftJourney,
    },
    message: `프로그램 이름을 ‘${cleanName}’(으)로 변경했습니다.`,
  };
}

export function buildAddProgramStage(
  prev: DemoState,
  title: string,
  dayOffset: number,
  durationDays: number,
) {
  const cleanTitle = title.trim();
  if (!cleanTitle) {
    return { ok: false, message: "교육 단계 이름을 입력해 주세요." };
  }
  if (
    !Number.isInteger(dayOffset) ||
    !Number.isInteger(durationDays) ||
    durationDays < 1
  ) {
    return {
      ok: false,
      message: "시작일과 기간(1일 이상)을 올바르게 입력해 주세요.",
    };
  }
  const stage: ProgramStage = {
    id: `stg-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 4)}`,
    title: cleanTitle,
    dayOffset,
    durationDays,
    legacyStageId: legacyStageForDayOffset(dayOffset),
  };
  const next = syncActiveProgramDraft(prev, (prog) => ({
    ...prog,
    stages: [...prog.stages, stage],
    dirty: true,
  }));
  return {
    ok: true,
    next,
    message: `교육 단계 ‘${cleanTitle}’을(를) 추가했습니다.`,
  };
}

export function buildUpdateProgramStage(
  prev: DemoState,
  stageId: string,
  title: string,
  dayOffset: number,
  durationDays: number,
) {
  const cleanTitle = title.trim();
  if (
    !cleanTitle ||
    !Number.isInteger(dayOffset) ||
    !Number.isInteger(durationDays) ||
    durationDays < 1
  ) {
    return {
      ok: false,
      message: "단계 이름과 유효한 시작일·기간을 입력해 주세요.",
    };
  }
  const legacyStageId = legacyStageForDayOffset(dayOffset);
  const next = syncActiveProgramDraft(prev, (prog) => ({
    ...prog,
    stages: prog.stages.map((s) =>
      s.id === stageId
        ? { ...s, title: cleanTitle, dayOffset, durationDays, legacyStageId }
        : s,
    ),
    draftActivities: prog.draftActivities.map((a) =>
      a.stageKey === stageId ? { ...a, stageId: legacyStageId, dayOffset } : a,
    ),
    dirty: true,
  }));
  return {
    ok: true,
    next,
    message: `단계 ‘${cleanTitle}’ 설정을 수정했습니다.`,
  };
}

export function buildDeleteProgramStage(prev: DemoState, stageId: string) {
  const active = prev.programs.find((p) => p.id === prev.activeProgramId);
  if (!active || active.stages.length <= 1) {
    return {
      ok: false,
      message: "프로그램에는 최소 1개 이상의 교육 단계가 필요합니다.",
    };
  }
  const remaining = active.stages.filter((s) => s.id !== stageId);
  const fallbackStage = remaining[0]!;
  const next = syncActiveProgramDraft(prev, (prog) => ({
    ...prog,
    stages: remaining,
    draftActivities: prog.draftActivities.map((a) =>
      a.stageKey === stageId
        ? {
            ...a,
            stageKey: fallbackStage.id,
            stageId: fallbackStage.legacyStageId,
            dayOffset: fallbackStage.dayOffset,
          }
        : a,
    ),
    dirty: true,
  }));
  return {
    ok: true,
    next,
    message: "단계를 삭제했습니다. 포함되었던 활동은 첫 단계로 이동되었습니다.",
  };
}

export function buildMoveProgramStage(
  prev: DemoState,
  stageId: string,
  direction: "up" | "down",
) {
  const active = prev.programs.find((p) => p.id === prev.activeProgramId);
  if (!active) return { ok: false, message: "프로그램을 찾을 수 없습니다." };
  const idx = active.stages.findIndex((s) => s.id === stageId);
  const targetIdx = direction === "up" ? idx - 1 : idx + 1;
  if (idx < 0 || targetIdx < 0 || targetIdx >= active.stages.length) {
    return {
      ok: false,
      message: "해당 방향으로 단계를 더 이동할 수 없습니다.",
    };
  }
  const reordered = [...active.stages];
  const [moved] = reordered.splice(idx, 1);
  reordered.splice(targetIdx, 0, moved!);
  const next = syncActiveProgramDraft(prev, (prog) => ({
    ...prog,
    stages: reordered,
    dirty: true,
  }));
  return { ok: true, next, message: "단계 순서를 변경했습니다." };
}

export function buildAddBuilderActivity(
  prev: DemoState,
  params: {
    activityType: ActivityType;
    stageKey: string;
    contentId?: string | undefined;
    title?: string | undefined;
    required?: boolean | undefined;
    auditoriumCourseId?: string | undefined;
  },
) {
  const active = prev.programs.find((p) => p.id === prev.activeProgramId);
  if (!active)
    return { ok: false, message: "활성 프로그램을 찾을 수 없습니다." };
  const stage =
    active.stages.find((s) => s.id === params.stageKey) ?? active.stages[0];
  if (!stage) return { ok: false, message: "대상 단계를 찾을 수 없습니다." };

  const meta = getActivityTypeMeta(params.activityType);
  const publishedContents = prev.contents.filter(
    (c) => c.status === "published",
  );
  const requestedContent = params.contentId
    ? prev.contents.find((c) => c.id === params.contentId)
    : undefined;

  if (requestedContent && requestedContent.status !== "published") {
    return {
      ok: false,
      message: "승인 및 게시가 완료된 교육 콘텐츠만 활동에 연결할 수 있습니다.",
    };
  }

  const defaultContent =
    requestedContent ??
    (params.activityType === "ojt_mission"
      ? (publishedContents.find((c) => c.ojtCode) ?? publishedContents[0])
      : params.activityType === "auditorium"
        ? (publishedContents.find((c) => c.id === "cnt-welcome") ??
          publishedContents[0])
        : (publishedContents.find((c) => c.id === "cnt-collab") ??
          publishedContents[0]));

  if (!defaultContent) {
    return {
      ok: false,
      message: "게시된 교육 콘텐츠가 없어 활동을 추가할 수 없습니다.",
    };
  }

  const actId = `act-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`;
  const courseIds = Object.keys(prev.virtualSpaces.draftCourses);
  const auditoriumCourseId =
    params.activityType === "auditorium"
      ? (params.auditoriumCourseId ??
        (active.draftActivities.some(
          (a) => a.auditoriumCourseId === "course-welcome",
        ) && courseIds.includes("course-collab-townhall")
          ? "course-collab-townhall"
          : (courseIds[0] ?? "course-welcome")))
      : undefined;

  const newActivity: JourneyActivity = {
    id: actId,
    stageId: stage.legacyStageId,
    stageKey: stage.id,
    contentId: defaultContent.id,
    title:
      params.title?.trim() ||
      (params.contentId ? defaultContent.title : meta.label),
    kind: defaultContent.kind,
    ojtCode:
      params.activityType === "ojt_mission"
        ? defaultContent.ojtCode
        : undefined,
    required: params.required ?? true,
    zoneId: meta.defaultZoneId,
    activityType: params.activityType,
    deliveryMode: meta.defaultMode,
    dayOffset: stage.dayOffset,
    startTime:
      params.activityType === "auditorium"
        ? "09:30"
        : meta.defaultMode === "offline"
          ? "14:00"
          : "10:30",
    durationMinutes: meta.defaultDuration,
    ownerName: meta.defaultOwner,
    locationLabel: meta.defaultLocation,
    completionPolicy: meta.defaultPolicy,
    auditoriumCourseId,
    description: meta.description,
  };

  const next = syncActiveProgramDraft(prev, (prog) => ({
    ...prog,
    draftActivities: [...prog.draftActivities, newActivity],
    dirty: true,
  }));
  return {
    ok: true,
    next,
    message: `‘${newActivity.title}’ 활동을 ‘${stage.title}’ 단계에 추가했습니다.`,
  };
}

export function buildUpdateBuilderActivity(
  prev: DemoState,
  activityId: string,
  patch: Partial<{
    title: string;
    stageKey: string;
    contentId: string;
    activityType: ActivityType;
    deliveryMode: DeliveryMode;
    dayOffset: number;
    startTime: string;
    durationMinutes: number;
    ownerName: string;
    locationLabel: string;
    zoneId: ZoneId;
    required: boolean;
    completionPolicy: CompletionPolicy;
    auditoriumCourseId: string;
    description: string;
  }>,
) {
  const active = prev.programs.find((p) => p.id === prev.activeProgramId);
  if (!active) return { ok: false, message: "프로그램을 찾을 수 없습니다." };
  const target = active.draftActivities.find((a) => a.id === activityId);
  if (!target) return { ok: false, message: "수정할 활동을 찾을 수 없습니다." };

  let nextContent = prev.contents.find((c) => c.id === target.contentId);
  if (patch.contentId !== undefined) {
    const candidate = prev.contents.find((c) => c.id === patch.contentId);
    if (!candidate || candidate.status !== "published") {
      return {
        ok: false,
        message: "게시 완료된 교육 콘텐츠만 연결할 수 있습니다.",
      };
    }
    nextContent = candidate;
  }

  const nextTitle =
    patch.title !== undefined ? patch.title.trim() : target.title;
  if (!nextTitle) {
    return { ok: false, message: "활동 이름을 입력해 주세요." };
  }

  const nextStage =
    patch.stageKey !== undefined
      ? active.stages.find((s) => s.id === patch.stageKey)
      : active.stages.find((s) => s.id === target.stageKey);

  const nextDayOffset =
    patch.dayOffset !== undefined
      ? patch.dayOffset
      : patch.stageKey !== undefined && nextStage
        ? nextStage.dayOffset
        : (target.dayOffset ?? nextStage?.dayOffset ?? 0);

  const nextDuration =
    patch.durationMinutes !== undefined
      ? Math.max(5, Math.floor(patch.durationMinutes))
      : target.durationMinutes;

  const nextType =
    patch.activityType ?? resolveActivityMeta(target).activityType;
  const typeMeta = getActivityTypeMeta(nextType);

  const updated: JourneyActivity = {
    ...target,
    title: nextTitle,
    stageKey: nextStage?.id ?? target.stageKey,
    stageId: nextStage?.legacyStageId ?? legacyStageForDayOffset(nextDayOffset),
    contentId: nextContent?.id ?? target.contentId,
    kind: nextContent?.kind ?? target.kind,
    ojtCode: nextType === "ojt_mission" ? nextContent?.ojtCode : target.ojtCode,
    activityType: nextType,
    deliveryMode:
      patch.deliveryMode ??
      (patch.activityType ? typeMeta.defaultMode : target.deliveryMode),
    dayOffset: nextDayOffset,
    startTime:
      patch.startTime !== undefined ? patch.startTime : target.startTime,
    durationMinutes: nextDuration,
    ownerName:
      patch.ownerName !== undefined ? patch.ownerName.trim() : target.ownerName,
    locationLabel:
      patch.locationLabel !== undefined
        ? patch.locationLabel.trim()
        : target.locationLabel,
    zoneId:
      patch.zoneId ??
      (nextType === "auditorium" ? "auditorium" : target.zoneId),
    required: patch.required !== undefined ? patch.required : target.required,
    completionPolicy:
      patch.completionPolicy ??
      (patch.activityType ? typeMeta.defaultPolicy : target.completionPolicy),
    auditoriumCourseId:
      nextType === "auditorium"
        ? (patch.auditoriumCourseId ??
          target.auditoriumCourseId ??
          "course-welcome")
        : undefined,
    description:
      patch.description !== undefined ? patch.description : target.description,
  };

  const next = syncActiveProgramDraft(prev, (prog) => ({
    ...prog,
    draftActivities: prog.draftActivities.map((a) =>
      a.id === activityId ? updated : a,
    ),
    dirty: true,
  }));

  return { ok: true, next, message: "" };
}

export function buildDuplicateBuilderActivity(
  prev: DemoState,
  activityId: string,
) {
  const active = prev.programs.find((p) => p.id === prev.activeProgramId);
  if (!active) return { ok: false, message: "프로그램을 찾을 수 없습니다." };
  const idx = active.draftActivities.findIndex((a) => a.id === activityId);
  if (idx < 0) return { ok: false, message: "복제할 활동을 찾을 수 없습니다." };
  const src = active.draftActivities[idx]!;
  const clone: JourneyActivity = {
    ...src,
    id: `act-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
    title: `${src.title} (복사본)`,
  };
  const list = [...active.draftActivities];
  list.splice(idx + 1, 0, clone);
  const next = syncActiveProgramDraft(prev, (prog) => ({
    ...prog,
    draftActivities: list,
    dirty: true,
  }));
  return {
    ok: true,
    next,
    message: `‘${src.title}’ 활동을 복제했습니다.`,
  };
}

export function buildRemoveBuilderActivity(
  prev: DemoState,
  activityId: string,
) {
  const active = prev.programs.find((p) => p.id === prev.activeProgramId);
  if (!active) return { ok: false, message: "프로그램을 찾을 수 없습니다." };
  const target = active.draftActivities.find((a) => a.id === activityId);
  if (!target) return { ok: false, message: "삭제할 활동을 찾을 수 없습니다." };
  const next = syncActiveProgramDraft(prev, (prog) => ({
    ...prog,
    draftActivities: prog.draftActivities.filter((a) => a.id !== activityId),
    dirty: true,
  }));
  return {
    ok: true,
    next,
    message: `‘${target.title}’ 활동을 편집 초안에서 삭제했습니다.`,
  };
}

export function buildMoveBuilderActivity(
  prev: DemoState,
  activityId: string,
  targetStageKey: string,
  beforeActivityId?: string | null,
) {
  const active = prev.programs.find((p) => p.id === prev.activeProgramId);
  if (!active) return { ok: false, message: "프로그램을 찾을 수 없습니다." };
  const target = active.draftActivities.find((a) => a.id === activityId);
  const stage = active.stages.find((s) => s.id === targetStageKey);
  if (!target || !stage) {
    return {
      ok: false,
      message: "이동 대상 활동 또는 단계를 찾을 수 없습니다.",
    };
  }
  if (beforeActivityId === activityId) {
    return { ok: true, idempotent: true, message: "" };
  }
  const updated: JourneyActivity = {
    ...target,
    stageKey: stage.id,
    stageId: stage.legacyStageId,
    dayOffset: stage.dayOffset,
  };
  const remaining = active.draftActivities.filter((a) => a.id !== activityId);
  if (beforeActivityId) {
    const insertIdx = remaining.findIndex((a) => a.id === beforeActivityId);
    if (insertIdx >= 0) {
      remaining.splice(insertIdx, 0, updated);
    } else {
      remaining.push(updated);
    }
  } else {
    remaining.push(updated);
  }
  const next = syncActiveProgramDraft(prev, (prog) => ({
    ...prog,
    draftActivities: remaining,
    dirty: true,
  }));
  return { ok: true, next, message: "" };
}

export function buildSaveActiveProgramDraft(prev: DemoState) {
  const active = prev.programs.find((p) => p.id === prev.activeProgramId);
  if (!active)
    return { ok: false, message: "저장할 프로그램을 찾을 수 없습니다." };
  const savedAt = nowFull();
  const next = syncActiveProgramDraft(prev, (prog) => ({
    ...prog,
    savedAt,
  }));
  return {
    ok: true,
    next: {
      ...next,
      auditLogs: appendAudit(
        prev,
        "CA",
        "정민호 (HR)",
        "프로그램 초안 저장",
        `${active.name} 초안 저장 (${active.stages.length}단계 · 활동 ${active.draftActivities.length}개)`,
      ),
    },
    message: `‘${active.name}’ 편집 초안을 저장했습니다.`,
  };
}

export function validateProgramForPublish(
  state: DemoState,
  program: OnboardingProgram,
): string[] {
  const errors: string[] = [];
  if (program.stages.length === 0) {
    errors.push("최소 1개 이상의 교육 단계가 필요합니다.");
  }
  if (program.draftActivities.length === 0) {
    errors.push("최소 1개 이상의 교육 활동을 배치해 주세요.");
  }
  const requiredCount = program.draftActivities.filter(
    (a) => a.required,
  ).length;
  if (requiredCount < 1) {
    errors.push(
      "유효한 필수 활동이 0개입니다. 최소 1개 이상을 필수로 지정하세요.",
    );
  }
  for (const act of program.draftActivities) {
    if (!act.title.trim()) {
      errors.push("활동 이름이 비어 있는 항목이 있습니다.");
    }
    const content = state.contents.find((c) => c.id === act.contentId);
    if (!content) {
      errors.push(`‘${act.title}’에 연결된 교육 콘텐츠를 찾을 수 없습니다.`);
    } else if (content.status !== "published") {
      errors.push(
        `‘${act.title}’에 미게시 콘텐츠(${content.title})가 연결되어 있습니다. 교육 스튜디오에서 승인·게시 후 연결하세요.`,
      );
    }
    const meta = resolveActivityMeta(act);
    if (meta.activityType === "auditorium") {
      const cid = act.auditoriumCourseId ?? "course-welcome";
      const course = state.virtualSpaces.draftCourses[cid];
      if (!course || course.sessions.length === 0) {
        errors.push(`‘${act.title}’의 대강의장 세션 구성이 비어 있습니다.`);
      }
    }
  }
  return errors;
}

export function buildPublishActiveProgram(
  prev: DemoState,
  titleOverride?: string,
) {
  const active = prev.programs.find((p) => p.id === prev.activeProgramId);
  if (!active)
    return { ok: false, message: "게시할 프로그램을 찾을 수 없습니다." };

  const errors = validateProgramForPublish(prev, active);
  if (errors.length > 0) {
    return { ok: false, message: `게시 차단: ${errors[0]}` };
  }

  const nextVersion =
    Math.max(0, ...prev.publishedJourneys.map((j) => j.version)) + 1;
  const cleanTitle = (
    titleOverride?.trim() || `${active.name} v${nextVersion}`
  ).replace(" (편집 중)", "");
  const publishedAt = nowFull();

  // Snapshot both activities, custom stages, and current auditorium/room templates for version consistency!
  const coursesSnapshot: Record<string, AuditoriumCourseConfig> =
    Object.fromEntries(
      Object.entries(prev.virtualSpaces.draftCourses).map(([k, c]) => [
        k,
        {
          ...c,
          sessions: c.sessions.map((s) => ({ ...s, bullets: [...s.bullets] })),
        },
      ]),
    );
  const roomsSnapshot: Record<string, VirtualSpaceOverride> =
    Object.fromEntries(
      Object.entries(prev.virtualSpaces.draftRooms).map(([k, r]) => [
        k,
        { ...r },
      ]),
    );

  const snapshotActivities = active.draftActivities.map((a) => ({ ...a }));
  const snapshotStages = active.stages.map((s) => ({ ...s }));

  const newPublished = {
    version: nextVersion,
    title: cleanTitle,
    published: true,
    publishedAt,
    activities: snapshotActivities,
    programId: active.id,
    stages: snapshotStages,
    auditoriumCoursesSnapshot: coursesSnapshot,
    spaceOverridesSnapshot: roomsSnapshot,
  };

  const nextPrograms = prev.programs.map((p) =>
    p.id === active.id
      ? {
          ...p,
          dirty: false,
          savedAt: publishedAt,
          publishedVersions: [nextVersion, ...p.publishedVersions],
        }
      : p,
  );

  return {
    ok: true,
    next: {
      ...prev,
      programs: nextPrograms,
      publishedJourneys: [newPublished, ...prev.publishedJourneys],
      draftJourney: {
        version: nextVersion + 1,
        title: `${active.name} (v${nextVersion + 1} 편집 중)`,
        published: false,
        publishedAt: null,
        activities: snapshotActivities.map((a) => ({ ...a })),
        programId: active.id,
        stages: snapshotStages.map((s) => ({ ...s })),
      },
      virtualSpaces: {
        ...prev.virtualSpaces,
        publishedRooms: roomsSnapshot,
        publishedCourses: coursesSnapshot,
        dirty: false,
        lastPublishedAt: publishedAt,
      },
      auditLogs: appendAudit(
        prev,
        "CA",
        "정민호 (HR)",
        "온보딩 프로그램 게시",
        `${cleanTitle} (v${nextVersion}) 게시 완료 · 기존 배정자 스냅샷 보존`,
      ),
    },
    message: `‘${cleanTitle}’(v${nextVersion})을 게시했습니다. 입사자 및 기수 관리에서 미배정 대상에게 배정할 수 있습니다.`,
  };
}

// ---------------------------------------------------------------------------
// PreOn MVP v4 — ADM-004 Virtual Spaces & Auditorium Session Editor Builders
// ---------------------------------------------------------------------------

export function buildUpdateVirtualRoomDraft(
  prev: DemoState,
  roomId: SpaceSpotId,
  patch: Partial<Omit<VirtualSpaceOverride, "roomId">>,
) {
  const existing = prev.virtualSpaces.draftRooms[roomId];
  if (!existing) {
    return {
      ok: false,
      message: "선택한 가상 오피스 공간을 찾을 수 없습니다.",
    };
  }
  const nextLabel =
    patch.label !== undefined ? patch.label.trim() : existing.label;
  if (!nextLabel) {
    return { ok: false, message: "공간 이름을 입력해 주세요." };
  }
  if (patch.linkedContentId) {
    const content = prev.contents.find((c) => c.id === patch.linkedContentId);
    if (!content || content.status !== "published") {
      return {
        ok: false,
        message: "게시 완료된 교육 콘텐츠만 공간에 연결할 수 있습니다.",
      };
    }
  }
  const updated: VirtualSpaceOverride = {
    ...existing,
    ...patch,
    roomId,
    label: nextLabel,
    shortTag:
      patch.shortTag !== undefined
        ? patch.shortTag.trim() || existing.shortTag
        : existing.shortTag,
  };
  return {
    ok: true,
    next: {
      ...prev,
      virtualSpaces: {
        ...prev.virtualSpaces,
        draftRooms: {
          ...prev.virtualSpaces.draftRooms,
          [roomId]: updated,
        },
        dirty: true,
      },
    },
    message: `‘${updated.label}’ 공간 초안을 저장했습니다. 게시하면 입사자 가상 오피스에 반영됩니다.`,
  };
}

export function buildUpdateAuditoriumCourseDraft(
  prev: DemoState,
  course: AuditoriumCourseConfig,
) {
  if (!course.title.trim()) {
    return { ok: false, message: "대강의장 프로그램 제목을 입력해 주세요." };
  }
  if (course.sessions.length === 0) {
    return {
      ok: false,
      message: "최소 1개 이상의 대강의장 세션이 필요합니다.",
    };
  }
  const linked = prev.contents.find((c) => c.id === course.linkedContentId);
  if (!linked || linked.status !== "published") {
    return {
      ok: false,
      message: "게시된 교육 콘텐츠를 대강의장 대표 콘텐츠로 연결해 주세요.",
    };
  }
  const normalizedSessions = course.sessions.map((s, idx) => ({
    ...s,
    code: `SESSION ${String(idx + 1).padStart(2, "0")}`,
    title: s.title.trim() || `세션 ${idx + 1}`,
    headline: s.headline.trim() || s.title.trim() || `세션 ${idx + 1}`,
    bullets: s.bullets.map((b) => b.trim()).filter(Boolean),
  }));
  const cleaned: AuditoriumCourseConfig = {
    ...course,
    title: course.title.trim(),
    ownerName: course.ownerName.trim() || "정민호 매니저 (HR)",
    objective: course.objective.trim(),
    sessions: normalizedSessions,
  };
  return {
    ok: true,
    next: {
      ...prev,
      virtualSpaces: {
        ...prev.virtualSpaces,
        draftCourses: {
          ...prev.virtualSpaces.draftCourses,
          [cleaned.id]: cleaned,
        },
        dirty: true,
      },
      auditLogs: appendAudit(
        prev,
        "CA",
        "정민호 (HR)",
        "대강의장 세션 편집",
        `${cleaned.title} (${cleaned.sessions.length}개 세션) 초안 업데이트`,
      ),
    },
    message: `‘${cleaned.title}’ 대강의장 세션 구성을 저장했습니다.`,
  };
}

export function buildCreateAuditoriumCourseDraft(
  prev: DemoState,
  title: string,
  linkedContentId: string,
) {
  const cleanTitle = title.trim();
  if (!cleanTitle) {
    return { ok: false, message: "새 대강의장 과정 제목을 입력해 주세요." };
  }
  const content = prev.contents.find(
    (c) => c.id === linkedContentId && c.status === "published",
  );
  if (!content) {
    return { ok: false, message: "게시된 교육 콘텐츠를 선택해 주세요." };
  }
  const id = `course-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 4)}`;
  const course: AuditoriumCourseConfig = {
    id,
    title: cleanTitle,
    ownerName: "정민호 매니저 (피플팀)",
    objective: `${cleanTitle}의 핵심 원칙을 이해하고 실무 판단 활동을 완료합니다.`,
    linkedContentId: content.id,
    required: true,
    completionRule: "all_required_and_practice",
    sessions: [
      {
        id: `${id}-s1`,
        code: "SESSION 01",
        title: "과정 오리엔테이션",
        subtitle: `${cleanTitle} · 시작 안내`,
        format: "slides",
        headline: cleanTitle,
        leadCopy:
          content.summaryCards[0] ?? `${cleanTitle}의 핵심 내용을 살펴봅니다.`,
        bullets: [...content.summaryCards],
        linkedContentId: content.id,
        required: true,
        guideMessage: `${cleanTitle}의 핵심 내용을 스크린에서 확인해 보세요.`,
      },
      {
        id: `${id}-s2`,
        code: "SESSION 02",
        title: "실무 상황 판단",
        subtitle: content.sourceTitle,
        format: "mission",
        headline: "핵심 원칙 적용 · 실무 판단 활동",
        leadCopy: "배운 내용을 실제 업무 상황에 적용해 판단 활동을 완료하세요.",
        bullets: [...content.summaryCards],
        linkedContentId: content.id,
        required: true,
        guideMessage: "실무 판단 미션을 완료해야 수료 확인 단계가 열려요.",
      },
      {
        id: `${id}-s3`,
        code: "SESSION 03",
        title: "교육 완료 확인",
        subtitle: "핵심 요약 · 이수 기록 반영",
        format: "summary",
        headline: `${cleanTitle} 수료 확인`,
        leadCopy: "필수 세션과 실무 판단을 마쳤다면 완료 기록을 저장해 주세요.",
        bullets: ["필수 세션 확인 완료", "실무 판단 활동 통과 및 여정 반영"],
        linkedContentId: content.id,
        required: true,
        guideMessage: "완료를 기록하면 여정 지도와 관리자 현황에 반영돼요.",
      },
    ],
  };
  return {
    ok: true,
    next: {
      ...prev,
      virtualSpaces: {
        ...prev.virtualSpaces,
        draftCourses: {
          ...prev.virtualSpaces.draftCourses,
          [id]: course,
        },
        dirty: true,
      },
    },
    message: `새 대강의장 과정 ‘${cleanTitle}’을(를) 추가했습니다.`,
  };
}

export function buildPublishVirtualSpaces(prev: DemoState) {
  const publishedAt = nowFull();
  const nextPublishedRooms = Object.fromEntries(
    Object.entries(prev.virtualSpaces.draftRooms).map(([k, r]) => [
      k,
      { ...r },
    ]),
  );
  const nextPublishedCourses = Object.fromEntries(
    Object.entries(prev.virtualSpaces.draftCourses).map(([k, c]) => [
      k,
      {
        ...c,
        sessions: c.sessions.map((s) => ({ ...s, bullets: [...s.bullets] })),
      },
    ]),
  );
  return {
    ok: true,
    next: {
      ...prev,
      virtualSpaces: {
        ...prev.virtualSpaces,
        publishedRooms: nextPublishedRooms,
        publishedCourses: nextPublishedCourses,
        dirty: false,
        lastPublishedAt: publishedAt,
      },
      auditLogs: appendAudit(
        prev,
        "CA",
        "정민호 (HR)",
        "가상 공간 설정 게시",
        "가상 오피스 공간 정보 및 대강의장 세션 템플릿 게시 (기존 배정 스냅샷 보존)",
      ),
    },
    message:
      "가상 오피스 및 대강의장 설정을 게시했습니다. 공간 정보는 즉시 반영되며, 대강의장 세션 변경은 새 프로그램 게시·배정 버전에 적용됩니다.",
  };
}

// ---------------------------------------------------------------------------
// PreOn MVP v4 — ADM-005 Cohort & Bulk Assignment Builders
// ---------------------------------------------------------------------------

export function buildCreateCohort(
  prev: DemoState,
  name: string,
  startDate: string,
  programId: string,
  initialHireIds: string[] = [],
) {
  const cleanName = name.trim();
  const cleanDate = startDate.trim();
  if (!cleanName || !/^\d{4}-\d{2}-\d{2}$/.test(cleanDate)) {
    return {
      ok: false,
      message: "기수 이름과 입사 예정일(YYYY-MM-DD)을 올바르게 입력해 주세요.",
    };
  }
  const prog =
    prev.programs.find((p) => p.id === programId) ?? prev.programs[0];
  if (!prog) {
    return { ok: false, message: "연결할 온보딩 프로그램을 찾을 수 없습니다." };
  }
  const validHireIds = [
    ...new Set(
      initialHireIds.filter((id) => prev.hires.some((h) => h.id === id)),
    ),
  ];
  const latestProgVersion =
    prog.publishedVersions[0] ?? prev.publishedJourneys[0]?.version ?? null;
  const cohort: OnboardingCohort = {
    id: `cohort-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 4)}`,
    name: cleanName,
    startDate: cleanDate,
    status: "active",
    programId: prog.id,
    targetJourneyVersion: latestProgVersion,
    hireIds: validHireIds,
    roleAddons: [],
    createdAt: nowFull(),
  };
  return {
    ok: true,
    next: {
      ...prev,
      cohorts: [cohort, ...prev.cohorts],
      auditLogs: appendAudit(
        prev,
        "CA",
        "정민호 (HR)",
        "신규 기수 생성",
        `${cleanName} (입사일 ${cleanDate} · 인원 ${validHireIds.length}명)`,
      ),
    },
    message: `‘${cleanName}’ 기수를 생성했습니다.`,
  };
}

export function buildUpdateCohort(
  prev: DemoState,
  cohortId: string,
  patch: Partial<
    Pick<
      OnboardingCohort,
      "name" | "startDate" | "status" | "programId" | "targetJourneyVersion"
    >
  >,
) {
  const target = prev.cohorts.find((c) => c.id === cohortId);
  if (!target) return { ok: false, message: "기수를 찾을 수 없습니다." };
  const nextName = patch.name !== undefined ? patch.name.trim() : target.name;
  const nextDate =
    patch.startDate !== undefined ? patch.startDate.trim() : target.startDate;
  if (!nextName || !/^\d{4}-\d{2}-\d{2}$/.test(nextDate)) {
    return {
      ok: false,
      message: "기수 이름과 입사 예정일(YYYY-MM-DD)을 확인해 주세요.",
    };
  }
  return {
    ok: true,
    next: {
      ...prev,
      cohorts: prev.cohorts.map((c) =>
        c.id === cohortId
          ? {
              ...c,
              ...patch,
              name: nextName,
              startDate: nextDate,
            }
          : c,
      ),
    },
    message: `‘${nextName}’ 기수 정보를 업데이트했습니다.`,
  };
}

export function buildAddHiresToCohort(
  prev: DemoState,
  cohortId: string,
  hireIds: string[],
) {
  const cohort = prev.cohorts.find((c) => c.id === cohortId);
  if (!cohort) return { ok: false, message: "대상 기수를 찾을 수 없습니다." };
  const validToAdd = hireIds.filter(
    (id) => prev.hires.some((h) => h.id === id) && !cohort.hireIds.includes(id),
  );
  if (validToAdd.length === 0) {
    return {
      ok: true,
      idempotent: true,
      message: "선택한 입사자는 이미 이 기수에 포함되어 있습니다.",
    };
  }
  return {
    ok: true,
    next: {
      ...prev,
      cohorts: prev.cohorts.map((c) =>
        c.id === cohortId
          ? { ...c, hireIds: [...c.hireIds, ...validToAdd] }
          : c,
      ),
      auditLogs: appendAudit(
        prev,
        "CA",
        "정민호 (HR)",
        "기수 인원 추가",
        `${cohort.name}에 기존 입사자 ${validToAdd.length}명 추가`,
      ),
    },
    message: `${cohort.name}에 입사자 ${validToAdd.length}명을 추가했습니다.`,
  };
}

export function buildSetCohortRoleAddon(
  prev: DemoState,
  cohortId: string,
  department: string,
  extraContentId: string | null,
  extraActivityTitle: string | null,
  extraZoneId: ZoneId = "team-library",
) {
  const cohort = prev.cohorts.find((c) => c.id === cohortId);
  if (!cohort) return { ok: false, message: "대상 기수를 찾을 수 없습니다." };
  if (extraContentId) {
    const content = prev.contents.find(
      (c) => c.id === extraContentId && c.status === "published",
    );
    if (!content) {
      return {
        ok: false,
        message:
          "게시된 교육 콘텐츠만 직무별 추가 교육으로 설정할 수 있습니다.",
      };
    }
  }
  const filtered = cohort.roleAddons.filter((r) => r.department !== department);
  const nextAddons = extraContentId
    ? [
        ...filtered,
        {
          department,
          extraContentId,
          extraActivityTitle: extraActivityTitle?.trim() || "직무별 추가 교육",
          extraZoneId,
        },
      ]
    : filtered;
  return {
    ok: true,
    next: {
      ...prev,
      cohorts: prev.cohorts.map((c) =>
        c.id === cohortId ? { ...c, roleAddons: nextAddons } : c,
      ),
    },
    message: `${department} 직무별 추가 교육 설정을 저장했습니다 (신규 배정 시 적용).`,
  };
}

export interface CsvImportRowInput {
  name: string;
  roleTitle: string;
  department: string;
  startDate: string;
  code?: string | undefined;
}

export function buildBulkImportHiresCsv(
  prev: DemoState,
  cohortId: string | null,
  rows: CsvImportRowInput[],
) {
  if (rows.length === 0) {
    return { ok: false, message: "등록할 입사자 행이 비어 있습니다." };
  }
  const existingNameDept = new Set(
    prev.hires.map((h) => `${h.name.trim()}::${h.department.trim()}`),
  );
  const existingCodes = new Set(prev.hires.map((h) => h.code.trim()));

  const addedHires: SyntheticHire[] = [];
  const addedDocs: HireDocument[] = [];
  const skippedReasons: string[] = [];

  rows.forEach((row, index) => {
    const cleanName = row.name.trim();
    const cleanRole = row.roleTitle.trim() || "신규 입사자";
    const cleanDept = row.department.trim() || "공항 여객서비스";
    const cleanDate = /^\d{4}-\d{2}-\d{2}$/.test(row.startDate.trim())
      ? row.startDate.trim()
      : "2026-12-08";

    if (!cleanName) {
      skippedReasons.push(`${index + 1}행: 이름 누락`);
      return;
    }
    const dedupKey = `${cleanName}::${cleanDept}`;
    if (existingNameDept.has(dedupKey)) {
      skippedReasons.push(
        `${index + 1}행(${cleanName}): 동일 부서 내 중복 입사자`,
      );
      return;
    }
    let code =
      row.code?.trim() || `EMP-${2601 + prev.hires.length + addedHires.length}`;
    if (existingCodes.has(code)) {
      code = `EMP-${2601 + prev.hires.length + addedHires.length + 10}`;
    }
    existingNameDept.add(dedupKey);
    existingCodes.add(code);

    const hireId = `hire-csv-${Date.now().toString(36)}-${index}-${Math.random().toString(36).slice(2, 4)}`;
    addedHires.push({
      id: hireId,
      code,
      name: cleanName,
      roleTitle: cleanRole,
      department: cleanDept,
      startDate: cleanDate,
      hrContactName: "정민호 매니저 (피플팀)",
      offerSummary: `정규직 · ${cleanDept} ${cleanRole} · 입사 예정일 ${cleanDate}`,
      offerAccepted: false,
      offerAcceptedAt: null,
      offerSignatureName: null,
      onboardingPhase: "preboarding",
      preboardingStep: 0,
      preboardingCompletedSteps: [],
      preboardingFinished: false,
      welcomeKitChoice: "none",
      assignedJourneyVersion: null,
      assignedAt: null,
      spaceEnabled: true,
      assignedActivities: [],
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
    });
    addedDocs.push({
      id: `doc-${hireId}-pledge`,
      hireId,
      title: "정보보안 서약서",
      required: true,
      category: "core",
      ownerLabel: "피플팀",
      materialGuide: "서약서 예시 파일(PDF) 제출",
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
    });
  });

  if (addedHires.length === 0) {
    return {
      ok: false,
      message: `일괄 등록 불가: ${skippedReasons.join(" / ")}`,
    };
  }

  const addedIds = addedHires.map((h) => h.id);
  const nextCohorts = cohortId
    ? prev.cohorts.map((c) =>
        c.id === cohortId ? { ...c, hireIds: [...c.hireIds, ...addedIds] } : c,
      )
    : prev.cohorts;

  return {
    ok: true,
    next: {
      ...prev,
      hires: [...prev.hires, ...addedHires],
      documents: [...prev.documents, ...addedDocs],
      cohorts: nextCohorts,
      auditLogs: appendAudit(
        prev,
        "CA",
        "정민호 (HR)",
        "입사자 일괄 등록",
        `예시 CSV ${addedHires.length}명 등록${skippedReasons.length ? ` (제외 ${skippedReasons.length}건)` : ""}`,
      ),
    },
    message: `입사자 ${addedHires.length}명을 배정 대기 상태로 등록했습니다.${
      skippedReasons.length
        ? ` (중복·오류 제외 ${skippedReasons.length}건)`
        : ""
    }`,
  };
}

export function buildBulkAssignCohortProgram(
  prev: DemoState,
  params: {
    cohortId: string;
    hireIds: string[];
    journeyVersion: number;
    spaceEnabled: boolean;
    includeRoleAddons: boolean;
  },
) {
  const cohort = prev.cohorts.find((c) => c.id === params.cohortId);
  const journey = prev.publishedJourneys.find(
    (j) => j.version === params.journeyVersion && j.published,
  );
  if (!cohort) return { ok: false, message: "대상 기수를 찾을 수 없습니다." };
  if (!journey) {
    return {
      ok: false,
      message: "게시된 온보딩 프로그램 버전을 찾을 수 없습니다.",
    };
  }

  const eligibleIds: string[] = [];
  const skippedAssigned: string[] = [];
  const invalidIds: string[] = [];

  for (const id of params.hireIds) {
    const hire = prev.hires.find((h) => h.id === id);
    if (!hire) {
      invalidIds.push(id);
    } else if (isHireAssigned(hire)) {
      skippedAssigned.push(hire.name);
    } else {
      eligibleIds.push(hire.id);
    }
  }

  if (eligibleIds.length === 0) {
    return {
      ok: false,
      message:
        skippedAssigned.length > 0
          ? `배정 대상 없음: 선택한 ${skippedAssigned.length}명은 이미 배정 스냅샷이 확정되어 기존 배정이 보존됩니다.`
          : "배정할 수 있는 미배정 입사자를 선택해 주세요.",
    };
  }

  const assignedAt = nowFull();
  const eligibleSet = new Set(eligibleIds);
  const nextHires = prev.hires.map((hire) => {
    if (!eligibleSet.has(hire.id)) return hire;
    const baseActivities = journey.activities.map((a) => ({ ...a }));
    if (params.includeRoleAddons) {
      const addon = cohort.roleAddons.find(
        (r) => r.department === hire.department && r.extraContentId,
      );
      if (addon?.extraContentId) {
        const addonContent = prev.contents.find(
          (c) => c.id === addon.extraContentId && c.status === "published",
        );
        const alreadyIncluded = baseActivities.some(
          (a) => a.contentId === addon.extraContentId,
        );
        if (addonContent && !alreadyIncluded) {
          baseActivities.push({
            id: `act-addon-${hire.id.slice(-4)}-${addonContent.id}`,
            stageId: "week1",
            stageKey: journey.stages?.[2]?.id ?? "stg-day3",
            contentId: addonContent.id,
            title: addon.extraActivityTitle || addonContent.title,
            kind: addonContent.kind,
            ojtCode: addonContent.ojtCode,
            required: false,
            zoneId: addon.extraZoneId ?? "team-library",
            activityType: addonContent.ojtCode
              ? "ojt_mission"
              : "online_learning",
            deliveryMode: "online",
            dayOffset: 3,
            startTime: "15:00",
            durationMinutes: 35,
            ownerName: "소속팀 사수",
            locationLabel: "소속팀 업무 공간",
            completionPolicy: addonContent.ojtCode
              ? "ojt_pass"
              : "learning_pass",
            description: `${hire.department} 직무별 추가 교육 활동입니다.`,
          });
        }
      }
    }
    return {
      ...hire,
      assignedJourneyVersion: journey.version,
      assignedAt,
      spaceEnabled: params.spaceEnabled,
      assignedActivities: baseActivities,
    };
  });

  // Allocate non-duplicate synchronous auditorium seats for any auditorium activity in this journey
  const nextSeats: Record<string, Record<string, string>> = {
    ...prev.synchronousSeats,
  };
  let overflowCount = 0;
  for (const act of journey.activities) {
    const meta = resolveActivityMeta(act);
    if (meta.activityType === "auditorium") {
      const sessionKey = `${cohort.id}::${act.id}`;
      const existingMap = nextSeats[sessionKey] ?? {};
      const allocated = allocateSynchronousSeats(eligibleIds, existingMap);
      nextSeats[sessionKey] = allocated.seats;
      overflowCount = Math.max(overflowCount, allocated.overflowHireIds.length);
    }
  }

  const nextCohorts = prev.cohorts.map((c) =>
    c.id === cohort.id
      ? {
          ...c,
          targetJourneyVersion: journey.version,
          hireIds: [...new Set([...c.hireIds, ...eligibleIds])],
        }
      : c,
  );

  const partialNotes: string[] = [];
  if (skippedAssigned.length > 0) {
    partialNotes.push(`기존 배정 보존 ${skippedAssigned.length}명`);
  }
  if (invalidIds.length > 0) {
    partialNotes.push(`유효하지 않은 대상 ${invalidIds.length}명 제외`);
  }
  if (overflowCount > 0) {
    partialNotes.push(
      `대강의장 동시 정원(${AUDITORIUM_SEAT_CAPACITY}석) 초과 ${overflowCount}명은 별도 회차 분할 필요`,
    );
  }

  return {
    ok: true,
    next: {
      ...prev,
      hires: nextHires,
      cohorts: nextCohorts,
      synchronousSeats: nextSeats,
      auditLogs: appendAudit(
        prev,
        "CA",
        "정민호 (HR)",
        "기수 프로그램 일괄 배정",
        `${cohort.name} 미배정 ${eligibleIds.length}명에게 v${journey.version} 배정${
          partialNotes.length ? ` (${partialNotes.join(" · ")})` : ""
        }`,
      ),
    },
    message: `${cohort.name} 미배정 입사자 ${eligibleIds.length}명에게 v${journey.version}을 배정했습니다.${
      partialNotes.length ? ` (${partialNotes.join(" · ")})` : ""
    }`,
  };
}

// ---------------------------------------------------------------------------
// PreOn MVP v4 — ADM-007 Attendance & Project Review Confirmation Builders
// ---------------------------------------------------------------------------

export function buildConfirmActivityAttendance(
  prev: DemoState,
  params: {
    hireId: string;
    activityId: string;
    status: AttendanceRecord["status"];
    confirmedBy: string;
    note?: string | undefined;
  },
) {
  const hire = prev.hires.find((h) => h.id === params.hireId);
  if (!hire || hire.assignedJourneyVersion === null) {
    return { ok: false, message: "배정된 입사자 정보를 찾을 수 없습니다." };
  }
  const activity = hire.assignedActivities.find(
    (a) => a.id === params.activityId,
  );
  if (!activity) {
    return {
      ok: false,
      message: "해당 입사자의 배정 스냅샷에 포함된 활동이 아닙니다.",
    };
  }
  const meta = resolveActivityMeta(activity);
  if (!isAdminConfirmedPolicy(meta.completionPolicy)) {
    return {
      ok: false,
      message:
        "온라인 자기주도 학습은 출석 확인이 아닌 학습 완료 조건 충족으로 반영됩니다.",
    };
  }

  const marksComplete =
    params.status === "attended" || params.status === "reviewed";
  if (meta.completionPolicy === "admin_review" && marksComplete) {
    if (params.status !== "reviewed") {
      return {
        ok: false,
        message:
          "과제·프로젝트 활동은 출석 확인이 아닌 과제 제출 후 담당자 검토 완료(reviewed)로만 이수 반영할 수 있습니다.",
      };
    }
    const validSubmission = getValidProjectSubmission(prev, hire, activity);
    if (!validSubmission) {
      return {
        ok: false,
        message:
          "입사자가 현재 배정 버전의 과제를 먼저 제출해야 담당자 검토 완료 및 이수 반영을 처리할 수 있습니다.",
      };
    }
  }

  const confirmedBy = params.confirmedBy.trim() || "정민호 (HR)";
  const confirmedAt = nowFull();
  const key = attendanceKey(hire.id, hire.assignedJourneyVersion, activity.id);
  const record: AttendanceRecord = {
    key,
    hireId: hire.id,
    assignedJourneyVersion: hire.assignedJourneyVersion,
    activityId: activity.id,
    status: params.status,
    confirmedBy,
    confirmedAt,
    note: params.note?.trim() || undefined,
  };

  const channel: "admin_attendance" | "admin_review" =
    meta.completionPolicy === "admin_review"
      ? "admin_review"
      : "admin_attendance";

  const nextHires = prev.hires.map((h) => {
    if (h.id !== hire.id) return h;
    const nextCompletions = { ...h.completions };
    if (marksComplete) {
      if (!nextCompletions[activity.id]) {
        nextCompletions[activity.id] = {
          activityId: activity.id,
          completedAt: confirmedAt,
          channel,
          attempts: 1,
          confirmedBy,
        };
      }
    } else {
      delete nextCompletions[activity.id];
    }
    return { ...h, completions: nextCompletions };
  });

  const actionLabel =
    meta.completionPolicy === "admin_review"
      ? params.status === "reviewed"
        ? "과제 검토 완료"
        : "과제 검토 상태 변경"
      : params.status === "attended"
        ? "오프라인 출석 확인"
        : "오프라인 출석 상태 변경";

  const statusText =
    params.status === "attended"
      ? "참석 확인 · 이수 반영"
      : params.status === "reviewed"
        ? "검토 완료 · 이수 반영"
        : params.status === "absent"
          ? "결석(미완료)"
          : "확인 대기";

  return {
    ok: true,
    next: {
      ...prev,
      hires: nextHires,
      attendanceRecords: {
        ...prev.attendanceRecords,
        [key]: record,
      },
      auditLogs: appendAudit(
        prev,
        "CA",
        confirmedBy,
        actionLabel,
        `${hire.name} (배정 v${hire.assignedJourneyVersion}) · ${activity.title} → ${statusText}`,
      ),
    },
    message: `${hire.name} 님의 ‘${activity.title}’ 상태를 ‘${statusText}’(으)로 반영했습니다.`,
  };
}

export function buildSubmitProjectTask(
  prev: DemoState,
  hireId: string,
  activityId: string,
  submissionNote: string,
) {
  const hire = prev.hires.find((h) => h.id === hireId);
  if (!hire || hire.assignedJourneyVersion === null) {
    return { ok: false, message: "배정된 입사자 정보를 찾을 수 없습니다." };
  }
  const activity = hire.assignedActivities.find((a) => a.id === activityId);
  if (!activity) {
    return { ok: false, message: "배정된 과제 활동을 찾을 수 없습니다." };
  }
  const meta = resolveActivityMeta(activity);
  if (meta.completionPolicy !== "admin_review") {
    return { ok: false, message: "과제 제출 대상 활동이 아닙니다." };
  }
  const cleanNote = submissionNote.trim();
  if (!cleanNote) {
    return { ok: false, message: "제출할 과제 요약 내용을 입력해 주세요." };
  }
  const content = prev.contents.find((c) => c.id === activity.contentId);
  if (!content) {
    return { ok: false, message: "연결된 안내 콘텐츠를 찾을 수 없습니다." };
  }
  const key = checkpointKey(hire.id, activity.id);
  return {
    ok: true,
    next: {
      ...prev,
      learningCheckpoints: {
        ...prev.learningCheckpoints,
        [key]: {
          hireId: hire.id,
          activityId: activity.id,
          assignedJourneyVersion: hire.assignedJourneyVersion,
          contentId: content.id,
          contentVersion: content.version,
          stepIndex: 0,
          attempts: 1,
          replyBox: `project_submitted:${cleanNote}`,
          updatedAt: nowFull(),
        },
      },
      auditLogs: appendAudit(
        prev,
        "EM",
        hire.name,
        "과제 제출",
        `${activity.title} 제출 완료 (담당자 검토 대기)`,
      ),
    },
    message:
      "과제를 제출했습니다. 담당자가 교육 일정 및 출석 화면에서 검토를 완료하면 이수 상태가 반영됩니다.",
  };
}
