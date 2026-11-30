// @vitest-environment happy-dom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { FormField } from "./form-field";

afterEach(cleanup);

describe("FormField", () => {
  it("labels the control and omits aria attributes when valid", () => {
    render(
      <FormField name="name" label="Name">
        {(control) => <input {...control} />}
      </FormField>,
    );
    const input = screen.getByLabelText("Name");
    expect(input.getAttribute("name")).toBe("name");
    expect(input.hasAttribute("aria-invalid")).toBe(false);
    expect(input.hasAttribute("aria-describedby")).toBe(false);
  });

  it("links errors and the hint to the control", () => {
    render(
      <FormField name="email" label="Email" hint="We reply fast" errors={["Too short", "Bad"]}>
        {(control) => <input {...control} />}
      </FormField>,
    );
    const input = screen.getByLabelText("Email");
    expect(input.getAttribute("aria-invalid")).toBe("true");
    const described = (input.getAttribute("aria-describedby") ?? "").split(" ");
    const text = described.map((id) => document.getElementById(id)?.textContent).join("|");
    expect(text).toContain("We reply fast");
    expect(text).toContain("Too short");
    expect(text).toContain("Bad");
  });

  it("generates unique ids for sibling fields", () => {
    render(
      <>
        <FormField name="a" label="A">
          {(c) => <input {...c} />}
        </FormField>
        <FormField name="b" label="B">
          {(c) => <input {...c} />}
        </FormField>
      </>,
    );
    expect(screen.getByLabelText("A").id).not.toBe(screen.getByLabelText("B").id);
  });
});
