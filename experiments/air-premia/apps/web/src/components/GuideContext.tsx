import {
  createContext,
  useCallback,
  useContext,
  useState,
  type ReactNode,
} from "react";
import type { GuideMood } from "./GuideCharacter";

const GUIDE_MINIMIZED_STORAGE_KEY = "preon.guide.minimized.v31";

export interface SpaceGuideBridge {
  isGuided: boolean;
  isFirstVisit: boolean;
  currentRoomLabel: string | null;
  recommendedRoomLabel: string | null;
  recommendedMissionTitle: string | null;
  canRequestGuide: boolean;
  onRequestConsent: (() => void) | null;
  onStopGuide: (() => void) | null;
}

export interface LearningGuideBridge {
  activityTitle: string;
  contentKind: "A" | "B" | "C";
  stepIndex: number;
  totalSteps: number;
  completed: boolean;
  ojtCode?: string | undefined;
  /** When true, mission runs inside the Virtual Office modal which hosts the unified Guide directly (prevents duplicate external Guide). */
  inModal?: boolean | undefined;
}

export interface JourneyGuideBridge {
  selectedStageLabel: string | null;
  selectedTitle: string | null;
  hasViewedDetail: boolean;
  spaceEnabled: boolean;
  onEnterVirtualOffice: (() => void) | null;
}

export interface AuditoriumGuideBridge {
  phase: "entry" | "moving" | "arrived" | "seated" | "practice" | "completed";
  seatId: string;
  programTitle: string;
  sessionCode: string;
  sessionTitle: string;
  sessionGuideMessage: string;
  onWalkWithGuide: (() => void) | null;
  onSitDown: (() => void) | null;
  onOpenPractice: (() => void) | null;
  onGoToVirtualOffice: (() => void) | null;
}

export interface PreboardingGuideBridge {
  step: number;
  onNext: () => void;
}

interface GuideContextValue {
  preboardingBridge: PreboardingGuideBridge | null;
  setPreboardingBridge: (bridge: PreboardingGuideBridge | null) => void;
  minimized: boolean;
  expanded: boolean;
  setMinimized: (val: boolean) => void;
  setExpanded: (val: boolean) => void;
  celebrationTrigger: number;
  triggerCelebration: () => void;
  spaceBridge: SpaceGuideBridge | null;
  setSpaceBridge: (bridge: SpaceGuideBridge | null) => void;
  learningBridge: LearningGuideBridge | null;
  setLearningBridge: (bridge: LearningGuideBridge | null) => void;
  journeyBridge: JourneyGuideBridge | null;
  setJourneyBridge: (bridge: JourneyGuideBridge | null) => void;
  auditoriumBridge: AuditoriumGuideBridge | null;
  setAuditoriumBridge: (bridge: AuditoriumGuideBridge | null) => void;
  moodOverride: GuideMood | null;
  setMoodOverride: (mood: GuideMood | null) => void;
}

const GuideContext = createContext<GuideContextValue | null>(null);

function readInitialMinimized(): boolean {
  if (typeof window === "undefined") return false;
  try {
    const saved = window.sessionStorage.getItem(GUIDE_MINIMIZED_STORAGE_KEY);
    if (saved === "1") return true;
    if (saved === "0") return false;
  } catch {
    // ignore storage restriction
  }
  return true;
}

export function GuideProvider({ children }: { children: ReactNode }) {
  const [preboardingBridge, setPreboardingBridge] = useState<PreboardingGuideBridge | null>(null);
  const [minimized, setMinimizedState] =
    useState<boolean>(readInitialMinimized);
  const [expanded, setExpanded] = useState(false);
  const [celebrationTrigger, setCelebrationTrigger] = useState(0);
  const [spaceBridge, setSpaceBridge] = useState<SpaceGuideBridge | null>(null);
  const [learningBridge, setLearningBridge] =
    useState<LearningGuideBridge | null>(null);
  const [journeyBridge, setJourneyBridge] = useState<JourneyGuideBridge | null>(
    null,
  );
  const [auditoriumBridge, setAuditoriumBridge] =
    useState<AuditoriumGuideBridge | null>(null);
  const [moodOverride, setMoodOverride] = useState<GuideMood | null>(null);

  const setMinimized = useCallback((val: boolean) => {
    setMinimizedState(val);
    if (typeof window !== "undefined") {
      try {
        window.sessionStorage.setItem(
          GUIDE_MINIMIZED_STORAGE_KEY,
          val ? "1" : "0",
        );
      } catch {
        // ignore
      }
    }
  }, []);

  const triggerCelebration = useCallback(() => {
    setCelebrationTrigger((n) => n + 1);
  }, []);

  return (
    <GuideContext.Provider
      value={{
        preboardingBridge,
        setPreboardingBridge,
        minimized,
        expanded,
        setMinimized,
        setExpanded,
        celebrationTrigger,
        triggerCelebration,
        spaceBridge,
        setSpaceBridge,
        learningBridge,
        setLearningBridge,
        journeyBridge,
        setJourneyBridge,
        auditoriumBridge,
        setAuditoriumBridge,
        moodOverride,
        setMoodOverride,
      }}
    >
      {children}
    </GuideContext.Provider>
  );
}

export function useGuide(): GuideContextValue {
  const ctx = useContext(GuideContext);
  if (!ctx) {
    throw new Error("useGuide must be used inside GuideProvider");
  }
  return ctx;
}
