export const FOCUSABLE_SELECTOR = [
  "a[href]",
  "area[href]",
  "button:not([disabled])",
  'input:not([disabled]):not([type="hidden"])',
  "select:not([disabled])",
  "textarea:not([disabled])",
  "iframe",
  "audio[controls]",
  "video[controls]",
  '[contenteditable]:not([contenteditable="false"])',
  "details > summary:first-of-type",
  '[tabindex]:not([tabindex="-1"])',
].join(",");

interface InertLockEntry {
  count: number;
  prevInert: boolean;
  prevAriaHidden: string | null;
}

const inertLockRegistry = new WeakMap<HTMLElement, InertLockEntry>();

const SKIPPED_TAGS = new Set(["SCRIPT", "STYLE", "TEMPLATE", "NOSCRIPT"]);

export function isElementFocusable(el: HTMLElement): boolean {
  if (
    el.hasAttribute("disabled") ||
    el.hasAttribute("hidden") ||
    el.getAttribute("aria-hidden") === "true" ||
    el.tabIndex < 0
  ) {
    return false;
  }
  if (typeof el.closest === "function" && el.closest("[inert], [hidden]")) {
    return false;
  }
  if (
    typeof window !== "undefined" &&
    typeof window.getComputedStyle === "function"
  ) {
    const style = window.getComputedStyle(el);
    if (style.display === "none" || style.visibility === "hidden") {
      return false;
    }
    if (
      el.offsetParent === null &&
      style.position !== "fixed" &&
      style.position !== "sticky"
    ) {
      return false;
    }
  }
  if (
    typeof el.getClientRects === "function" &&
    el.getClientRects().length === 0
  ) {
    return false;
  }
  return true;
}

export function getFocusableElements(container: HTMLElement): HTMLElement[] {
  return Array.from(
    container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR),
  ).filter(isElementFocusable);
}

/**
 * Pure Tab / Shift+Tab focus-trap target calculator.
 * Returns the element to move focus to (caller should preventDefault),
 * or `null` when native browser tabbing stays inside `container`.
 */
export function computeNextFocusTarget<T>(
  container: T,
  focusables: readonly T[],
  activeElement: unknown,
  shiftKey: boolean,
  containsFn?: (parent: T, child: unknown) => boolean,
): T | null {
  if (focusables.length === 0) {
    return container;
  }
  const first = focusables[0]!;
  const last = focusables[focusables.length - 1]!;
  const isInside =
    activeElement === container ||
    focusables.includes(activeElement as T) ||
    Boolean(
      activeElement &&
      (containsFn
        ? containsFn(container, activeElement)
        : typeof (container as unknown as Node)?.contains === "function" &&
          (container as unknown as Node).contains(activeElement as Node)),
    );

  if (!isInside) {
    return shiftKey ? last : first;
  }

  if (shiftKey) {
    if (activeElement === container || activeElement === first) {
      return last;
    }
    return null;
  }

  if (activeElement === container || activeElement === last) {
    return first;
  }
  return null;
}

/**
 * Marks all sibling elements under `rootParent` (default `document.body`) except `excludeElement`
 * as `inert` + `aria-hidden="true"` using reference counting, and returns an idempotent release fn.
 */
export function lockBackgroundInert(
  excludeElement: HTMLElement,
  rootParent?: HTMLElement,
): () => void {
  const parent = rootParent ?? document.body;
  const locked: HTMLElement[] = [];

  for (const child of Array.from(parent.children)) {
    const isElement =
      typeof HTMLElement !== "undefined"
        ? child instanceof HTMLElement
        : Boolean(
            child && typeof (child as HTMLElement).setAttribute === "function",
          );
    if (!isElement) continue;
    const htmlChild = child as HTMLElement;
    if (htmlChild === excludeElement) continue;
    if (SKIPPED_TAGS.has(htmlChild.tagName)) continue;

    const existing = inertLockRegistry.get(htmlChild);
    if (existing) {
      existing.count += 1;
    } else {
      inertLockRegistry.set(htmlChild, {
        count: 1,
        prevInert: Boolean(htmlChild.inert),
        prevAriaHidden: htmlChild.getAttribute("aria-hidden"),
      });
      htmlChild.inert = true;
      htmlChild.setAttribute("inert", "");
      htmlChild.setAttribute("aria-hidden", "true");
    }
    locked.push(htmlChild);
  }

  let released = false;
  return () => {
    if (released) return;
    released = true;
    for (const child of locked) {
      const entry = inertLockRegistry.get(child);
      if (!entry) continue;
      entry.count -= 1;
      if (entry.count <= 0) {
        inertLockRegistry.delete(child);
        child.inert = entry.prevInert;
        if (!entry.prevInert) {
          child.removeAttribute("inert");
        }
        if (entry.prevAriaHidden === null) {
          child.removeAttribute("aria-hidden");
        } else {
          child.setAttribute("aria-hidden", entry.prevAriaHidden);
        }
      }
    }
  };
}
