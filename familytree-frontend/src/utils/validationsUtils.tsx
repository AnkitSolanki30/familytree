import { ValidationObj, ValidationSet } from "./interface";

export const Required = (message = "This field is required"): ValidationObj => ({ type: "required", message });
export const MaxLength = (value: number, message = `Use ${value} characters or fewer`): ValidationObj => ({
  type: "maxLength",
  value,
  message,
});
export const MinLength = (value: number, message = `Use at least ${value} characters`): ValidationObj => ({
  type: "minLength",
  value,
  message,
});
export const Pattern = (value: RegExp, message: string): ValidationObj => ({ type: "pattern", value, message });
export const Custom = (validate: (value: any, data?: any) => boolean, message: string): ValidationObj => ({
  type: "custom",
  validate,
  message,
});

const isEmpty = (value: any) =>
  value === undefined || value === null || (typeof value === "string" && value.trim() === "") ||
  (Array.isArray(value) && value.length === 0);

/** Returns the first error message for a value, or "" when valid. */
export const getFieldError = (value: any, rules: ValidationObj[] = [], data?: any): string => {
  for (const rule of rules) {
    if (rule.type === "required" && isEmpty(value)) return rule.message;
    if (isEmpty(value)) continue;
    const text = String(value);
    if (rule.type === "maxLength" && text.length > (rule.value as number)) return rule.message;
    if (rule.type === "minLength" && text.length < (rule.value as number)) return rule.message;
    if (rule.type === "pattern" && !(rule.value as RegExp).test(text)) return rule.message;
    if (rule.type === "custom" && rule.validate && !rule.validate(value, data)) return rule.message;
  }
  return "";
};

export const validationFunctions = {
  getFieldError,
  /** true when every field in `data` passes its rules */
  checkFormValidity: (data: Record<string, any>, rules: ValidationSet): boolean =>
    Object.keys(rules).every((field) => getFieldError(data[field], rules[field], data) === ""),
};
