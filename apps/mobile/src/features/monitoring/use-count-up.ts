import { useEffect, useState } from "react";

import { useReduceMotion } from "@/lib/use-reduce-motion";

export const COUNT_DURATION = 420;

const easeOut = (p: number) => 1 - (1 - p) ** 3;

type Tween = { from: number; to: number; p: number; run: number };

/**
 * The value to show for a number that counts to its new value when `key` changes, such as
 * when the chart switches series. Other changes, like dragging across the chart or a new
 * reading, show the value at once.
 */
export function useCountUp(value: number, key: string): number {
  const reduceMotion = useReduceMotion();
  const [track, setTrack] = useState({ key, value });
  const [tween, setTween] = useState<Tween | null>(null);
  const shown = tween ? tween.from + (tween.to - tween.from) * easeOut(tween.p) : track.value;

  if (track.key !== key || track.value !== value) {
    setTrack({ key, value });
    setTween(
      track.key !== key && !reduceMotion
        ? { from: shown, to: value, p: 0, run: (tween?.run ?? 0) + 1 }
        : null,
    );
  }

  const run = tween?.run;
  useEffect(() => {
    if (run === undefined) return;
    const start = Date.now();
    let frame = 0;
    const tick = () => {
      const p = Math.min(1, (Date.now() - start) / COUNT_DURATION);
      setTween((current) => (current?.run !== run ? current : p >= 1 ? null : { ...current, p }));
      if (p < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [run]);

  return tween ? shown : value;
}
