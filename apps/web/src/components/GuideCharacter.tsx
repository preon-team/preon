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
  const beaconColor =
    mood === "celebrating"
      ? "#F59E0B"
      : mood === "moving"
        ? "#10B981"
        : "#3584FB";

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      className={`guide-char guide-char-${mood} ${className}`.trim()}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="preonGuideBody" x1="12" y1="12" x2="52" y2="56">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="100%" stopColor="#E6F2FF" />
        </linearGradient>
        <linearGradient id="preonGuideVisor" x1="18" y1="24" x2="46" y2="44">
          <stop offset="0%" stopColor="#1D4ED8" />
          <stop offset="100%" stopColor="#0F766E" />
        </linearGradient>
      </defs>

      {/* Soft ground shadow */}
      <ellipse cx="32" cy="58" rx="16" ry="3.5" fill="rgba(15, 23, 42, 0.14)" />

      {/* Compass beacon antenna */}
      <path
        d="M32 14V8"
        stroke="#2563EB"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
      <circle cx="32" cy="7" r="4" fill={beaconColor} />
      <circle cx="30.8" cy="5.8" r="1.2" fill="#FFFFFF" opacity="0.85" />

      {/* Celebration sparkles */}
      {mood === "celebrating" && (
        <g stroke="#F59E0B" strokeWidth="2" strokeLinecap="round">
          <path d="M10 17h5M12.5 14.5v5" />
          <path d="M51 15h5M53.5 12.5v5" />
          <circle cx="54" cy="30" r="1.8" fill="#10B981" stroke="none" />
        </g>
      )}

      {/* Side ear-pods */}
      <rect x="8" y="29" width="5" height="12" rx="2.5" fill="#93C5FD" />
      <rect x="51" y="29" width="5" height="12" rx="2.5" fill="#93C5FD" />

      {/* Main porcelain orb chassis */}
      <rect
        x="12"
        y="15"
        width="40"
        height="38"
        rx="18"
        fill="url(#preonGuideBody)"
        stroke="#3584FB"
        strokeWidth="2.2"
      />

      {/* Inner curved visor */}
      <rect
        x="17"
        y="23"
        width="30"
        height="20"
        rx="10"
        fill="url(#preonGuideVisor)"
      />

      {/* Expressive eyes by mood */}
      {mood === "celebrating" ? (
        <g stroke="#FFFFFF" strokeWidth="2.6" strokeLinecap="round" fill="none">
          <path d="M22.5 33.5c1.2-2.6 3.8-2.6 5 0" />
          <path d="M36.5 33.5c1.2-2.6 3.8-2.6 5 0" />
        </g>
      ) : mood === "moving" ? (
        <g>
          <circle cx="26.5" cy="32" r="2.7" fill="#FFFFFF" />
          <circle cx="38.5" cy="32" r="2.7" fill="#FFFFFF" />
          <path
            d="M29 37.5c2 1.4 4.5 1.4 6.5 0"
            stroke="#A7F3D0"
            strokeWidth="2"
            strokeLinecap="round"
          />
        </g>
      ) : mood === "guiding" ? (
        <g>
          <circle cx="25.5" cy="32" r="2.9" fill="#FFFFFF" />
          <circle cx="38.5" cy="32" r="2.9" fill="#FFFFFF" />
          <circle cx="26.5" cy="31" r="1" fill="#38BDF8" />
          <circle cx="39.5" cy="31" r="1" fill="#38BDF8" />
          <path
            d="M28.5 37.5c2 1.5 5 1.5 7 0"
            stroke="#BFDBFE"
            strokeWidth="2"
            strokeLinecap="round"
          />
        </g>
      ) : (
        <g>
          <ellipse cx="25.5" cy="32.5" rx="2.6" ry="3" fill="#FFFFFF" />
          <ellipse cx="38.5" cy="32.5" rx="2.6" ry="3" fill="#FFFFFF" />
          <path
            d="M29 38c1.8 1.2 4.2 1.2 6 0"
            stroke="#93C5FD"
            strokeWidth="1.9"
            strokeLinecap="round"
          />
        </g>
      )}

      {/* Subtle chest badge */}
      <rect x="27" y="46.5" width="10" height="3" rx="1.5" fill="#3584FB" />
    </svg>
  );
}
