import { describe, expect, it } from "vitest";
import { allowSignIn, applyProfileToToken, applyTokenToSession, isOwner } from "./policy";

describe("isOwner", () => {
  it("accepts the owner id as number or string", () => {
    expect(isOwner(12345, "12345")).toBe(true);
    expect(isOwner("12345", "12345")).toBe(true);
  });

  it("rejects any other or missing id", () => {
    expect(isOwner(99, "12345")).toBe(false);
    expect(isOwner("99", "12345")).toBe(false);
    expect(isOwner(undefined, "12345")).toBe(false);
    expect(isOwner("", "12345")).toBe(false);
  });

  it("never matches when the configured owner id is empty", () => {
    expect(isOwner("", "")).toBe(false);
    expect(isOwner(undefined, "")).toBe(false);
    expect(isOwner(0, "")).toBe(false);
  });

  it("does not loosely match ids with padding or a numeric prefix", () => {
    expect(isOwner(" 12345", "12345")).toBe(false);
    expect(isOwner("123456", "12345")).toBe(false);
    expect(isOwner("012345", "12345")).toBe(false);
  });
});

describe("allowSignIn", () => {
  it("allows only the owner signing in through github", () => {
    expect(allowSignIn("github", 12345, "12345")).toBe(true);
  });

  it("rejects another github account", () => {
    expect(allowSignIn("github", 99, "12345")).toBe(false);
  });

  it("rejects a missing profile id", () => {
    expect(allowSignIn("github", undefined, "12345")).toBe(false);
    expect(allowSignIn("github", null, "12345")).toBe(false);
    expect(allowSignIn("github", {}, "12345")).toBe(false);
  });

  it("rejects the owner id arriving from any other provider", () => {
    expect(allowSignIn("google", 12345, "12345")).toBe(false);
    expect(allowSignIn(undefined, 12345, "12345")).toBe(false);
  });

  it("rejects everything when the owner id is empty", () => {
    expect(allowSignIn("github", "", "")).toBe(false);
  });
});

describe("applyProfileToToken", () => {
  it("stores the github id as a string on sign-in", () => {
    const token = { name: "Owner" };
    const next = applyProfileToToken(token, "github", { id: 12345 });
    expect(next).toEqual({ name: "Owner", githubId: "12345" });
    expect(token).toEqual({ name: "Owner" });
  });

  it("keeps the token unchanged when there is no profile (later requests)", () => {
    const token = { githubId: "12345" };
    expect(applyProfileToToken(token, undefined, undefined)).toBe(token);
  });

  it("drops the github id when the profile has no usable id", () => {
    const next = applyProfileToToken({ githubId: "1" }, "github", { id: null });
    expect(next.githubId).toBeUndefined();
  });

  it("ignores profiles from other providers", () => {
    const token = {};
    expect(applyProfileToToken(token, "google", { id: 5 })).toBe(token);
  });
});

describe("applyTokenToSession", () => {
  it("exposes the github id on session.user", () => {
    const session = { user: { name: "Owner" }, expires: "x" };
    const next = applyTokenToSession(session, { githubId: "12345" });
    expect(next.user.githubId).toBe("12345");
    expect(next.user.name).toBe("Owner");
    expect(session.user).toEqual({ name: "Owner" });
  });

  it("falls back to an empty id, which can never be the owner", () => {
    const next = applyTokenToSession({ user: {}, expires: "x" }, {});
    expect(next.user.githubId).toBe("");
    expect(isOwner(next.user.githubId, "12345")).toBe(false);
  });
});
