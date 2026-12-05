import { useEffect, useId, useRef, useState, type ReactNode } from "react";

export function AdminPopover({ label, accessibleLabel, className = "", children }: {
  label: ReactNode;
  accessibleLabel?: string;
  className?: string;
  children: (close: () => void) => ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const id = useId();
  const container = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  function close() { setOpen(false); trigger.current?.focus({ preventScroll: true }); }
  useEffect(() => {
    if (!open) return;
    function outside(event: PointerEvent) {
      if (event.target instanceof Node && !container.current?.contains(event.target)) setOpen(false);
    }
    function keydown(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      event.preventDefault();
      setOpen(false);
      trigger.current?.focus({ preventScroll: true });
    }
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", keydown, true);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", keydown, true);
    };
  }, [open]);
  return <div ref={container} className={"admin-popover " + className} data-open={open}>
    <button ref={trigger} type="button" className="admin-text-action admin-popover-trigger"
      aria-label={accessibleLabel} aria-expanded={open} aria-controls={open ? id : undefined}
      onClick={() => setOpen(!open)}>{label}</button>
    {open && <div id={id} className="admin-popover-content">{children(close)}</div>}
  </div>;
}
