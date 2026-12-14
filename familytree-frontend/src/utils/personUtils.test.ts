import { dateBodyToForm, dateFormError, dateFormToBody, emptyDateForm, formatPartialDate, genderForRelation } from "./personUtils";

describe("personUtils", () => {
  it("formats partial dates", () => {
    expect(formatPartialDate({ year: 1992, month: 3, day: 15 })).toBe("15 Mar 1992");
    expect(formatPartialDate({ year: 1940, accuracy: "about" })).toBe("about 1940");
    expect(formatPartialDate({ year: 1940, accuracy: "between", toYear: 1945 })).toBe("between 1940 and 1945");
    expect(formatPartialDate(null)).toBe("");
  });

  it("converts form values both ways", () => {
    const form = { ...emptyDateForm(), year: "1992", month: "3" };
    expect(dateFormToBody(form)).toEqual({ year: 1992, month: 3, day: null, accuracy: "exact" });
    expect(dateFormToBody(emptyDateForm())).toBeNull();
    expect(dateBodyToForm({ year: 1940, accuracy: "about" })).toMatchObject({ year: "1940", accuracy: "about", month: "" });
  });

  it("checks dates like the server", () => {
    const now = new Date(2026, 11, 3);
    const f = (over: object) => dateFormError({ ...emptyDateForm(), ...over }, "birth date", now);
    expect(f({})).toBe("");
    expect(f({ year: "19" })).toMatch(/valid year/);
    expect(f({ year: "1992", month: "2", day: "30" })).toMatch(/valid day/);
    expect(f({ year: "2027" })).toMatch(/future/);
    expect(f({ year: "1990", accuracy: "between" })).toMatch(/second year/);
    expect(f({ year: "1990", accuracy: "between", toYear: "1980" })).toMatch(/after the first/);
    expect(f({ year: "1990", accuracy: "between", toYear: "1995" })).toBe("");
  });

  it("gender from relation", () => {
    expect(genderForRelation("mother")).toBe("female");
    expect(genderForRelation("spouse", "female")).toBe("male");
    expect(genderForRelation("spouse")).toBe("");
  });
});
