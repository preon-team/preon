import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import type {
  ContentKind,
  DemoState,
  LearningCheckpoint,
  LearningContent,
  PreboardingConfig,
  StageId,
  SyntheticHire,
  WelcomeKitChoice,
  ZoneId,
} from "./contracts";
import {
  appendAudit,
  buildAcceptOffer,
  buildAddActivityToDraftJourney,
  buildAiDraftAppend,
  buildAssignJourneyToHire,
  buildCompleteActivity,
  buildCompletePreboardingStep,
  buildDiscoverSpace,
  buildFinishPreboarding,
  buildForkContentAsNewDraft,
  buildRegisterSyntheticHire,
  buildResetState,
  buildSaveLearningCheckpoint,
  buildSelectWelcomeKit,
  buildSendResubmitNotice,
  buildSetHireSpaceEnabled,
  buildSetPreboardingStep,
  buildStartOnboardingPhase,
  buildSubmitSyntheticDocument,
  buildUpdateDraftSummary,
  buildUpdatePreboardingConfig,
  commitDemoMutationLocked,
  initializePersistedDemoStateLocked,
  loadPersistedDemoState,
  nowFull,
  readValidDiskState,
  recoverCorruptedStateLocked,
  shouldSyncIncomingState,
  STORAGE_KEY,
} from "./engine";
import { generateMockAiDraft } from "./mockAi";
import { createInitialDemoState } from "./seed";
import { migratePersistedDemoState } from "./validate";

export interface ActionFeedback {
  ok: boolean;
  message: string;
  kind?:
    | "committed"
    | "conflict"
    | "storage_error"
    | "rejected"
    | "lock_unavailable"
    | undefined;
}

export interface DemoContextValue {
  state: DemoState;
  activeHire: SyntheticHire;
  lastNotice: ActionFeedback | null;
  corruptedPendingRecovery: boolean;
  clearNotice: () => void;
  recoverCorruptedStorage: () => Promise<ActionFeedback>;
  resetDemo: () => Promise<ActionFeedback>;
  setActiveHire: (hireId: string) => Promise<ActionFeedback>;
  setReviewerAccessMode: (
    mode: "assigned" | "unassigned",
  ) => Promise<ActionFeedback>;
  setPreboardingStep: (hireId: string, step: number) => Promise<ActionFeedback>;
  completePreboardingStep: (
    hireId: string,
    step: number,
    advanceToNext?: boolean,
  ) => Promise<ActionFeedback>;
  acceptOffer: (
    hireId: string,
    signatureName?: string,
  ) => Promise<ActionFeedback>;
  selectWelcomeKit: (
    hireId: string,
    choice: WelcomeKitChoice,
  ) => Promise<ActionFeedback>;
  finishPreboarding: (hireId: string) => Promise<ActionFeedback>;
  startOnboardingPhase: (hireId: string) => Promise<ActionFeedback>;
  updatePreboardingConfig: (
    patch: Partial<PreboardingConfig>,
    options?: {
      expectedFingerprint?: string | undefined;
      forceOverwrite?: boolean | undefined;
    },
  ) => Promise<ActionFeedback>;
  recordDiscoveredSpace: (
    hireId: string,
    spaceId: string,
  ) => Promise<ActionFeedback>;
  createAiDraft: (
    sourceId: string,
    kind: ContentKind,
    customTitle: string,
  ) => Promise<LearningContent | null>;
  updateDraftSummary: (
    contentId: string,
    title: string,
    summaryText: string,
    expectedVersion?: number,
    expectedEditRevision?: number,
  ) => Promise<ActionFeedback>;
  forkContentAsNewDraft: (contentId: string) => Promise<ActionFeedback>;
  approveContent: (contentId: string) => Promise<ActionFeedback>;
  publishContent: (contentId: string) => Promise<ActionFeedback>;
  addActivityToDraftJourney: (
    contentId: string,
    stageId: StageId,
    zoneId: ZoneId,
    required: boolean,
  ) => Promise<ActionFeedback>;
  toggleDraftActivityRequired: (activityId: string) => Promise<ActionFeedback>;
  updateDraftActivityZone: (
    activityId: string,
    zoneId: ZoneId,
  ) => Promise<ActionFeedback>;
  removeDraftActivity: (activityId: string) => Promise<ActionFeedback>;
  publishDraftJourney: (titleOverride?: string) => Promise<ActionFeedback>;
  registerSyntheticHire: (
    name: string,
    roleTitle: string,
    department: string,
    journeyVersion: number | null,
    spaceEnabled: boolean,
  ) => Promise<ActionFeedback>;
  assignJourneyToHire: (
    hireId: string,
    journeyVersion: number,
    spaceEnabled: boolean,
  ) => Promise<ActionFeedback>;
  setHireSpaceEnabled: (
    hireId: string,
    spaceEnabled: boolean,
  ) => Promise<ActionFeedback>;
  toggleChecklistItem: (
    hireId: string,
    itemId: string,
  ) => Promise<ActionFeedback>;
  visitExternalContract: (
    hireId: string,
    itemId: string,
  ) => Promise<ActionFeedback>;
  confirmExternalContractByHr: (
    hireId: string,
    itemId: string,
  ) => Promise<ActionFeedback>;
  submitSyntheticDocument: (
    docId: string,
    fileName: string,
    simulateScanFail: boolean,
  ) => Promise<ActionFeedback>;
  reviewDocument: (
    docId: string,
    decision: "approved" | "changes_requested",
    reason: string,
  ) => Promise<ActionFeedback>;
  sendResubmitNotice: (docId: string) => Promise<ActionFeedback>;
  saveLearningCheckpoint: (
    checkpoint: Omit<LearningCheckpoint, "updatedAt">,
  ) => Promise<ActionFeedback>;
  completeActivity: (
    hireId: string,
    activityId: string,
    channel: "journey" | "space",
    attempts: number,
  ) => Promise<ActionFeedback>;
}

