"use client";

import { useSyncExternalStore } from "react";

// Tailwind's `md` breakpoint as a hook (Nudge's useIsMdUp): below it the
// calendar's side panel becomes a view of its own, opened by a button,
// instead of a column beside the grid. Server render assumes desktop.
const MD_QUERY = "(min-width: 768px)";

function subscribe(onChange: () => void) {
  const mql = window.matchMedia(MD_QUERY);
  mql.addEventListener("change", onChange);
  return () => mql.removeEventListener("change", onChange);
}

export function useIsMdUp(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(MD_QUERY).matches,
    () => true,
  );
}
