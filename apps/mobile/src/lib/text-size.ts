import * as SecureStore from "expo-secure-store";
import { useSyncExternalStore } from "react";

import type { MessageKey } from "@/lib/i18n";

export type TextSize = "small" | "default" | "large" | "xlarge";

// The order is the order they are listed in Settings. The phone's own font size still
// applies on top of this one.
export const textSizes: { code: TextSize; scale: number; label: MessageKey }[] = [
  { code: "small", scale: 0.9, label: "textSize.small" },
  { code: "default", scale: 1, label: "textSize.default" },
  { code: "large", scale: 1.15, label: "textSize.large" },
  { code: "xlarge", scale: 1.3, label: "textSize.xlarge" },
];

// Not a secret, so it sits in the same store as the language choice.
const STORAGE_KEY = "smartsafe_text_size";

let current: TextSize = "default";
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

const getTextSize = () => current;

function apply(size: TextSize) {
  if (size === current) return;
  current = size;
  for (const listener of listeners) listener();
}

export function scaleOf(size: TextSize) {
  return textSizes.find(({ code }) => code === size)?.scale ?? 1;
}

export function useTextSize() {
  return useSyncExternalStore(subscribe, getTextSize);
}

/** The multiplier for every font size in the app. */
export function useTextScale() {
  return scaleOf(useTextSize());
}

/** Loads the saved choice when the app starts. */
export async function loadTextSize() {
  try {
    const saved = await SecureStore.getItemAsync(STORAGE_KEY);
    if (textSizes.some(({ code }) => code === saved)) apply(saved as TextSize);
  } catch {
    // Without a saved choice the default size stays.
  }
}

/** Changes the size right away and keeps the choice for the next launch. */
export async function setTextSize(size: TextSize) {
  apply(size);
  try {
    await SecureStore.setItemAsync(STORAGE_KEY, size);
  } catch {
    // The choice still applies for this run.
  }
}
