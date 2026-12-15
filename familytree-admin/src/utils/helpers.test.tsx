import { formatWhen } from "./helpers";

describe("formatWhen", () => {
  const now = new Date(2026, 11, 15, 16, 0);
  it("says today, yesterday, or the date", () => {
    expect(formatWhen(new Date(2026, 11, 15, 15, 12), now)).toMatch(/^Today, 3:12/i);
    expect(formatWhen(new Date(2026, 11, 14, 9, 0), now)).toBe("Yesterday");
    expect(formatWhen(new Date(2026, 11, 12, 9, 0), now)).toBe("12 Dec 2026");
    expect(formatWhen("not a date", now)).toBe("");
  });
});
