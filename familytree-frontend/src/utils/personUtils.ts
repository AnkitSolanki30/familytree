import { IPartialDate } from "../redux/UserModule/People/PeopleInterface";
import { OptionI } from "./interface";

export const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export const GENDER_OPTIONS: OptionI[] = [
  { value: "male", label: "Male" },
  { value: "female", label: "Female" },
  { value: "other", label: "Other" },
  { value: "unknown", label: "Unknown" },
];

export const RELATION_OPTIONS: OptionI[] = [
  { value: "father", label: "Father" },
  { value: "mother", label: "Mother" },
  { value: "spouse", label: "Spouse" },
  { value: "son", label: "Son" },
  { value: "daughter", label: "Daughter" },
  { value: "brother", label: "Brother" },
  { value: "sister", label: "Sister" },
  { value: "friend", label: "Friend" },
];

export const ACCURACY_OPTIONS: OptionI[] = [
  { value: "exact", label: "Exact" },
  { value: "about", label: "About" },
  { value: "before", label: "Before" },
  { value: "after", label: "After" },
  { value: "between", label: "Between" },
];

export const LINK_TYPE_OPTIONS: OptionI[] = [
  { value: "biological", label: "Biological" },
  { value: "adopted", label: "Adopted" },
];

export const PARTNERSHIP_STATUS_OPTIONS: OptionI[] = [
  { value: "married", label: "Married" },
  { value: "partner", label: "Partner" },
  { value: "engaged", label: "Engaged" },
  { value: "divorced", label: "Divorced" },
  { value: "separated", label: "Separated" },
  { value: "widowed", label: "Widowed" },
];

export const LIFE_EVENT_OPTIONS: OptionI[] = [
  { value: "education", label: "Education" },
  { value: "job", label: "Job" },
  { value: "migration", label: "Moved home" },
  { value: "award", label: "Award" },
  { value: "religious", label: "Religious ceremony" },
  { value: "custom", label: "Other" },
];

export const MISSING_OPTIONS: OptionI[] = [
  { value: "name", label: "Name" },
  { value: "birthDate", label: "Birth date" },
  { value: "birthPlace", label: "Birth place" },
  { value: "parents", label: "Parents" },
  { value: "deathDate", label: "Death date" },
];

/** Gender implied by a relation; spouse follows the anchor's gender. */
export const genderForRelation = (relation: string, anchorGender?: string): string => {
  if (["father", "son", "brother"].includes(relation)) return "male";
  if (["mother", "daughter", "sister"].includes(relation)) return "female";
  if (relation === "spouse") return anchorGender === "male" ? "female" : anchorGender === "female" ? "male" : "";
  return "";
};

export const isEmptyDate = (d?: IPartialDate | null) => !d || d.year === undefined || d.year === null;

export function formatPartialDate(d?: IPartialDate | null): string {
  if (isEmptyDate(d)) return "";
  const one = (y?: number | null, m?: number | null, day?: number | null) =>
    [day && m ? day : null, m ? MONTHS[m - 1] : null, y].filter(Boolean).join(" ");
  const main = one(d!.year, d!.month, d!.day);
  switch (d!.accuracy) {
    case "about":
      return `about ${main}`;
    case "before":
      return `before ${main}`;
    case "after":
      return `after ${main}`;
    case "between":
      return `between ${main} and ${one(d!.toYear, d!.toMonth, d!.toDay)}`;
    default:
      return main;
  }
}

/** Form value (strings) → PartialDate body (numbers), or null when no year. */
export interface DateFormValue {
  day: string;
  month: string;
  year: string;
  accuracy: string;
  toDay: string;
  toMonth: string;
  toYear: string;
}

export const emptyDateForm = (): DateFormValue => ({ day: "", month: "", year: "", accuracy: "exact", toDay: "", toMonth: "", toYear: "" });

const num = (v: string) => (v === "" || v === undefined || v === null ? null : Number(v));

export function dateFormToBody(v: DateFormValue): IPartialDate | null {
  if (!v || (!v.year && !v.month && !v.day)) return null;
  const out: IPartialDate = { year: num(v.year), month: num(v.month), day: num(v.day), accuracy: (v.accuracy || "exact") as any };
  if (v.accuracy === "between") {
    out.toYear = num(v.toYear);
    out.toMonth = num(v.toMonth);
    out.toDay = num(v.toDay);
  }
  return out;
}

export function dateBodyToForm(d?: IPartialDate | null): DateFormValue {
  if (isEmptyDate(d)) return emptyDateForm();
  const s = (n?: number | null) => (n === undefined || n === null ? "" : String(n));
  return {
    day: s(d!.day),
    month: s(d!.month),
    year: s(d!.year),
    accuracy: d!.accuracy || "exact",
    toDay: s(d!.toDay),
    toMonth: s(d!.toMonth),
    toYear: s(d!.toYear),
  };
}

const daysIn = (year: number, month: number) => new Date(Date.UTC(year || 2000, month, 0)).getUTCDate();

/** Same checks as the server, so the form can show the error next to the field. */
export function dateFormError(v: DateFormValue, label: string, now = new Date()): string {
  if (!v || (!v.year && !v.month && !v.day)) return "";
  const part = (y: string, m: string, d: string) => {
    const year = Number(y);
    if (!y || !Number.isInteger(year) || year < 1000 || year > 9999) return `Enter a valid year for the ${label}.`;
    if (d && !m) return `Choose a month for the ${label} when you give a day.`;
    if (m && d && Number(d) > daysIn(year, Number(m))) return `Enter a valid day for the ${label}.`;
    return "";
  };
  const first = part(v.year, v.month, v.day);
  if (first) return first;
  const key = (y: string, m: string, d: string) => Number(y) * 10000 + Number(m || 0) * 100 + Number(d || 0);
  const today = now.getFullYear() * 10000 + (now.getMonth() + 1) * 100 + now.getDate();
  if (key(v.year, v.month, v.day) > today) return `The ${label} cannot be in the future.`;
  if (v.accuracy === "between") {
    if (!v.toYear) return `Enter the second year for "between" in the ${label}.`;
    const second = part(v.toYear, v.toMonth, v.toDay);
    if (second) return second;
    if (key(v.toYear, v.toMonth, v.toDay) <= key(v.year, v.month, v.day)) return `The second ${label} must be after the first.`;
  }
  return "";
}

export const GENDER_CLASS: Record<string, string> = { male: "g_male", female: "g_female", other: "g_other", unknown: "g_unknown" };
