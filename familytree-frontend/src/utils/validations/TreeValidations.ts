import { ValidationSet } from "../interface";
import { MaxLength, MinLength, Required } from "../validationsUtils";

export const TreeValidations: ValidationSet = {
  name: [Required("Tree name is required"), MinLength(3, "Tree name must be 3 to 60 characters"), MaxLength(60, "Tree name must be 3 to 60 characters")],
  description: [MaxLength(500, "Description must be 500 characters or fewer")],
};
