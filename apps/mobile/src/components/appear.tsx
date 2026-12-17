import { useState, type ReactNode } from "react";
import type { StyleProp, ViewStyle } from "react-native";
import Animated, { css } from "react-native-reanimated";

import { useReduceMotion } from "@/lib/use-reduce-motion";

// A CSS animation runs once, when the view mounts, on the UI thread. Rows that stay mounted
// keep their place, so only rows that are new to the list animate: the first page, the
// page Load more adds, and an event that arrives on a refresh.
const rise = css.keyframes({
  from: { opacity: 0, transform: [{ translateY: 12 }, { scale: 0.98 }] },
  to: { opacity: 1, transform: [{ translateY: 0 }, { scale: 1 }] },
});

// The gap between rows of one batch, and the most any row waits, so a long page still
// finishes quickly.
const STEP = 30;
const MAX_DELAY = 180;

/** Fades and lifts its content in when it first appears. */
export function Appear({
  delay = 0,
  style,
  children,
}: {
  delay?: number;
  style?: StyleProp<ViewStyle>;
  children: ReactNode;
}) {
  const reduceMotion = useReduceMotion();
  if (reduceMotion) return <Animated.View style={style}>{children}</Animated.View>;
  return (
    <Animated.View
      style={[
        style,
        {
          animationName: rise,
          animationDuration: 240,
          animationDelay: delay,
          animationTimingFunction: "ease-out",
          // Holds the first frame during the delay, so a waiting row does not flash in.
          animationFillMode: "backwards",
        },
      ]}
    >
      {children}
    </Animated.View>
  );
}

/**
 * Gives each id its entrance delay the first time it is seen: rows that arrive together
 * appear one after another. An id keeps its delay, so a later render never restarts it.
 */
export function useStagger(ids: string[]) {
  const [delays, setDelays] = useState<ReadonlyMap<string, number>>(() => new Map());
  const fresh = ids.filter((id) => !delays.has(id));
  if (fresh.length > 0) {
    const next = new Map(delays);
    fresh.forEach((id, index) => next.set(id, Math.min(index * STEP, MAX_DELAY)));
    setDelays(next);
  }
  return (id: string) => delays.get(id) ?? 0;
}
