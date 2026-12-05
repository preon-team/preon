import { useEffect, useState } from "react";

/**
 * Presenter-only shortcuts (sample document submission, file-check failure case).
 * Hidden from the employee screen by default. Turn on with `?tools=1`
 * (kept for the browser tab session) and off with `?tools=0`.
 */
const KEY = "preon.air.presenterTools";

function read(): boolean {
  if (typeof window === "undefined") return false;
  try {
    const param = new URLSearchParams(window.location.search).get("tools");
    if (param === "1") window.sessionStorage.setItem(KEY, "1");
    if (param === "0") window.sessionStorage.removeItem(KEY);
    return window.sessionStorage.getItem(KEY) === "1";
  } catch {
    return false;
  }
}

export function usePresenterTools(): boolean {
  const [enabled, setEnabled] = useState(read);
  useEffect(() => {
    setEnabled(read());
  }, []);
  return enabled;
}
