import { ValidationSet } from "../interface";
import { EMAIL_PATTERN, INDIAN_MOBILE_PATTERN, OTP_PATTERN, PASSWORD_PATTERN } from "../patterns";
import { Custom, MaxLength, MinLength, Pattern, Required } from "../validationsUtils";

export const PASSWORD_HINT = "At least 8 characters, with a letter and a number.";

export const PhoneValidations: ValidationSet = {
  phone: [
    Required("Mobile number is required"),
    Custom((value, data) => {
      const digits = String(value).replace(/[\s-]/g, "");
      return data?.countryCode === "+91" ? INDIAN_MOBILE_PATTERN.test(digits) : /^\d{6,14}$/.test(digits);
    }, "Enter a valid mobile number"),
  ],
};

export const OtpValidations: ValidationSet = {
  otp: [Required("Enter the 6-digit code"), Pattern(OTP_PATTERN, "The code has 6 digits")],
};

export const NameValidations: ValidationSet = {
  name: [Required("Name is required"), MinLength(2, "Name must be 2 to 80 characters"), MaxLength(80, "Name must be 2 to 80 characters")],
};

export const LoginValidations: ValidationSet = {
  email: [Required("Email is required"), Pattern(EMAIL_PATTERN, "Enter a valid email")],
  password: [Required("Password is required")],
};

export const SignupValidations: ValidationSet = {
  ...NameValidations,
  email: [Required("Email is required"), Pattern(EMAIL_PATTERN, "Enter a valid email")],
  password: [Required("Password is required"), Pattern(PASSWORD_PATTERN, PASSWORD_HINT), MaxLength(128)],
};

export const EmailValidations: ValidationSet = {
  email: [Required("Email is required"), Pattern(EMAIL_PATTERN, "Enter a valid email")],
};

export const ResetPasswordValidations: ValidationSet = {
  password: [Required("Password is required"), Pattern(PASSWORD_PATTERN, PASSWORD_HINT), MaxLength(128)],
  confirmPassword: [
    Required("Please type the password again"),
    Custom((value, data) => value === data?.password, "Passwords do not match"),
  ],
};
