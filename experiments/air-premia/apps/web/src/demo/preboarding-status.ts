import type { DemoState, HireDocument, SyntheticHire } from "./contracts";
import { DEMO_TODAY_ISO } from "./engine";
import { summarizePreboardingDocs } from "./helpers";

/**
 * Single source of truth for "what is left" in Air Premia preboarding.
 *
 * Reading an information step (company, first day) never completes an
 * administrative task: documents are only "done" for the employee once every
 * required document has been received without an open correction, and they
 * are only "approved" once People team review approves the latest version.
 */

export type PreboardingTone = "done" | "action" | "todo" | "waiting" | "info" | "off";

export type PreboardingStepKey =
  | "welcome"
  | "offer"
  | "company"
  | "documents"
  | "firstDay"
  | "gift";

export interface PreboardingStepStatus {
  key: PreboardingStepKey;
  index: number;
  label: string;
  tone: PreboardingTone;
  /** Short state text shown under the label, e.g. "서명 필요", "보완 요청 1건". */
  state: string;
  /** True when the employee must do something here. */
  isTask: boolean;
  /** True when the employee-side work of this task is finished. */
  employeeDone: boolean;
}

export interface PreboardingNextAction {
  step: number;
  title: string;
  detail: string;
}

export interface PreboardingStatus {
  steps: PreboardingStepStatus[];
  tasksTotal: number;
  tasksDone: number;
  next: PreboardingNextAction;
  docs: ReturnType<typeof summarizePreboardingDocs> & {
    correctionDocs: HireDocument[];
    missingCoreDocs: HireDocument[];
  };
  daysUntilStart: number | null;
  readyForOnboarding: boolean;
}

export const PREBOARDING_STEP_LABELS = [
  "합격 안내",
  "입사 제안",
  "회사 · 소속팀",
  "입사 서류",
  "첫 출근",
  "환영 선물",
] as const;

function isoToUtc(iso: string): number | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  if (!m) return null;
  return Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
}

/** Whole days from `today` (local calendar date) until the ISO start date. */
export function daysUntil(startDate: string, today: Date | string): number | null {
  const start = isoToUtc(startDate);
  if (start === null) return null;
  const base =
    typeof today === "string"
      ? isoToUtc(today)
      : Date.UTC(today.getFullYear(), today.getMonth(), today.getDate());
  if (base === null) return null;
  return Math.round((start - base) / 86_400_000);
}

export function dDayLabel(days: number | null): string {
  if (days === null) return "";
  if (days > 0) return `D-${days}`;
  if (days === 0) return "D-DAY";
  return `입사 ${-days + 1}일차`;
}

