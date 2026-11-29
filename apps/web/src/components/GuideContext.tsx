import {
  createContext,
  useCallback,
  useContext,
  useState,
  type ReactNode,
} from "react";
import type { GuideMood } from "./GuideCharacter";

export interface SpaceGuideBridge {
  isGuided: boolean;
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
}

interface GuideContextValue {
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
  moodOverride: GuideMood | null;
  setMoodOverride: (mood: GuideMood | null) => void;
}

const GuideContext = createContext<GuideContextValue | null>(null);

export function GuideProvider({ children }: { children: ReactNode }) {
  const [minimized, setMinimized] = useState(() =>
    typeof window !== "undefined" ? window.innerWidth <= 900 : false,
  );
  const [expanded, setExpanded] = useState(false);
  const [celebrationTrigger, setCelebrationTrigger] = useState(0);
  const [spaceBridge, setSpaceBridge] = useState<SpaceGuideBridge | null>(null);
  const [learningBridge, setLearningBridge] =
    useState<LearningGuideBridge | null>(null);
  const [moodOverride, setMoodOverride] = useState<GuideMood | null>(null);

  const triggerCelebration = useCallback(() => {
    setCelebrationTrigger((n) => n + 1);
  }, []);

  return (
    <GuideContext.Provider
      value={{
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
