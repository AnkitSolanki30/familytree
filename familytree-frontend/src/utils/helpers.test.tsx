import { render, screen } from "@testing-library/react";
import { ConditionalRender, initials, suggestTreeName, timeZones } from "./helpers";

describe("helpers", () => {
  it("renders children only when the condition is true", () => {
    const { rerender } = render(<ConditionalRender condition={false}>hello</ConditionalRender>);
    expect(screen.queryByText("hello")).not.toBeInTheDocument();
    rerender(<ConditionalRender condition>hello</ConditionalRender>);
    expect(screen.getByText("hello")).toBeInTheDocument();
  });

  it("makes initials and tree name suggestions", () => {
    expect(initials("arjun kumar sharma")).toBe("AK");
    expect(initials("")).toBe("");
    expect(suggestTreeName("Arjun Sharma")).toBe("Sharma Parivar");
    expect(suggestTreeName("Arjun")).toBe("My Family");
  });

  it("lists time zones including India", () => {
    expect(timeZones()).toContain("Asia/Kolkata");
  });
});
