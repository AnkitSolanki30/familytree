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

/** "Arjun Sharma" -> "AS" */
export const initials = (name: string): string =>
  String(name || "")
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");

/** Last word of a name, used to suggest "<Last> Parivar". */
export const suggestTreeName = (fullName: string): string => {
  const parts = String(fullName || "").trim().split(/\s+/).filter(Boolean);
  return parts.length > 1 ? `${parts[parts.length - 1]} Parivar` : "My Family";
};

export const ROLE_LABELS: Record<string, string> = {
  OWNER: "Owner",
  EDITOR: "Editor",
  CONTRIBUTOR: "Contributor",
  VIEWER: "Viewer",
};

/** Time zones the browser knows, with a safe fallback list. */
export const timeZones = (): string[] => {
  const intl: any = Intl;
  const fallback = ["Asia/Kolkata", "Asia/Dubai", "Asia/Singapore", "Europe/London", "America/New_York", "America/Los_Angeles", "Australia/Sydney"];
  const list: string[] = typeof intl.supportedValuesOf === "function" ? intl.supportedValuesOf("timeZone") : fallback;
  // Some systems still list India as the old "Asia/Calcutta"; always offer the current name.
  const renamed = list.map((tz) => (tz === "Asia/Calcutta" ? "Asia/Kolkata" : tz));
  return Array.from(new Set(["Asia/Kolkata", ...renamed])).sort();
};
