import type {
  AuditoriumCourseConfig,
  LearningContent,
  PreboardingConfig,
  SyntheticHire,
} from "./contracts";

export type AuditoriumRow = "A" | "B" | "C" | "D" | "E" | "F";

export interface AuditoriumSeat {
  id: string; // e.g. "D-07"
  row: AuditoriumRow;
  col: number; // 1..16 (1..8 Left Block, 9..16 Right Block)
  block: "left" | "right";
  x: number; // percentage 0..100
  y: number; // percentage 0..100
  aisleWaypointId: string;
}

export interface AuditoriumWaypoint {
  id: string;
  label: string;
  x: number;
  y: number;
  neighbors: string[];
}

export interface AuditoriumHotspot {
  id: "entrance" | "desk" | "stage" | "seating";
  label: string;
  shortTag: string;
  description: string;
  x: number;
  y: number;
  waypointId: string;
}

export interface AuditoriumExampleNpc {
  id: string;
  seatId: string;
  initial: string;
  color: string;
  label: string;
}

export interface AuditoriumSession {
  index: number;
  code: string; // "SESSION 01" .. "SESSION 06"
  title: string;
  subtitle: string;
  durationLabel: string;
  format: "video" | "mission" | "summary" | "slides";
  headline: string;
  leadCopy: string;
  bullets: string[];
  cards?: { title: string; detail: string }[] | undefined;
  videoSrc?: string | undefined;
  transcript?: string[] | undefined;
  guideMessage: string;
  required?: boolean | undefined;
}

const ROWS: AuditoriumRow[] = ["A", "B", "C", "D", "E", "F"];

export const AUDITORIUM_SEATS: AuditoriumSeat[] = (() => {
  const seats: AuditoriumSeat[] = [];
  ROWS.forEach((row, rowIdx) => {
    const v = rowIdx / 5;
    for (let col = 1; col <= 16; col += 1) {
      const block = col <= 8 ? "left" : "right";
      const u = block === "left" ? (col - 1) / 7 : (col - 9) / 7;
      const baseX = block === "left" ? 45.2 : 63.2;
      const baseY = block === "left" ? 38.6 : 50.8;
      const x = +(baseX + u * 11.2 - v * 17.8).toFixed(2);
      const y = +(baseY + u * 7.0 + v * 15.2).toFixed(2);
      const colStr = String(col).padStart(2, "0");
      seats.push({
        id: `${row}-${colStr}`,
        row,
        col,
        block,
        x,
        y,
        aisleWaypointId: `wp-aisle-${row}`,
      });
    }
  });
  return seats;
})();

export const AUDITORIUM_WAYPOINTS: AuditoriumWaypoint[] = [
  {
    id: "wp-entrance",
    label: "강의장 입구",
    x: 27.6,
    y: 68.8,
    neighbors: ["wp-foyer-mid"],
  },
  {
    id: "wp-foyer-mid",
    label: "로비 통로",
    x: 34.8,
    y: 66.2,
    neighbors: ["wp-entrance", "wp-desk", "wp-aisle-south"],
  },
  {
    id: "wp-desk",
    label: "교육 자료 데스크",
    x: 41.2,
    y: 71.8,
    neighbors: ["wp-foyer-mid", "wp-aisle-south"],
  },
  {
    id: "wp-aisle-south",
    label: "중앙 통로 입구",
    x: 40.4,
    y: 64.8,
    neighbors: ["wp-foyer-mid", "wp-desk", "wp-aisle-F"],
  },
  {
    id: "wp-aisle-F",
    label: "중앙 통로 F열",
    x: 42.0,
    y: 63.4,
    neighbors: ["wp-aisle-south", "wp-aisle-E"],
  },
  {
    id: "wp-aisle-E",
    label: "중앙 통로 E열",
    x: 45.56,
    y: 60.36,
    neighbors: ["wp-aisle-F", "wp-aisle-D"],
  },
  {
    id: "wp-aisle-D",
    label: "중앙 통로 D열",
    x: 49.12,
    y: 57.32,
    neighbors: ["wp-aisle-E", "wp-aisle-C"],
  },
  {
    id: "wp-aisle-C",
    label: "중앙 통로 C열",
    x: 52.68,
    y: 54.28,
    neighbors: ["wp-aisle-D", "wp-aisle-B"],
  },
  {
    id: "wp-aisle-B",
    label: "중앙 통로 B열",
    x: 56.24,
    y: 51.24,
    neighbors: ["wp-aisle-C", "wp-aisle-A"],
  },
  {
    id: "wp-aisle-A",
    label: "중앙 통로 A열",
    x: 59.8,
    y: 48.2,
    neighbors: ["wp-aisle-B", "wp-stage-front"],
  },
  {
    id: "wp-stage-front",
    label: "무대 앞 통로",
    x: 63.4,
    y: 44.6,
    neighbors: ["wp-aisle-A"],
  },
];

