import { clock } from "./model.ts";

export const numerals = (value: string) =>
  value.replace(/^0(?=\d:\d\d:\d\d$)/, "");
export function typedTime(digits: string) {
  const raw = digits.padStart(4, "0");
  return raw
    .replace(/(\d\d)(?=(\d\d)$)/, "$1:")
    .replace(/^(\d{1,2})(\d\d:)/, "$1:$2");
}
export function parseTime(digits: string) {
  if (!/^\d{1,6}$/.test(digits)) return;
  const seconds = Number(digits.slice(-2)),
    minutes = Number(digits.slice(-4, -2)),
    hours = Number(digits.slice(0, -4));
  const total = hours * 3600 + minutes * 60 + seconds;
  if (
    seconds >= 60 ||
    (minutes >= 60 && digits.length > 4) ||
    total < 60 ||
    total > 86400
  )
    return;
  return total / 60;
}
export function editTime(current: string, key: string, selected: boolean) {
  if (key === "Escape") return null;
  if (key === "Backspace" || key === "Delete")
    return selected ? "" : current.slice(0, -1);
  if (/^\d$/.test(key))
    return selected ? key : current.length < 6 ? current + key : current;
  return current;
}
export function lengthLabel(minutes: number) {
  const seconds = Math.round(minutes * 60);
  return seconds % 60
    ? numerals(clock(seconds * 1000))
    : minutes + (minutes === 1 ? " minute" : " minutes");
}
