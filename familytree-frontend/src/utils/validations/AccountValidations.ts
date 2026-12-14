import { ValidationSet } from "../interface";
import { MaxLength, MinLength, Required } from "../validationsUtils";

export const AccountValidations: ValidationSet = {
  name: [Required("Name is required"), MinLength(2, "Name must be 2 to 80 characters"), MaxLength(80, "Name must be 2 to 80 characters")],
  timeZone: [Required("Choose a time zone")],
};
