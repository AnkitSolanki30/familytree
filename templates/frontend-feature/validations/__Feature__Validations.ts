import { ValidationSet } from "../../utils/interface";
import { MaxLength, Required } from "../../utils/validationsUtils";

export const __Feature__Validations: ValidationSet = {
  name: [Required("Name is required"), MaxLength(120)],
  description: [MaxLength(2000)],
};
