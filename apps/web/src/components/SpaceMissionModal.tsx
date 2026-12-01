import { useEffect, useRef, useState } from "react";
import type { ContentKind } from "../demo/contracts";
import { MissionWorkspace } from "./MissionWorkspace";

interface SpaceMissionModalProps {
  activityId: string;
  contentKind: ContentKind;
  isOjt: boolean;
  roomLabel: string;
  onClose: () => void;
  onNavigateNextActivity: (nextActivityId: string) => void;
  deferCompletion?: boolean | undefined;
  onDeferredPass?: ((attempts: number) => void) | undefined;
  returnLabel?: string | undefined;
}

export function SpaceMissionModal({
  activityId,
  contentKind,
  isOjt,
  roomLabel,
  onClose,
  onNavigateNextActivity,
  deferCompletion = false,
  onDeferredPass,
  returnLabel,
}: SpaceMissionModalProps) {
  const [expanded, setExpanded] = useState(false);
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    previousFocusRef.current = document.activeElement as HTMLElement | null;
    dialogRef.current?.focus();
    return () => {
      previousFocusRef.current?.focus?.();
    };
  }, []);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        onClose();
      }
    }
    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, [onClose]);

  const sizeClass =
    isOjt || contentKind === "C" ? "mw-dialog-lg" : "mw-dialog-md";

  return (
    <div
      className="mw-backdrop"
      role="presentation"
      onClick={onClose}
      onWheel={(e) => e.stopPropagation()}
      onPointerDown={(e) => e.stopPropagation()}
      onTouchStart={(e) => e.stopPropagation()}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="mission-modal-title"
        tabIndex={-1}
        className={`mw-dialog ${sizeClass} ${expanded ? "mw-dialog-expanded" : ""}`}
        onClick={(e) => e.stopPropagation()}
      >
        <MissionWorkspace
          activityId={activityId}
          channel="space"
          mode="modal"
          roomLabel={roomLabel}
          expanded={expanded}
          onToggleExpand={() => setExpanded((prev) => !prev)}
          onClose={onClose}
          onNavigateActivity={onNavigateNextActivity}
          deferCompletion={deferCompletion}
          onDeferredPass={onDeferredPass}
          returnLabel={returnLabel}
        />
      </div>
    </div>
  );
}
