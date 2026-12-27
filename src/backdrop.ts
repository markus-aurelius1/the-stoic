import { elapsed, HOUR, type Timer, type Data } from "./model.ts";
export const amount = (level: Data["wallpapers"]["amount"]) =>
  ({ Light: 0.2, Medium: 0.6, Heavy: 1 })[level];
export function progress(timer: Timer | undefined, now: number) {
  return timer
    ? Math.min(
        1,
        (Math.floor(elapsed(timer, now) / 1000) * 1000) / (timer.limit || HOUR),
      )
    : 0;
}
