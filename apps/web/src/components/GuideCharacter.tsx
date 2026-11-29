export type GuideMood = "idle" | "guiding" | "moving" | "celebrating";

interface GuideCharacterProps {
  mood?: GuideMood;
  size?: number;
  className?: string;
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
      <img
        src="/media/guide-avatar.jpg"
        alt=""
        className="guide-avatar-img"
        draggable={false}
      />
      <span className={`guide-status-dot guide-dot-${mood}`} />
    </span>
  );
}
