import { ReactNode } from "react";

/** Use instead of multi-line `condition && (...)`. */
export const ConditionalRender = ({ condition, children }: { condition: any; children: ReactNode }) =>
  condition ? <>{children}</> : null;

/** Debounce helper for search boxes (500 ms default). */
let apiCallTimeout: ReturnType<typeof setTimeout> | undefined;
export const debounceCall = (fn: () => void, wait = 500) => {
  if (apiCallTimeout) clearTimeout(apiCallTimeout);
  apiCallTimeout = setTimeout(fn, wait);
};

/** "Today, 3:12 pm", "Yesterday" or "12 Dec 2026". */
export const formatWhen = (value: string | Date, now: Date = new Date()): string => {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const days = Math.round((startOfDay(now) - startOfDay(date)) / 86_400_000);
  if (days === 0) return `Today, ${date.toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" })}`;
  if (days === 1) return "Yesterday";
  return date.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
};
