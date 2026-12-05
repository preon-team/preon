import { useId, useRef, useState, type PointerEvent } from "react";

const width = 880;
const height = 224;
type Point = { x: number; y: number };

export function OfferSignaturePad({
  onChange,
}: {
  onChange: (image: string | null) => void;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const pointer = useRef<{ id: number; last: Point } | null>(null);
  const [hasInk, setHasInk] = useState(false);
  const ink = useRef(false);
  const hintId = useId();

  function position(event: PointerEvent<HTMLCanvasElement>): Point {
    const bounds = event.currentTarget.getBoundingClientRect();
    return {
      x: Math.min(width, Math.max(0, (event.clientX - bounds.left) * width / bounds.width)),
      y: Math.min(height, Math.max(0, (event.clientY - bounds.top) * height / bounds.height)),
    };
  }

  function start(event: PointerEvent<HTMLCanvasElement>) {
    if (pointer.current || event.button !== 0) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    pointer.current = { id: event.pointerId, last: position(event) };
  }

  function move(event: PointerEvent<HTMLCanvasElement>) {
    const stroke = pointer.current;
    if (!stroke || stroke.id !== event.pointerId) return;

    const next = position(event);
    if (next.x === stroke.last.x && next.y === stroke.last.y) return;
    const context = event.currentTarget.getContext("2d");
    if (!context) return;

    context.strokeStyle = "#15395e";
    context.lineWidth = 4;
    context.lineCap = "round";
    context.beginPath();
    context.moveTo(stroke.last.x, stroke.last.y);
    context.lineTo(next.x, next.y);
    context.stroke();
    stroke.last = next;
    if (!ink.current) {
      ink.current = true;
      setHasInk(true);
    }
  }

  function finish(event: PointerEvent<HTMLCanvasElement>) {
    if (pointer.current?.id !== event.pointerId) return;
    pointer.current = null;
    if (ink.current) onChange(event.currentTarget.toDataURL("image/png"));
  }

  function clear() {
    const surface = canvas.current;
    if (!surface) return;
    pointer.current = null;
    surface.getContext("2d")?.clearRect(0, 0, width, height);
    ink.current = false;
    setHasInk(false);
    onChange(null);
  }

  return (
    <div className="gc-signature">
      <div className="gc-signature-heading">
        <strong>자필 서명</strong>
        <button type="button" className="btn btn-secondary btn-sm" onClick={clear} disabled={!hasInk}>
          지우기
        </button>
      </div>
      <p id={hintId}>아래 칸에 마우스, 펜 또는 터치로 서명해 주세요.</p>
      <div className="gc-signature-paper">
        {!hasInk && <span aria-hidden="true">이곳에 서명</span>}
        <canvas
          ref={canvas}
          width={width}
          height={height}
          aria-label="자필 서명 입력 영역"
          aria-describedby={hintId}
          onPointerDown={start}
          onPointerMove={move}
          onPointerUp={finish}
          onPointerCancel={finish}
          onLostPointerCapture={finish}
        />
      </div>
      <span className="gc-signature-status" role="status">{hasInk ? "서명이 입력됐어요." : "서명 대기"}</span>
    </div>
  );
}
