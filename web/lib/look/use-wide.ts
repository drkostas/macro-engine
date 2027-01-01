"use client";

import { useSyncExternalStore } from "react";

const QUERY = "(min-width: 768px)";

function subscribe(changed: () => void) {
  const media = window.matchMedia?.(QUERY);
  media?.addEventListener?.("change", changed);
  return () => media?.removeEventListener?.("change", changed);
}

/** Whether the screen has room for the wide drawing. The server draws the one of a phone. */
export const useWide = () =>
  useSyncExternalStore(subscribe, () => window.matchMedia?.(QUERY).matches ?? false, () => false);
