export type GuideMood = "idle" | "guiding" | "moving" | "celebrating";

interface GuideCharacterProps {
  mood?: GuideMood;
  size?: number;
  className?: string;
}

/** Shared Air Premia winged guide robot (identical to HR AdminGuide avatar). */
export function AirGuideRobot({ className = "" }: { className?: string }) {
  return (
    <span
      className={`air-guide-robot ${className}`.trim()}
      aria-hidden="true"
    >
      <span className="air-guide-robot-wings" />
      <span className="air-guide-robot-body">
        <span className="air-guide-robot-face" />
      </span>
    </span>
  );
}

export function GuideCharacter({
  mood = "idle",
  size = 44,
  className = "",
}: GuideCharacterProps) {
  return (
    <span
      className={`guide-avatar-badge guide-char-${mood} ${className}`.trim()}
      style={{ width: size, height: size }}
      aria-hidden="true"
    >
      <AirGuideRobot />
      <span className={`guide-status-dot guide-dot-${mood}`} />
    </span>
  );
}
