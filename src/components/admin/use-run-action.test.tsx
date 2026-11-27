// @vitest-environment happy-dom
import { act, renderHook } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { fail, ok } from "@/lib/action-result";
import { useRunAction } from "./use-run-action";

describe("useRunAction", () => {
  it("calls onSuccess and leaves no error after a successful action", async () => {
    const onSuccess = vi.fn();
    const { result } = renderHook(() => useRunAction());

    await act(async () => result.current.run(async () => ok(undefined), onSuccess));

    expect(onSuccess).toHaveBeenCalledTimes(1);
    expect(result.current.error).toBeNull();
  });

  it("exposes the failure message and skips onSuccess", async () => {
    const onSuccess = vi.fn();
    const { result } = renderHook(() => useRunAction());

    await act(async () => result.current.run(async () => fail("Nope"), onSuccess));

    expect(result.current.error).toBe("Nope");
    expect(onSuccess).not.toHaveBeenCalled();
  });

  it("maps a thrown error to the generic message and clears it on the next run", async () => {
    const { result } = renderHook(() => useRunAction());

    await act(async () =>
      result.current.run(async () => {
        throw new Error("network");
      }),
    );
    expect(result.current.error).toBe("Something went wrong. Please try again.");

    await act(async () => result.current.run(async () => ok(undefined)));
    expect(result.current.error).toBeNull();
  });
});
