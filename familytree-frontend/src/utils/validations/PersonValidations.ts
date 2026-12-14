import { ValidationSet } from "../interface";
import { EMAIL_PATTERN } from "../patterns";
import { Custom, MaxLength, Required } from "../validationsUtils";

const culture = (label: string) => [MaxLength(80, `${label} must be 80 characters or fewer`)];

export const PersonValidations: ValidationSet = {
  firstName: [Required("First name is required"), MaxLength(60, "First name must be 1 to 60 characters")],
  middleName: [MaxLength(60, "Middle name must be 60 characters or fewer")],
  lastName: [MaxLength(60, "Last name must be 60 characters or fewer")],
  regionalName: [MaxLength(120, "Name in regional script must be 120 characters or fewer")],
  nickname: [MaxLength(40, "Nickname must be 40 characters or fewer")],
  gender: [Required("Choose a gender")],
  birthPlace: [MaxLength(120, "Place must be 120 characters or fewer")],
  deathPlace: [MaxLength(120, "Place must be 120 characters or fewer")],
  finalRestPlace: [MaxLength(120, "Place must be 120 characters or fewer")],
  gotra: culture("Gotra"),
  kuldevi: culture("Kuldevi"),
  nativePlace: culture("Native place"),
  community: culture("Community"),
  religion: culture("Religion"),
  occupation: culture("Occupation"),
  phone: [Custom((v) => !v || /^\+?[\d\s-]{7,20}$/.test(v), "Enter a valid phone number")],
  email: [Custom((v) => !v || EMAIL_PATTERN.test(v), "Enter a valid email address")],
  notes: [MaxLength(5000, "Notes must be 5,000 characters or fewer")],
};

export const LifeEventValidations: ValidationSet = {
  type: [Required("Choose a type of life event.")],
  title: [MaxLength(100, "Title must be 100 characters or fewer")],
  place: [MaxLength(120, "Place must be 120 characters or fewer")],
  description: [MaxLength(2000, "Description must be 2,000 characters or fewer")],
};
