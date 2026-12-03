import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { ContentKind } from "../demo/contracts";
import type { ActionFeedback } from "../demo/store";
import { MissionWorkspace } from "./MissionWorkspace";
import { OjtActivity } from "../ojt/OjtEntry";
import {
  computeNextFocusTarget,
  getFocusableElements,
  lockBackgroundInert,
} from "./modalFocus";

interface SpaceMissionModalProps {
  activityId: string;
  contentKind: ContentKind;
  isOjt: boolean;
  roomLabel: string;
  onClose: () => void;
  onNavigateNextActivity: (nextActivityId: string) => void;
  deferCompletion?: boolean | undefined;
  onDeferredPass?:
    | ((attempts: number) => Promise<ActionFeedback> | ActionFeedback)
    | undefined;
  returnLabel?: string | undefined;
  /** Optional fallback focus restorer when the original trigger unmounted while modal was open. */
  onRestoreFocus?: () => boolean | void;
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
  onRestoreFocus,
}: SpaceMissionModalProps) {
  const [expanded, setExpanded] = useState(false);
  const [portalHost] = useState<HTMLDivElement | null>(() => {
    if (typeof document === "undefined") return null;
    const el = document.createElement("div");
    el.setAttribute("data-preon-modal-portal", "true");
    return el;
  });

  const dialogRef = useRef<HTMLDivElement | null>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const onRestoreFocusRef = useRef(onRestoreFocus);
  onRestoreFocusRef.current = onRestoreFocus;

  // Mount portal under document.body, lock all background siblings (incl. #root & top nav) as inert,
  // focus dialog, and reliably release inert BEFORE restoring focus on unmount.
  useLayoutEffect(() => {
    if (!portalHost || typeof document === "undefined") return;

    const active = document.activeElement;
    if (active instanceof HTMLElement && !portalHost.contains(active)) {
      previousFocusRef.current = active;
    }

    document.body.appendChild(portalHost);
    const releaseInert = lockBackgroundInert(portalHost, document.body);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    dialogRef.current?.focus({ preventScroll: true });

    return () => {
      document.body.style.overflow = prevOverflow;
      releaseInert();
      if (portalHost.parentNode === document.body) {
        document.body.removeChild(portalHost);
      }

      const prev = previousFocusRef.current;
      const customRestore = onRestoreFocusRef.current;
      if (prev && prev.isConnected && !customRestore) {
        prev.focus({ preventScroll: true });
        return;
      }

      // If a custom restorer is supplied (e.g. drawer unmounted & remounts on close),
      // or previous trigger detached, restore focus right after commit/paint.
      const runRestore = () => {
        const handled = customRestore?.();
        if (!handled && prev && prev.isConnected) {
          prev.focus({ preventScroll: true });
        }
      };

      if (
        typeof window !== "undefined" &&
        typeof window.requestAnimationFrame === "function"
      ) {
        window.requestAnimationFrame(runRestore);
      } else {
        runRestore();
      }
    };
  }, [portalHost]);

  // Keep focus anchored inside dialog if mission activityId switches while modal stays mounted.
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (!dialog.contains(document.activeElement)) {
      dialog.focus({ preventScroll: true });
    }
  }, [activityId]);

  // Trap Tab / Shift+Tab inside dialog, handle Escape, and clamp any programmatic focus escape.
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        onClose();
        return;
      }

      if (e.key === "Tab") {
        const dialog = dialogRef.current;
        if (!dialog) return;
        const focusables = getFocusableElements(dialog);
        const nextTarget = computeNextFocusTarget(
          dialog,
          focusables,
          document.activeElement,
          e.shiftKey,
        );
        if (nextTarget) {
          e.preventDefault();
          e.stopPropagation();
          nextTarget.focus();
        }
      }
    }

    function onFocusIn(e: FocusEvent) {
      const dialog = dialogRef.current;
      if (!dialog) return;
      const target = e.target;
      if (target instanceof Node && !dialog.contains(target)) {
        const focusables = getFocusableElements(dialog);
        (focusables[0] ?? dialog).focus({ preventScroll: true });
      }
    }

    window.addEventListener("keydown", onKeyDown, true);
    document.addEventListener("focusin", onFocusIn, true);
    return () => {
      window.removeEventListener("keydown", onKeyDown, true);
      document.removeEventListener("focusin", onFocusIn, true);
    };
  }, [onClose]);

  const sizeClass =
    isOjt || contentKind === "C" ? "mw-dialog-lg" : "mw-dialog-md";

  const modalNode = (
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
        {isOjt ? (
          <OjtActivity
            key={activityId}
            activityId={activityId}
            onClose={onClose}
          />
        ) : (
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
        )}
      </div>
    </div>
  );

  if (portalHost) {
    return createPortal(modalNode, portalHost);
  }
  return modalNode;
}
