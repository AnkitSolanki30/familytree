import { ValidationSet } from "../interface";
import { EMAIL_PATTERN } from "../patterns";
import { MaxLength, Pattern, Required } from "../validationsUtils";

export const LoginValidations: ValidationSet = {
  email: [Required("Email is required"), Pattern(EMAIL_PATTERN, "Enter a valid email")],
  password: [Required("Password is required")],
};

export const RejectValidations: ValidationSet = {
  reason: [MaxLength(300, "Keep the reason under 300 characters")],
};

export const AddAdminValidations: ValidationSet = {
  email: [Required("Email is required"), Pattern(EMAIL_PATTERN, "Enter a valid email")],
};