export function derivePreboardingStatus(
  state: DemoState,
  hire: SyntheticHire,
  /** Defaults to the workspace calendar so D-day matches every recorded timestamp. */
  today: Date | string = DEMO_TODAY_ISO,
): PreboardingStatus {
  const cfg = state.preboardingConfig;
  const hireDocs = state.documents.filter((d) => d.hireId === hire.id);
  const summary = summarizePreboardingDocs(state, hire.id);
  const correctionDocs = hireDocs.filter(
    (d) => d.reviewStatus === "changes_requested" || d.reviewStatus === "scan_failed",
  );
  const missingCoreDocs = hireDocs.filter(
    (d) => d.category === "core" && d.required && d.reviewStatus === "not_submitted",
  );
  const visited = (step: number) =>
    hire.preboardingCompletedSteps.includes(step) || hire.onboardingPhase === "onboarding";

  // Offer
  const offer: PreboardingStepStatus = {
    key: "offer",
    index: 1,
    label: PREBOARDING_STEP_LABELS[1],
    tone: hire.offerAccepted ? "done" : "action",
    state: hire.offerAccepted ? "서명 완료" : "서명 필요",
    isTask: true,
    employeeDone: hire.offerAccepted,
  };

  // Documents
  let docTone: PreboardingTone;
  let docState: string;
  let docsEmployeeDone: boolean;
  if (summary.coreTotal === 0 && hireDocs.length === 0) {
    docTone = "info";
    docState = "요청 서류 없음";
    docsEmployeeDone = true;
  } else if (correctionDocs.length > 0) {
    docTone = "action";
    docState = `보완 요청 ${correctionDocs.length}건`;
    docsEmployeeDone = false;
  } else if (missingCoreDocs.length > 0) {
    docTone = "todo";
    docState = `필수 ${missingCoreDocs.length}건 제출 필요`;
    docsEmployeeDone = false;
  } else if (summary.allCoreApproved && summary.pendingReviewCount === 0) {
    docTone = "done";
    docState = "승인 완료";
    docsEmployeeDone = true;
  } else {
    docTone = "waiting";
    docState = summary.pendingReviewCount > 0 ? `검수 대기 ${summary.pendingReviewCount}건` : "검수 진행 중";
    docsEmployeeDone = true;
  }
  const documents: PreboardingStepStatus = {
    key: "documents",
    index: 3,
    label: PREBOARDING_STEP_LABELS[3],
    tone: docTone,
    state: docState,
    isTask: docTone !== "info",
    employeeDone: docsEmployeeDone,
  };

  const days = daysUntil(hire.startDate, today);
  const company: PreboardingStepStatus = {
    key: "company",
    index: 2,
    label: PREBOARDING_STEP_LABELS[2],
    tone: visited(2) ? "done" : "info",
    state: visited(2) ? "확인함" : "읽어 보기",
    isTask: false,
    employeeDone: visited(2),
  };
  const firstDay: PreboardingStepStatus = {
    key: "firstDay",
    index: 4,
    label: PREBOARDING_STEP_LABELS[4],
    tone: visited(4) ? "done" : "info",
    state: `${dDayLabel(days)}${days !== null ? " · " : ""}${cfg.firstDayTime}`,
    isTask: false,
    employeeDone: visited(4),
  };
  const giftEnabled = cfg.welcomeKitEnabled;
  const giftChosen = hire.welcomeKitChoice !== "none";
  const gift: PreboardingStepStatus = {
    key: "gift",
    index: 5,
    label: giftEnabled ? PREBOARDING_STEP_LABELS[5] : "준비 완료",
    tone: giftEnabled ? (giftChosen ? "done" : "todo") : "info",
    state: giftEnabled
      ? giftChosen
        ? hire.welcomeKitChoice === "office_pickup"
          ? "직접 수령"
          : "배송 요청"
        : "수령 방법 선택"
      : "준비 현황",
    isTask: giftEnabled,
    employeeDone: giftEnabled ? giftChosen : true,
  };
  const welcome: PreboardingStepStatus = {
    key: "welcome",
    index: 0,
    label: PREBOARDING_STEP_LABELS[0],
    tone: "done",
    state: "합격",
    isTask: false,
    employeeDone: true,
  };

  const steps = [welcome, offer, company, documents, firstDay, gift];
  const tasks = steps.filter((s) => s.isTask);
  const tasksDone = tasks.filter((s) => s.employeeDone).length;

  let next: PreboardingNextAction;
  if (!hire.offerAccepted) {
    next = {
      step: 1,
      title: "입사 제안과 담당 업무를 확인해 주세요",
      detail:
        "소속팀과 담당 업무, 입사 조건을 확인한 뒤 입사 제안 수락을 완료하면 다음 준비가 열립니다.",
    };
  } else if (correctionDocs.length > 0) {
    const first = correctionDocs[0]!;
    next = {
      step: 3,
      title: `‘${first.title}’ 보완이 필요합니다`,
      detail:
        first.reviewStatus === "scan_failed"
          ? "제출한 파일을 확인할 수 없었어요. 다른 서식으로 다시 제출해 주세요."
          : first.revisionReason
            ? `인사팀 요청 · ${first.revisionReason}`
            : "보완 요청을 받은 항목은 안내 내용을 확인한 후 다시 제출할 수 있습니다.",
    };
  } else if (missingCoreDocs.length > 0) {
    next = {
      step: 3,
      title: `기본 서류 ${missingCoreDocs.length}건을 제출해 주세요`,
      detail: `${missingCoreDocs.map((d) => d.title).join(", ")} · 아직 처리해야 하는 서류가 있는지 확인해 주세요.`,
    };
  } else if (giftEnabled && !giftChosen) {
    next = {
      step: 5,
      title: "새로운 시작을 기념하는 웰컴 키트를 확인해 보세요",
      detail: "직접 수령 또는 배송 수령 중 원하는 방법을 선택할 수 있습니다.",
    };
  } else if (!visited(2)) {
    next = {
      step: 2,
      title: "에어프레미아의 가치와 함께 일할 조직을 만나보세요",
      detail: `${hire.department}의 역할과 에어프레미아의 일하는 방식을 소개합니다.`,
    };
  } else if (!visited(4)) {
    next = {
      step: 4,
      title: "첫 출근 장소와 일정을 미리 확인해 주세요",
      detail: `${cfg.firstDayTime} · ${cfg.firstDayLocation}`,
    };
  } else {
    next = {
      step: 5,
      title:
        docTone === "waiting"
          ? "제출을 마쳤습니다. 인사팀 검수를 기다리고 있습니다"
          : "이제 에어프레미아에서의 온보딩 여정을 시작합니다",
      detail:
        docTone === "waiting"
          ? "인사팀이 제출 서류를 확인 중입니다. 남은 입사 준비사항은 언제든 다시 확인할 수 있어요."
          : "남은 입사 준비사항은 언제든 다시 확인할 수 있어요.",
    };
  }

  return {
    steps,
    tasksTotal: tasks.length,
    tasksDone,
    next,
    docs: { ...summary, correctionDocs, missingCoreDocs },
    daysUntilStart: days,
    readyForOnboarding: hire.offerAccepted,
  };
}
