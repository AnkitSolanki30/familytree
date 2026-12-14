import { Custom, MaxLength, Pattern, Required, validationFunctions } from "./validationsUtils";
import { EMAIL_PATTERN } from "./patterns";

describe("validationFunctions", () => {
  const rules = {
    name: [Required(), MaxLength(5)],
    email: [Pattern(EMAIL_PATTERN, "Enter a valid email")],
    age: [Custom((v) => Number(v) >= 18, "Must be 18+")],
  };

  it("returns the first failing message", () => {
    expect(validationFunctions.getFieldError("", rules.name)).toBe("This field is required");
    expect(validationFunctions.getFieldError("abcdef", rules.name)).toBe("Use 5 characters or fewer");
    expect(validationFunctions.getFieldError("a@b", rules.email)).toBe("Enter a valid email");
    expect(validationFunctions.getFieldError("", rules.email)).toBe("");
  });

  it("checks a whole form", () => {
    expect(validationFunctions.checkFormValidity({ name: "Ram", email: "ram@x.in", age: 30 }, rules)).toBe(true);
    expect(validationFunctions.checkFormValidity({ name: "Ram", email: "ram@x.in", age: 10 }, rules)).toBe(false);
  });
});