export const AUDITORIUM_HOTSPOTS: AuditoriumHotspot[] = [
  {
    id: "entrance",
    label: "강의장 입구",
    shortTag: "입구",
    description:
      "한빛홀 대강의장 입구예요. 좌석 안내를 확인하고 중앙 통로를 따라 지정 좌석으로 이동하세요.",
    x: 26.8,
    y: 71.0,
    waypointId: "wp-entrance",
  },
  {
    id: "desk",
    label: "교육 자료 데스크",
    shortTag: "자료 데스크",
    description:
      "오늘 진행되는 공통교육 핸드북과 온보딩 핵심 자료를 언제든 열람할 수 있는 안내 데스크예요.",
    x: 43.2,
    y: 74.8,
    waypointId: "wp-desk",
  },
  {
    id: "stage",
    label: "무대 · 대형 LED 스크린",
    shortTag: "무대 · 스크린",
    description:
      "피플·운영팀 정민호 매니저의 진행으로 신규 입사자 환영식과 기업문화·일하는 방식 공통교육이 진행돼요.",
    x: 63.5,
    y: 35.5,
    waypointId: "wp-stage-front",
  },
];

// Visual example attendees (explicitly non-live, purely illustrative space atmosphere)
export const AUDITORIUM_EXAMPLE_NPCS: AuditoriumExampleNpc[] = [
  {
    id: "npc-1",
    seatId: "B-04",
    initial: "민",
    color: "#475569",
    label: "신규 입사자 예시",
  },
  {
    id: "npc-2",
    seatId: "C-11",
    initial: "수",
    color: "#334155",
    label: "신규 입사자 예시",
  },
  {
    id: "npc-3",
    seatId: "E-05",
    initial: "현",
    color: "#4f46e5",
    label: "신규 입사자 예시",
  },
  {
    id: "npc-4",
    seatId: "D-11",
    initial: "지",
    color: "#0f766e",
    label: "신규 입사자 예시",
  },
  {
    id: "npc-5",
    seatId: "A-10",
    initial: "태",
    color: "#1d4ed8",
    label: "신규 입사자 예시",
  },
  {
    id: "npc-6",
    seatId: "C-03",
    initial: "은",
    color: "#6d28d9",
    label: "신규 입사자 예시",
  },
];

const WAYPOINT_MAP = new Map(AUDITORIUM_WAYPOINTS.map((w) => [w.id, w]));
const SEAT_MAP = new Map(AUDITORIUM_SEATS.map((s) => [s.id, s]));

export function getAuditoriumSeat(seatId: string): AuditoriumSeat {
  return SEAT_MAP.get(seatId) ?? SEAT_MAP.get("D-07")!;
}

export function getAuditoriumWaypoint(wpId: string): AuditoriumWaypoint {
  return WAYPOINT_MAP.get(wpId) ?? AUDITORIUM_WAYPOINTS[0]!;
}

/** Deterministic per-hire seat assignment so each employee has their own designated seat */
export function getAssignedSeatForHire(hire: SyntheticHire): AuditoriumSeat {
  if (hire.id === "hire-jimin") return getAuditoriumSeat("D-07");
  if (hire.id === "hire-seoyeon") return getAuditoriumSeat("D-09");
  if (hire.id === "hire-minsu") return getAuditoriumSeat("C-08");
  const pool = ["C-07", "D-06", "D-10", "E-07", "C-10", "B-07"];
  let hash = 0;
  for (let i = 0; i < hire.id.length; i += 1) {
    hash = (hash * 31 + hire.id.charCodeAt(i)) % pool.length;
  }
  return getAuditoriumSeat(pool[Math.abs(hash) % pool.length] ?? "D-07");
}

/**
 * Shortest aisle-only path between two corridor waypoints (BFS),
 * optionally ending cleanly along the row aisle into a target seat (zero row/furniture clipping).
 */
