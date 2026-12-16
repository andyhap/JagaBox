import { useCallback, useRef, useSyncExternalStore } from "react";
import type { NativeScrollEvent, NativeSyntheticEvent } from "react-native";

// The floating tab bar sits over the screens, so each tab screen pads its scroll content by
// the space the bar takes from the bottom of the screen at full size. The bar reports it;
// this is only the first guess.
let height = 96;
// True once a tab screen is scrolled down: the bar draws in until it is scrolled back up.
let compact = false;
// How far the content must move one way before the bar changes, so a small jiggle of the
// finger does not make it flicker.
const TRAVEL = 16;
// Near the top the bar is always at full size.
const TOP = 24;
// How much lower the top of the bar sits once drawn in, for what floats just above it.
export const TAB_BAR_COMPACT_DROP = 12;

const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function notify() {
  for (const listener of listeners) listener();
}

export function setTabBarHeight(next: number) {
  if (Math.abs(next - height) < 1) return;
  height = next;
  notify();
}

/** How far from the bottom of the screen the floating tab bar reaches at full size. */
export function useTabBarInset() {
  return useSyncExternalStore(subscribe, () => height);
}

function setCompact(next: boolean) {
  if (next === compact) return;
  compact = next;
  notify();
}

/** Brings the tab bar back to full size, as when another tab opens. */
export function expandTabBar() {
  setCompact(false);
}

export function useTabBarCompact() {
  return useSyncExternalStore(subscribe, () => compact);
}

/**
 * The onScroll of a tab screen's scroll view: scrolling down draws the tab bar in, and
 * scrolling up, or reaching the top, brings it back. Pair it with scrollEventThrottle.
 */
export function useTabBarScroll() {
  const last = useRef<number | null>(null);
  // How far the content has moved in the current direction: down is positive.
  const travel = useRef(0);

  return useCallback((event: NativeSyntheticEvent<NativeScrollEvent>) => {
    const { contentOffset, contentSize, layoutMeasurement } = event.nativeEvent;
    const y = contentOffset.y;
    const previous = last.current;
    last.current = y;
    if (previous === null) return;

    if (y <= TOP) {
      travel.current = 0;
      setCompact(false);
      return;
    }
    // The bounce past the end of the content moves back up on its own; it is not the user
    // scrolling up.
    if (y + layoutMeasurement.height >= contentSize.height) return;

    const delta = y - previous;
    if (delta === 0) return;
    if (Math.sign(delta) !== Math.sign(travel.current)) travel.current = 0;
    travel.current += delta;
    if (travel.current > TRAVEL) setCompact(true);
    else if (travel.current < -TRAVEL) setCompact(false);
  }, []);
}