const DemoContext = createContext<DemoContextValue | null>(null);

export function DemoProvider({ children }: { children: ReactNode }) {
  const initialLoad = useRef<ReturnType<typeof loadPersistedDemoState> | null>(
    null,
  );
  if (initialLoad.current === null) {
    initialLoad.current = loadPersistedDemoState(window.localStorage);
  }

  const [state, setState] = useState<DemoState>(initialLoad.current.state);
  const stateRef = useRef<DemoState>(state);
  stateRef.current = state;

  const resetEpochRef = useRef<number>(state.resetEpoch);
  resetEpochRef.current = state.resetEpoch;

  const [corruptedPendingRecovery, setCorruptedPendingRecovery] =
    useState<boolean>(initialLoad.current.pendingAction === "corrupted_hold");

  const [lastNotice, setLastNotice] = useState<ActionFeedback | null>(
    initialLoad.current.pendingAction === "corrupted_hold"
      ? {
          ok: false,
          message:
            "저장된 데이터가 손상되어 원본을 덮어쓰지 않고 읽기 전용 기본 화면으로 열었습니다. ‘원본 백업 후 기본 상태로 복구’를 눌러 안전하게 복구할 수 있습니다.",
        }
      : null,
  );

  const notify = useCallback(
    (
      ok: boolean,
      message: string,
      kind?: ActionFeedback["kind"],
    ): ActionFeedback => {
      const fb: ActionFeedback = { ok, message, kind };
      setLastNotice(fb);
      return fb;
    },
    [],
  );

  const clearNotice = useCallback(() => {
    setLastNotice(null);
  }, []);

  // Origin-locked bootstrap persistence: runs strictly inside Web Locks so initial
  // seeding/v3-migration never races another tab and never writes when Web Locks is absent.
  useEffect(() => {
    let active = true;
    void initializePersistedDemoStateLocked(window.localStorage).then((res) => {
      if (!active) return;
      if (res.kind === "corrupted_pending_recovery") {
        setCorruptedPendingRecovery(true);
        if (res.message) {
          setLastNotice({ ok: false, message: res.message });
        }
        return;
      }
      if (res.kind === "lock_unavailable") {
        setCorruptedPendingRecovery(res.corruptedRaw !== null);
        if (res.corruptedRaw !== null || res.message) {
          setLastNotice({
            ok: false,
            kind: "lock_unavailable",
            message: res.message,
          });
        }
        return;
      }
      setCorruptedPendingRecovery(false);
      if (shouldSyncIncomingState(stateRef.current, res.state)) {
        stateRef.current = res.state;
        resetEpochRef.current = res.state.resetEpoch;
        setState(res.state);
      }
      if (res.kind === "migrated" && res.message) {
        setLastNotice({ ok: true, message: res.message });
      } else if (!res.ok && res.message) {
        setLastNotice({ ok: false, message: res.message });
      }
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    function handleStorage(event: StorageEvent) {
      if (event.key !== STORAGE_KEY || !event.newValue) return;
      const migrated = migratePersistedDemoState(event.newValue);
      if (!migrated) return;
      const incoming = migrated.state;
      setCorruptedPendingRecovery(false);
      if (shouldSyncIncomingState(stateRef.current, incoming, event.newValue)) {
        stateRef.current = incoming;
        resetEpochRef.current = incoming.resetEpoch;
        setState(incoming);
      }
    }
    window.addEventListener("storage", handleStorage);
    return () => window.removeEventListener("storage", handleStorage);
  }, []);

  const runCommit = useCallback(
    async (
      buildNext: (current: DemoState) => {
        ok: boolean;
        next?: DemoState | undefined;
        message: string;
        idempotent?: boolean | undefined;
      },
      options?: {
        forceReset?: boolean | undefined;
        silentSuccess?: boolean | undefined;
        noticeOkOverride?: boolean | undefined;
      },
    ): Promise<ActionFeedback> => {
      const expectedState = stateRef.current;
      const result = await commitDemoMutationLocked(
        window.localStorage,
        expectedState,
        buildNext,
        {
          forceReset: options?.forceReset,
        },
      );

      if (result.state !== stateRef.current) {
        stateRef.current = result.state;
        resetEpochRef.current = result.state.resetEpoch;
        setState(result.state);
      }

      if (!result.ok) {
        return notify(false, result.message, result.kind);
      }

      const feedbackOk = options?.noticeOkOverride ?? true;
      if (!options?.silentSuccess && result.message) {
        return notify(feedbackOk, result.message, result.kind);
      }
      return { ok: feedbackOk, message: result.message, kind: result.kind };
    },
    [notify],
  );

  const activeHire =
    state.hires.find((h) => h.id === state.activeHireId) ??
    state.hires[0] ??
    createInitialDemoState().hires[0]!;

  async function recoverCorruptedStorage(): Promise<ActionFeedback> {
    const result = await recoverCorruptedStateLocked(
      window.localStorage,
      stateRef.current,
    );
    if (result.state !== stateRef.current) {
      stateRef.current = result.state;
      resetEpochRef.current = result.state.resetEpoch;
      setState(result.state);
    }
    if (result.ok) {
      setCorruptedPendingRecovery(false);
    }
    return notify(result.ok, result.message, result.kind);
  }

  async function resetDemo(): Promise<ActionFeedback> {
    resetEpochRef.current += 1;
    const res = await runCommit(
      (prev) => {
        const disk = readValidDiskState(window.localStorage);
        const next = buildResetState(prev, disk);
        resetEpochRef.current = next.resetEpoch;
        return {
          ok: true,
          next,
          message: "모든 체험 데이터를 초기 상태로 복원했습니다.",
        };
      },
      { forceReset: true },
    );
    if (res.ok) {
      setCorruptedPendingRecovery(false);
    }
    return res;
  }

  async function setActiveHire(hireId: string): Promise<ActionFeedback> {
    return runCommit(
      (prev) => {
        if (!prev.hires.some((h) => h.id === hireId)) {
          return { ok: false, message: "입사자를 찾을 수 없습니다." };
        }
        if (prev.activeHireId === hireId) {
          return { ok: true, idempotent: true, message: "" };
        }
        return {
          ok: true,
          next: { ...prev, activeHireId: hireId },
          message: "",
        };
      },
      { silentSuccess: true },
    );
  }

  async function setReviewerAccessMode(
    mode: "assigned" | "unassigned",
  ): Promise<ActionFeedback> {
    return runCommit((prev) => ({
      ok: true,
      next: {
        ...prev,
        reviewerAccessMode: mode,
        auditLogs: appendAudit(
          prev,
          "CA",
          "권한 정책 설정",
          "서류 검수 권한 전환",
          mode === "assigned"
            ? "지정 서류 검수자 권한 활성"
            : "비지정 관리자 접근 제한(보호 원문 0바이트)",
        ),
      },
      message:
        mode === "assigned"
          ? "지정 서류 검수자 권한으로 전환했습니다."
          : "비지정 관리자 접근 제한 상태로 전환했습니다.",
    }));
  }

  async function setPreboardingStep(
    hireId: string,
    step: number,
  ): Promise<ActionFeedback> {
    return runCommit((prev) => buildSetPreboardingStep(prev, hireId, step), {
      silentSuccess: true,
    });
  }

  async function completePreboardingStep(
    hireId: string,
    step: number,
    advanceToNext = true,
  ): Promise<ActionFeedback> {
    return runCommit(
      (prev) => buildCompletePreboardingStep(prev, hireId, step, advanceToNext),
      { silentSuccess: true },
    );
  }

  async function acceptOffer(
    hireId: string,
    signatureName?: string,
  ): Promise<ActionFeedback> {
    return runCommit((prev) => buildAcceptOffer(prev, hireId, signatureName));
  }

  async function selectWelcomeKit(
    hireId: string,
    choice: WelcomeKitChoice,
  ): Promise<ActionFeedback> {
    return runCommit((prev) => buildSelectWelcomeKit(prev, hireId, choice));
  }

  async function finishPreboarding(hireId: string): Promise<ActionFeedback> {
    return runCommit((prev) => buildFinishPreboarding(prev, hireId));
  }

  async function startOnboardingPhase(hireId: string): Promise<ActionFeedback> {
    return runCommit((prev) => buildStartOnboardingPhase(prev, hireId));
  }

  async function updatePreboardingConfig(
    patch: Partial<PreboardingConfig>,
    options?: {
      expectedFingerprint?: string | undefined;
      forceOverwrite?: boolean | undefined;
    },
  ): Promise<ActionFeedback> {
    return runCommit((prev) =>
      buildUpdatePreboardingConfig(prev, patch, options),
    );
  }

  async function recordDiscoveredSpace(
    hireId: string,
    spaceId: string,
  ): Promise<ActionFeedback> {
    return runCommit((prev) => buildDiscoverSpace(prev, hireId, spaceId), {
      silentSuccess: true,
    });
  }

  async function createAiDraft(
    sourceId: string,
    kind: ContentKind,
    customTitle: string,
  ): Promise<LearningContent | null> {
    const startedEpoch = resetEpochRef.current;
    const source = stateRef.current.sources.find((s) => s.id === sourceId);
    if (!source) {
      notify(false, "승인된 교육자료를 먼저 선택해 주세요.");
      return null;
    }

    const { content, disclaimer } = await generateMockAiDraft(
      source,
      kind,
      customTitle,
    );

    if (resetEpochRef.current !== startedEpoch) {
      return null;
    }

    const res = await runCommit((prev) =>
      buildAiDraftAppend(prev, content, kind, startedEpoch, disclaimer),
    );
    return res.ok ? content : null;
  }

  async function updateDraftSummary(
    contentId: string,
    title: string,
    summaryText: string,
    expectedVersion?: number,
    expectedEditRevision?: number,
  ): Promise<ActionFeedback> {
    return runCommit((prev) =>
      buildUpdateDraftSummary(
        prev,
        contentId,
        title,
        summaryText,
        expectedVersion,
        expectedEditRevision,
      ),
    );
  }

  async function forkContentAsNewDraft(
    contentId: string,
  ): Promise<ActionFeedback> {
    return runCommit((prev) => buildForkContentAsNewDraft(prev, contentId));
  }

  async function approveContent(contentId: string): Promise<ActionFeedback> {
    return runCommit((prev) => {
      const target = prev.contents.find((c) => c.id === contentId);
      if (!target) return { ok: false, message: "콘텐츠를 찾을 수 없습니다." };
      if (target.status !== "draft") {
        return { ok: false, message: "이미 승인되었거나 게시된 콘텐츠입니다." };
      }
      return {
        ok: true,
        next: {
          ...prev,
          contents: prev.contents.map((c) =>
            c.id === contentId
              ? {
                  ...c,
                  status: "approved",
                  editRevision: c.editRevision + 1,
                  updatedAt: nowFull(),
                }
              : c,
          ),
          auditLogs: appendAudit(
            prev,
            "CA",
            "정민호 (HR)",
            "콘텐츠 승인",
            `${target.title} 승인 완료 (게시 대기)`,
          ),
        },
        message: `‘${target.title}’ 승인을 완료했습니다. 별도 ‘게시’를 누르면 여정에 연결할 수 있습니다.`,
      };
    });
  }

  async function publishContent(contentId: string): Promise<ActionFeedback> {
    return runCommit((prev) => {
      const target = prev.contents.find((c) => c.id === contentId);
      if (!target) return { ok: false, message: "콘텐츠를 찾을 수 없습니다." };
      if (target.status !== "approved") {
        return {
          ok: false,
          message: "기업 승인이 먼저 완료되어야 게시할 수 있습니다.",
        };
      }
      return {
        ok: true,
        next: {
          ...prev,
          contents: prev.contents.map((c) =>
            c.id === contentId
              ? {
                  ...c,
                  status: "published",
                  editRevision: c.editRevision + 1,
                  updatedAt: nowFull(),
                }
              : c,
          ),
          auditLogs: appendAudit(
            prev,
            "CA",
            "정민호 (HR)",
            "콘텐츠 게시",
            `${target.title} 게시 완료 (여정 연결 가능)`,
          ),
        },
        message: `‘${target.title}’이(가) 게시되어 온보딩 여정에 추가할 수 있습니다.`,
      };
    });
  }

  async function addActivityToDraftJourney(
    contentId: string,
    stageId: StageId,
    zoneId: ZoneId,
    required: boolean,
  ): Promise<ActionFeedback> {
    return runCommit((prev) =>
      buildAddActivityToDraftJourney(
        prev,
        contentId,
        stageId,
        zoneId,
        required,
      ),
    );
  }

  async function toggleDraftActivityRequired(
    activityId: string,
  ): Promise<ActionFeedback> {
    return runCommit(
      (prev) => ({
        ok: true,
        next: {
          ...prev,
          draftJourney: {
            ...prev.draftJourney,
            activities: prev.draftJourney.activities.map((a) =>
              a.id === activityId ? { ...a, required: !a.required } : a,
            ),
          },
        },
        message: "",
      }),
      { silentSuccess: true },
    );
  }

  async function updateDraftActivityZone(
    activityId: string,
    zoneId: ZoneId,
  ): Promise<ActionFeedback> {
    return runCommit(
      (prev) => ({
        ok: true,
        next: {
          ...prev,
          draftJourney: {
            ...prev.draftJourney,
            activities: prev.draftJourney.activities.map((a) =>
              a.id === activityId ? { ...a, zoneId } : a,
            ),
          },
        },
        message: "",
      }),
      { silentSuccess: true },
    );
  }

  async function removeDraftActivity(
    activityId: string,
  ): Promise<ActionFeedback> {
    return runCommit(
      (prev) => ({
        ok: true,
        next: {
          ...prev,
          draftJourney: {
            ...prev.draftJourney,
            activities: prev.draftJourney.activities.filter(
              (a) => a.id !== activityId,
            ),
          },
        },
        message: "",
      }),
      { silentSuccess: true },
    );
  }

  async function publishDraftJourney(
    titleOverride?: string,
  ): Promise<ActionFeedback> {
    return runCommit((prev) => {
      const requiredCount = prev.draftJourney.activities.filter(
        (a) => a.required,
      ).length;
      if (requiredCount < 1) {
        return {
          ok: false,
          message:
            "게시 차단: 유효한 필수 활동이 0개입니다. 최소 1개 이상의 필수 활동을 포함해야 게시할 수 있습니다.",
        };
      }
      const nextVersion =
        Math.max(0, ...prev.publishedJourneys.map((j) => j.version)) + 1;
      const finalTitle = (
        titleOverride?.trim() || `신규 입사자 온보딩 v${nextVersion}`
      ).replace(" (편집 중)", "");
      const snapshotActivities = prev.draftJourney.activities.map((a) => ({
        ...a,
      }));
      const newPublished = {
        version: nextVersion,
        title: finalTitle,
        published: true,
        publishedAt: nowFull(),
        activities: snapshotActivities,
      };
      return {
        ok: true,
        next: {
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
            "정민호 (HR)",
            "여정 게시",
            `${finalTitle} (v${nextVersion}) 게시 완료 · 기존 배정 스냅샷 보존`,
          ),
        },
        message: `여정 v${nextVersion}을 게시했습니다. 입사자 관리에서 미배정 대상에게 배정할 수 있습니다.`,
      };
    });
  }

  async function registerSyntheticHire(
    name: string,
    roleTitle: string,
    department: string,
    journeyVersion: number | null,
    spaceEnabled: boolean,
  ): Promise<ActionFeedback> {
    return runCommit((prev) =>
      buildRegisterSyntheticHire(
        prev,
        name,
        roleTitle,
        department,
        journeyVersion,
        spaceEnabled,
      ),
    );
  }

  async function assignJourneyToHire(
    hireId: string,
    journeyVersion: number,
    spaceEnabled: boolean,
  ): Promise<ActionFeedback> {
    return runCommit((prev) =>
      buildAssignJourneyToHire(prev, hireId, journeyVersion, spaceEnabled),
    );
  }

  async function setHireSpaceEnabled(
    hireId: string,
    spaceEnabled: boolean,
  ): Promise<ActionFeedback> {
    return runCommit((prev) =>
      buildSetHireSpaceEnabled(prev, hireId, spaceEnabled),
    );
  }

  async function toggleChecklistItem(
    hireId: string,
    itemId: string,
  ): Promise<ActionFeedback> {
    return runCommit(
      (prev) => ({
        ok: true,
        next: {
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
        },
        message: "",
      }),
      { silentSuccess: true },
    );
  }

  async function visitExternalContract(
    hireId: string,
    itemId: string,
  ): Promise<ActionFeedback> {
    return runCommit((prev) => {
      const hire = prev.hires.find((h) => h.id === hireId);
      if (!hire) return { ok: false, message: "입사자를 찾을 수 없습니다." };
      return {
        ok: true,
        next: {
          ...prev,
          hires: prev.hires.map((h) =>
            h.id === hireId
              ? {
                  ...h,
                  checklist: h.checklist.map((item) =>
                    item.id === itemId
                      ? { ...item, contractVisited: true }
                      : item,
                  ),
                }
              : h,
          ),
          auditLogs: appendAudit(
            prev,
            "EM",
            hire.name,
            "전자계약 링크 열람",
            "외부 전자근로계약 링크 열람 완료 (HR 체결 확인 대기)",
          ),
        },
        message:
          "전자근로계약서 링크를 열람했습니다. 최종 체결 완료는 인사 담당자 확인 후 반영됩니다.",
      };
    });
  }

  async function confirmExternalContractByHr(
    hireId: string,
    itemId: string,
  ): Promise<ActionFeedback> {
    return runCommit((prev) => {
      const hire = prev.hires.find((h) => h.id === hireId);
      if (!hire) return { ok: false, message: "입사자를 찾을 수 없습니다." };
      return {
        ok: true,
        next: {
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
            "정민호 (HR)",
            "전자계약 체결 확인",
            `${hire.name} 전자근로계약 체결 확인 완료`,
          ),
        },
        message: `${hire.name} 님의 전자근로계약 체결을 확인 완료했습니다.`,
      };
    });
  }

  async function submitSyntheticDocument(
    docId: string,
    fileName: string,
    simulateScanFail: boolean,
  ): Promise<ActionFeedback> {
    return runCommit(
      (prev) => {
        const actor =
          prev.hires.find((h) => h.id === prev.activeHireId)?.name ?? "입사자";
        return buildSubmitSyntheticDocument(
          prev,
          docId,
          fileName,
          simulateScanFail,
          actor,
        );
      },
      { noticeOkOverride: !simulateScanFail },
    );
  }

  async function reviewDocument(
    docId: string,
    decision: "approved" | "changes_requested",
    reason: string,
  ): Promise<ActionFeedback> {
    return runCommit((prev) => {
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
          ),
        },
        message:
          decision === "approved"
            ? `‘${doc.title}’ v${doc.latestReviewableVersion}을(를) 승인했습니다.`
            : `‘${doc.title}’ v${doc.latestReviewableVersion}에 보완을 요청했습니다.`,
      };
    });
  }

  async function sendResubmitNotice(docId: string): Promise<ActionFeedback> {
    return runCommit((prev) => buildSendResubmitNotice(prev, docId));
  }

  async function saveLearningCheckpoint(
    checkpoint: Omit<LearningCheckpoint, "updatedAt">,
  ): Promise<ActionFeedback> {
    return runCommit((prev) => buildSaveLearningCheckpoint(prev, checkpoint), {
      silentSuccess: true,
    });
  }

  async function completeActivity(
    hireId: string,
    activityId: string,
    channel: "journey" | "space",
    attempts: number,
  ): Promise<ActionFeedback> {
    return runCommit((prev) =>
      buildCompleteActivity(prev, hireId, activityId, channel, attempts),
    );
  }

  return (
    <DemoContext.Provider
      value={{
        state,
        activeHire,
        lastNotice,
        corruptedPendingRecovery,
        clearNotice,
        recoverCorruptedStorage,
        resetDemo,
        setActiveHire,
        setReviewerAccessMode,
        setPreboardingStep,
        completePreboardingStep,
        acceptOffer,
        selectWelcomeKit,
        finishPreboarding,
        startOnboardingPhase,
        updatePreboardingConfig,
        recordDiscoveredSpace,
        createAiDraft,
        updateDraftSummary,
        forkContentAsNewDraft,
        approveContent,
        publishContent,
        addActivityToDraftJourney,
        toggleDraftActivityRequired,
        updateDraftActivityZone,
        removeDraftActivity,
        publishDraftJourney,
        registerSyntheticHire,
        assignJourneyToHire,
        setHireSpaceEnabled,
        toggleChecklistItem,
        visitExternalContract,
        confirmExternalContractByHr,
        submitSyntheticDocument,
        reviewDocument,
        sendResubmitNotice,
        saveLearningCheckpoint,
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