export function findAuditoriumPath(
  fromId: string,
  targetId: string,
): { id: string; x: number; y: number }[] {
  const fromSeat = SEAT_MAP.get(fromId);
  const targetSeat = SEAT_MAP.get(targetId);

  const startWpId = fromSeat ? fromSeat.aisleWaypointId : fromId;
  const endWpId = targetSeat ? targetSeat.aisleWaypointId : targetId;

  const points: { id: string; x: number; y: number }[] = [];

  if (fromSeat && fromSeat.id === targetSeat?.id) {
    return [];
  }

  if (fromSeat) {
    const exitWp = getAuditoriumWaypoint(fromSeat.aisleWaypointId);
    points.push({ id: exitWp.id, x: exitWp.x, y: exitWp.y });
  }

  if (startWpId !== endWpId) {
    const queue: string[][] = [[startWpId]];
    const visited = new Set<string>([startWpId]);
    let found: string[] | null = null;

    while (queue.length > 0) {
      const path = queue.shift()!;
      const cur = path[path.length - 1]!;
      if (cur === endWpId) {
        found = path;
        break;
      }
      const node = WAYPOINT_MAP.get(cur);
      if (!node) continue;
      for (const nextId of node.neighbors) {
        if (!visited.has(nextId)) {
          visited.add(nextId);
          queue.push([...path, nextId]);
        }
      }
    }

    if (found) {
      for (const wpId of found.slice(1)) {
        const wp = getAuditoriumWaypoint(wpId);
        points.push({ id: wp.id, x: wp.x, y: wp.y });
      }
    }
  }

  if (targetSeat) {
    points.push({
      id: targetSeat.id,
      x: targetSeat.x,
      y: targetSeat.y,
    });
  }

  return points;
}

export interface AuditoriumCheckpointState {
  sessionIndex: number;
  practiceDone: boolean;
  seated: boolean;
  visitedIndices: number[];
}

export function encodeAuditoriumCheckpoint(
  data: AuditoriumCheckpointState,
): string {
  const visited = [...new Set(data.visitedIndices)]
    .filter((n) => Number.isInteger(n) && n >= 0)
    .sort((a, b) => a - b)
    .join(",");
  return `auditorium:session=${data.sessionIndex}|practice=${data.practiceDone ? 1 : 0}|seated=${data.seated ? 1 : 0}|visited=${visited}`;
}

export function parseAuditoriumCheckpoint(
  replyBox: string | null | undefined,
  maxSessionCount = 20,
): AuditoriumCheckpointState | null {
  if (!replyBox || !replyBox.startsWith("auditorium:")) return null;
  const sessionMatch = /session=(\d+)/.exec(replyBox);
  const practiceMatch = /practice=([01])/.exec(replyBox);
  const seatedMatch = /seated=([01])/.exec(replyBox);
  const visitedMatch = /visited=([0-9,]*)/.exec(replyBox);
  if (!sessionMatch) return null;
  const sessionIndex = Math.max(
    0,
    Math.min(Math.max(0, maxSessionCount - 1), Number(sessionMatch[1])),
  );
  const visitedIndices = visitedMatch?.[1]
    ? visitedMatch[1]
        .split(",")
        .filter(Boolean)
        .map(Number)
        .filter((n) => Number.isInteger(n) && n >= 0)
    : Array.from({ length: sessionIndex + 1 }, (_, i) => i);
  if (!visitedIndices.includes(sessionIndex)) {
    visitedIndices.push(sessionIndex);
  }
  return {
    sessionIndex,
    practiceDone: practiceMatch?.[1] === "1",
    seated: seatedMatch?.[1] === "1",
    visitedIndices,
  };
}

export interface AuditoriumCheckpointSyncOutcome {
  persisted: AuditoriumCheckpointState;
  error: string | null;
}

/**
 * Pure transition helper separating transient viewing state from confirmed persisted state:
 * only advances `persisted` when the storage commit returned `ok: true`.
 */
export function resolveAuditoriumCheckpointSync(
  previousPersisted: AuditoriumCheckpointState,
  attempted: AuditoriumCheckpointState,
  saveResult: { ok: boolean; message: string },
): AuditoriumCheckpointSyncOutcome {
  if (saveResult.ok) {
    return {
      persisted: { ...attempted },
      error: null,
    };
  }
  return {
    persisted: { ...previousPersisted },
    error:
      saveResult.message ||
      "진행 상태를 저장하지 못했습니다. 잠시 후 다시 시도해 주세요.",
  };
}

export interface AuditoriumCompletionGateResult {
  hasMissionSession: boolean;
  missingRequiredIndices: number[];
  missingRequiredCodes: string[];
  firstMissingRequiredIndex: number | null;
  missionSessionIndex: number | null;
  showCompletionControl: boolean;
  canComplete: boolean;
  blockedReason: string | null;
}

