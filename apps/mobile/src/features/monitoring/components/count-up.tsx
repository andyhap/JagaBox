import { useCountUp } from "../use-count-up";

/**
 * A number that counts to its new value when `animateKey` changes. Only this text redraws
 * while it counts, not the card around it. Put it inside a Text.
 */
export function CountUp({
  value,
  animateKey,
  format,
}: {
  value: number;
  animateKey: string;
  format: (value: number) => string;
}) {
  return format(useCountUp(value, animateKey));
}
