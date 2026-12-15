import { ValidationSet } from "../interface";
import { Custom, MaxLength, Pattern, Required } from "../validationsUtils";

export const PASSWORD_HINT = "At least 8 characters, with a letter and a number.";
const PASSWORD_PATTERN = /^(?=.*[A-Za-z])(?=.*\d).{8,}$/;

export const ChangePasswordValidations: ValidationSet = {
  currentPassword: [Required("Current password is required")],
  newPassword: [
    Required("New password is required"),
    Pattern(PASSWORD_PATTERN, PASSWORD_HINT),
    MaxLength(128),
    Custom((value, data) => value !== data?.currentPassword, "The new password must be different from the current one"),
  ],
  confirmPassword: [
    Required("Please type the new password again"),
    Custom((value, data) => value === data?.newPassword, "The new passwords do not match"),
  ],
};