/**
 * Evaluates whether the auditorium completion control should render on the current session
 * and whether all completion criteria are satisfied.
 * Always exposes the completion control on ANY last session (regardless of format:
 * slides, video, mission, or summary) as well as any summary session so deleting,
 * changing format of, or reordering summary sessions can never strand a hire.
 */
export function evaluateAuditoriumCompletionGate(params: {
  sessions: AuditoriumSession[];
  sessionIndex: number;
  visitedIndices: number[];
  completionRule?: AuditoriumCourseConfig["completionRule"] | undefined;
  practiceDone: boolean;
  hasAssignedActivity: boolean;
  isContentPublished: boolean;
  isCompleted: boolean;
}): AuditoriumCompletionGateResult {
  const {
    sessions,
    sessionIndex,
    visitedIndices,
    completionRule,
    practiceDone,
    hasAssignedActivity,
    isContentPublished,
    isCompleted,
  } = params;

  const currentSession = sessions[sessionIndex] ?? null;
  const isLastSession =
    sessions.length > 0 && sessionIndex === sessions.length - 1;
  const showCompletionControl = Boolean(
    sessions.length > 0 &&
    (isLastSession || currentSession?.format === "summary"),
  );

  const effectiveVisited = visitedIndices.includes(sessionIndex)
    ? visitedIndices
    : [...visitedIndices, sessionIndex];

  const missionIdx = sessions.findIndex((s) => s.format === "mission");
  const hasMissionSession = missionIdx >= 0;

  const missingRequired =
    completionRule === "practice_only"
      ? []
      : sessions.filter(
          (s) =>
            s.required !== false &&
            s.format !== "summary" &&
            !effectiveVisited.includes(s.index),
        );

  let blockedReason: string | null = null;
  if (!hasAssignedActivity) {
    blockedReason =
      "현재 배정된 대강의장 공통교육이 없습니다. 관리자 여정에서 대강의장 교육을 배정해 주세요.";
  } else if (!isContentPublished) {
    blockedReason = "아직 게시되지 않은 교육 콘텐츠는 완료 처리할 수 없습니다.";
  } else if (sessions.length === 0) {
    blockedReason =
      "구성된 대강의장 교육 세션이 없습니다. 관리자에게 세션 구성을 문의해 주세요.";
  } else if (missingRequired.length > 0 && !isCompleted) {
    blockedReason = `필수 세션(${missingRequired.map((s) => s.code).join(", ")})을 모두 확인해야 수료 기록이 활성화됩니다.`;
  } else if (hasMissionSession && !practiceDone && !isCompleted) {
    const missionSess = sessions[missionIdx];
    blockedReason = `${missionSess?.code ?? "실무 판단"} ‘${missionSess?.title ?? "실무 판단"}’ 활동을 완료해야 최종 수료 기록이 활성화됩니다.`;
  }

  return {
    hasMissionSession,
    missingRequiredIndices: missingRequired.map((s) => s.index),
    missingRequiredCodes: missingRequired.map((s) => s.code),
    firstMissingRequiredIndex: missingRequired[0]?.index ?? null,
    missionSessionIndex: missionIdx >= 0 ? missionIdx : null,
    showCompletionControl,
    canComplete: blockedReason === null,
    blockedReason,
  };
}

/**
 * Build the Auditorium Onboarding Curriculum dynamically from either:
 * 1) Admin-configured AuditoriumCourseConfig (snapshotted per published program version), OR
 * 2) Legacy default 6-session Hanbit Tech Welcome curriculum.
 */
