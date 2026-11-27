import { describe, expect, it } from "vitest";
import { signInErrorMessage } from "./errors";

describe("signInErrorMessage", () => {
  it("returns nothing when there is no error", () => {
    expect(signInErrorMessage(undefined)).toBeUndefined();
    expect(signInErrorMessage("")).toBeUndefined();
  });

  it("explains a rejected github account", () => {
    expect(signInErrorMessage("AccessDenied")).toBe(
      "That GitHub account isn't allowed to manage this Portfolio.",
    );
  });

  it("uses one fixed message for every other error code", () => {
    const generic = "Sign-in failed. Please try again.";
    expect(signInErrorMessage("Configuration")).toBe(generic);
    expect(signInErrorMessage("<script>alert(1)</script>")).toBe(generic);
  });

  it("ignores repeated query values", () => {
    expect(signInErrorMessage(["AccessDenied", "x"])).toBe("Sign-in failed. Please try again.");
  });
});
