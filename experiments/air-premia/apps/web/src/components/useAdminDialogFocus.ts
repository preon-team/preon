
import { useEffect } from "react";
import { computeNextFocusTarget, getFocusableElements } from "./modalFocus";

export function useAdminDialogFocus() {
  useEffect(() => {
    const root = document.querySelector(".admin-operations");
    if (!root) return;
    let active: HTMLElement | undefined;
    let previousFocus: HTMLElement | undefined;
    const observe = () => {
      const dialogs = root.querySelectorAll<HTMLElement>('[role="dialog"][aria-modal="true"]');
      const dialog = Array.from(dialogs).filter((item) => item.getClientRects().length).at(-1);
      if (dialog === active) return;
      if (!active && document.activeElement instanceof HTMLElement) previousFocus = document.activeElement;
      active = dialog;
      if (dialog) {
        dialog.tabIndex = -1;
        (getFocusableElements(dialog)[0] ?? dialog).focus();
      } else if (previousFocus?.isConnected) previousFocus.focus();
    };
    function onKey(event: KeyboardEvent) {
      if (!active || event.defaultPrevented) return;
      if (event.key === "Escape") {
        const close = active.querySelector<HTMLElement>('button[aria-label="닫기"], button[aria-label="창 닫기"]');
        if (close) {
          event.preventDefault();
          close.click();
        }
      }
      if (event.key === "Tab") {
        const target = computeNextFocusTarget(active, getFocusableElements(active), document.activeElement, event.shiftKey);
        if (target) {
          event.preventDefault();
          target.focus();
        }
      }
    }
    const observer = new MutationObserver(observe);
    observer.observe(root, { childList: true, subtree: true });
    document.addEventListener("keydown", onKey);
    observe();
    return () => { observer.disconnect(); document.removeEventListener("keydown", onKey); };
  }, []);
}