export function buildAuditoriumSessions(
  companyName: string,
  config: PreboardingConfig,
  content: LearningContent | null,
  hire: SyntheticHire,
  courseConfig?: AuditoriumCourseConfig | null,
): AuditoriumSession[] {
  if (courseConfig && courseConfig.sessions.length > 0) {
    return courseConfig.sessions.map((item, idx) => ({
      index: idx,
      code: item.code || `SESSION ${String(idx + 1).padStart(2, "0")}`,
      title: item.title,
      subtitle: item.subtitle || courseConfig.title,
      durationLabel:
        item.format === "video"
          ? "영상 · 1분"
          : item.format === "mission"
            ? "원칙 + 실무 판단"
            : item.format === "summary"
              ? "수료 확인"
              : "슬라이드 · 2분",
      format: item.format,
      headline: item.headline,
      leadCopy: item.leadCopy,
      bullets: item.bullets.length > 0 ? item.bullets : [item.leadCopy],
      videoSrc:
        item.format === "video" ? "/media/welcome-film.webm" : undefined,
      transcript:
        item.format === "video"
          ? [
              `“안녕하세요, ${hire.name}님! ${courseConfig.title}에 오신 것을 환영합니다.”`,
              item.leadCopy,
              ...item.bullets,
            ]
          : undefined,
      guideMessage:
        item.guideMessage ||
        `${item.title} 세션 내용을 대형 스크린에서 확인해 보세요.`,
      required: item.required,
    }));
  }

  const firstName = hire.name.length >= 2 ? hire.name.slice(1) : hire.name;
  const titleBase = content?.title ?? `${companyName} 신규 입사자 환영식`;
  const summaryLines =
    content && content.summaryCards.length > 0
      ? content.summaryCards
      : [
          "원칙 1 · 모든 일정 변경과 결정 근거는 팀 공유 보드에 1차 기록합니다.",
          "원칙 2 · HR 개인정보·서류는 전용 보안 경로로만 제출합니다.",
          "원칙 3 · 모호한 요청은 추측 대신 목적·산출물·기한을 먼저 확인합니다.",
        ];

  const lead = config.teamMembers.find((m) => m.id === "mem-lead");
  const mentor = config.teamMembers.find((m) => m.id === "mem-mentor");
  const buddy = config.teamMembers.find((m) => m.id === "mem-buddy");

  return [
    {
      index: 0,
      code: "SESSION 01",
      title: "새로운 시작",
      subtitle: `${titleBase} · 환영 인사`,
      durationLabel: "환영 영상 · 1분",
      format: "video",
      headline: `${hire.name}님, ${companyName} 합류를 진심으로 환영합니다`,
      leadCopy: `${hire.department} ${hire.roleTitle} 포지션으로 함께하게 된 ${firstName}님을 환영합니다. 아래 환영 영상을 재생하거나 자막 텍스트를 확인해 보세요.`,
      bullets: [
        `${config.welcomeSubcopy}`,
        `진행: 피플·운영팀 ${config.teamMembers.find((m) => m.id === "mem-hr")?.name ?? "정민호"} 매니저`,
      ],
      videoSrc: "/media/welcome-film.webm",
      transcript: [
        `“안녕하세요, ${companyName} 신규 입사자 여러분! 오늘 한빛홀 신규 입사자 환영식에 함께해 주셔서 진심으로 반갑습니다.”`,
        `“${config.companyIntro}”`,
        `“오늘 공통교육에서는 우리 회사의 미션과 비전, 핵심가치, 그리고 함께 일하는 방식을 살펴본 뒤 소속팀 업무 공간과 실무 OJT로 여정을 이어가게 됩니다.”`,
      ],
      guideMessage:
        "자리에 도착했어요. 이제 앞쪽 대형 스크린에서 환영 영상과 메시지를 확인할 수 있어요.",
    },
    {
      index: 1,
      code: "SESSION 02",
      title: "우리 회사의 미션과 비전",
      subtitle: `${companyName}가 해결하는 문제와 방향`,
      durationLabel: "슬라이드 · 2분",
      format: "slides",
      headline: config.mission,
      leadCopy: config.companyIntro,
      bullets: [
        `미션: ${config.mission}`,
        `비전: ${config.vision}`,
        `${hire.department}의 역할: ${config.teamIntroSummary}`,
      ],
      cards: [
        { title: "MISSION", detail: config.mission },
        { title: "VISION", detail: config.vision },
        {
          title: `${hire.department} 연결`,
          detail: `${firstName}님은 ${hire.roleTitle}로서 제품·개발·운영 동료와 함께 고객 문제를 정의하고 빠르게 개선합니다.`,
        },
      ],
      guideMessage: `${companyName}의 미션과 비전이 ${hire.department}의 실제 일과 어떻게 연결되는지 확인해 보세요.`,
    },
    {
      index: 2,
      code: "SESSION 03",
      title: "우리의 인재상과 핵심가치",
      subtitle: "함께 성장하는 한빛테크의 3가지 기준",
      durationLabel: "슬라이드 · 2분",
      format: "slides",
      headline: "고객 중심 · 협업과 신뢰 · 지속적인 학습과 성장",
      leadCopy:
        "우리가 매일 의사결정을 내리고 동료와 협업할 때 기준으로 삼는 핵심가치입니다.",
      bullets: config.teamDuties.map((d) => `${d.title} — ${d.detail}`),
      cards: [
        {
          title: "01. 고객 중심",
          detail:
            config.teamDuties[0]?.detail ??
            "사용자가 업무 흐름에서 망설이는 지점을 데이터와 인터뷰로 확인해 우선순위를 정해요.",
        },
        {
          title: "02. 협업과 신뢰",
          detail:
            config.teamDuties[1]?.detail ??
            "디자인·개발·운영 부서가 공유 보드에서 일정과 산출물 기준을 투명하게 맞춥니다.",
        },
        {
          title: "03. 지속적인 학습과 성장",
          detail:
            config.teamDuties[2]?.detail ??
            "출시 이후 지표를 회고하고 다음 개선안으로 연결하며 스스로 판단 기준을 쌓아요.",
        },
      ],
      guideMessage:
        "세 가지 핵심가치는 앞으로 진행할 팀 협업과 실무 OJT의 판단 기준이 돼요.",
    },
    {
      index: 3,
      code: "SESSION 04",
      title: "우리가 일하는 방식",
      subtitle: content?.sourceTitle ?? "협업 원칙 및 상황별 판단 활동",
      durationLabel: "원칙 + 실무 판단",
      format: "mission",
      headline: "투명한 공유 · 안전한 정보 관리 · 명확한 선확인",
      leadCopy:
        "한빛테크의 일하는 방식 원칙을 확인한 뒤, 실제 업무 상황 판단 활동을 완료해 주세요.",
      bullets: summaryLines,
      guideMessage:
        "이번 내용은 한빛테크에서 동료들과 함께 일하는 방식이에요. 방금 배운 내용을 실무 판단 활동에 적용해 볼까요?",
    },
    {
      index: 4,
      code: "SESSION 05",
      title: "앞으로의 온보딩 여정",
      subtitle: "소속팀 동료 · 가상 오피스 · 실무 OJT 연결",
      durationLabel: "여정 로드맵",
      format: "slides",
      headline: `${firstName}님을 기다리는 팀 동료와 다음 여정`,
      leadCopy:
        "공통교육이 끝나면 2.5D 가상 오피스의 소속팀 공간과 프로젝트룸에서 동료들과 실무 OJT를 이어가게 됩니다.",
      bullets: [
        `${lead ? `${lead.name} ${lead.relation} (${lead.firstDayPlace})` : "소속팀장"}: 팀 목표와 첫 달 역할 정렬`,
        `${mentor ? `${mentor.name} ${mentor.relation} (${mentor.firstDayPlace})` : "실무 사수"}: OJT-01 모호한 요청 접수 협업`,
        `${buddy ? `${buddy.name} ${buddy.relation} (${buddy.firstDayPlace})` : "버디"}: 사내 채널·라운지·문서 적응 지원`,
      ],
      cards: [
        {
          title: "1단계 · 공통교육 (현재)",
          detail: "한빛홀 대강의장에서 회사 미션·가치·일하는 방식 이수",
        },
        {
          title: "2단계 · 소속팀 & 협업",
          detail: "가상 오피스 소속팀 업무 공간에서 팀 협업 방식 확인",
        },
        {
          title: "3단계 · 실무 OJT",
          detail: "프로젝트룸에서 박도현 사수와 실무 메신저 OJT-01 수행",
        },
      ],
      guideMessage:
        "곧 만나게 될 팀장·사수·버디와 다음 가상 오피스 미션 흐름을 미리 확인해 보세요.",
    },
    {
      index: 5,
      code: "SESSION 06",
      title: "교육 완료",
      subtitle: "핵심 요약 · 이수 기록 반영 · 다음 공간 이동",
      durationLabel: "수료 확인",
      format: "summary",
      headline: `${titleBase} 수료 확인`,
      leadCopy:
        "모든 세션과 실무 판단 활동을 마치셨다면 아래 ‘교육 완료 기록하기’를 눌러 온보딩 여정 지도와 담당자 현황에 반영해 주세요.",
      bullets: [
        "환영 메시지 및 기업 미션·비전·핵심가치 확인",
        "팀 공유 보드 기록 · 보안 수칙 · 선확인 후착수 원칙 학습 및 판단 활동 완료",
        "완료 기록은 온보딩 Journey Map 및 기업 관리자 현황에 실시간 반영됩니다.",
      ],
      guideMessage:
        "공통교육을 마쳤어요. 완료를 기록한 뒤 이제 우리 팀의 업무 공간으로 이동해 볼까요?",
    },
  ];
}
