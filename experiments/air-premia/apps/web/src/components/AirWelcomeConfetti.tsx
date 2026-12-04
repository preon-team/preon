import { useEffect, useRef } from "react";

interface ConfettiPiece {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  aspect: number;
  color: string;
  rotation: number;
  rotationSpeed: number;
  tilt: number;
  tiltSpeed: number;
  shape: "ribbon" | "circle" | "diamond";
  life: number;
  maxLife: number;
}

const COLORS = [
  "#004E9E", // Air Royal Blue
  "#2B8AE2", // Air Sky Blue
  "#F5B731", // Celebration Gold
  "#F26D5B", // Warm Coral
  "#1E9E7A", // Fresh Mint
  "#78A9FF", // Soft Azure
];

function createCannonBurst(
  side: "left" | "right",
  width: number,
  height: number,
  originYRatio: number,
  count: number,
): ConfettiPiece[] {
  const originX = side === "left" ? -8 : width + 8;
  const originY = height * originYRatio;
  const pieces: ConfettiPiece[] = [];
  const shapes: ConfettiPiece["shape"][] = ["ribbon", "ribbon", "circle", "diamond"];

  for (let i = 0; i < count; i++) {
    // Launch angle inward and upward from left or right edge
    const spreadDeg = 18 + Math.random() * 44; // 18°..62° above horizontal
    const rad = (spreadDeg * Math.PI) / 180;
    const speed = (10.5 + Math.random() * 11.5) * Math.min(1.25, Math.max(0.72, width / 1280));
    const dir = side === "left" ? 1 : -1;

    pieces.push({
      x: originX,
      y: originY + (Math.random() - 0.5) * 40,
      vx: Math.cos(rad) * speed * dir,
      vy: -Math.sin(rad) * speed - Math.random() * 2.5,
      size: 6 + Math.random() * 6,
      aspect: 0.45 + Math.random() * 0.45,
      color: COLORS[Math.floor(Math.random() * COLORS.length)]!,
      rotation: Math.random() * Math.PI * 2,
      rotationSpeed: (Math.random() - 0.5) * 0.24,
      tilt: Math.random() * Math.PI * 2,
      tiltSpeed: 0.08 + Math.random() * 0.14,
      shape: shapes[Math.floor(Math.random() * shapes.length)]!,
      life: 0,
      maxLife: 135 + Math.floor(Math.random() * 55),
    });
  }
  return pieces;
}

export function AirWelcomeConfetti() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (
      typeof window === "undefined" ||
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
    ) {
      return;
    }

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let width = window.innerWidth;
    let height = window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener("resize", resize);

    const pieces: ConfettiPiece[] = [
      ...createCannonBurst("left", width, height, 0.72, 48),
      ...createCannonBurst("right", width, height, 0.72, 48),
    ];

    const secondWaveTimer = window.setTimeout(() => {
      pieces.push(
        ...createCannonBurst("left", width, height, 0.44, 30),
        ...createCannonBurst("right", width, height, 0.44, 30),
      );
    }, 240);

    let rafId = 0;

    const render = () => {
      ctx.clearRect(0, 0, width, height);

      for (let i = pieces.length - 1; i >= 0; i--) {
        const p = pieces[i]!;
        p.life += 1;
        if (p.life >= p.maxLife || p.y > height + 40) {
          pieces.splice(i, 1);
          continue;
        }

        // Physics: smooth air drag + gentle gravity + subtle flutter
        p.vx *= 0.983;
        p.vy = p.vy * 0.985 + 0.24;
        p.x += p.vx + Math.sin(p.tilt) * 0.45;
        p.y += p.vy;
        p.rotation += p.rotationSpeed;
        p.tilt += p.tiltSpeed;

        const fadeStart = p.maxLife * 0.68;
        const alpha =
          p.life > fadeStart
            ? Math.max(0, 1 - (p.life - fadeStart) / (p.maxLife - fadeStart))
            : 1;

        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rotation);
        ctx.fillStyle = p.color;

        if (p.shape === "circle") {
          ctx.beginPath();
          ctx.arc(0, 0, p.size * 0.42, 0, Math.PI * 2);
          ctx.fill();
        } else if (p.shape === "diamond") {
          const r = p.size * 0.55;
          ctx.scale(Math.cos(p.tilt), 1);
          ctx.beginPath();
          ctx.moveTo(0, -r);
          ctx.lineTo(r * 0.72, 0);
          ctx.lineTo(0, r);
          ctx.lineTo(-r * 0.72, 0);
          ctx.closePath();
          ctx.fill();
        } else {
          const w = p.size;
          const h = p.size * p.aspect;
          ctx.scale(Math.cos(p.tilt), 1);
          ctx.fillRect(-w / 2, -h / 2, w, h);
        }
        ctx.restore();
      }

      if (pieces.length > 0) {
        rafId = window.requestAnimationFrame(render);
      } else {
        ctx.clearRect(0, 0, width, height);
      }
    };

    rafId = window.requestAnimationFrame(render);

    return () => {
      window.clearTimeout(secondWaveTimer);
      window.cancelAnimationFrame(rafId);
      window.removeEventListener("resize", resize);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 45,
        pointerEvents: "none",
      }}
    />
  );
}
