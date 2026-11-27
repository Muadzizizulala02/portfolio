// @vitest-environment happy-dom
import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { fail, ok, type ActionResult } from "@/lib/action-result";
import { useActionSubmit } from "./use-action-submit";

afterEach(cleanup);

function deferred<T>() {
  let resolve: (value: T) => void = () => undefined;
  const promise = new Promise<T>((done) => (resolve = done));
  return { promise, resolve };
}

describe("useActionSubmit", () => {
  it("starts idle", () => {
    const { result } = renderHook(() => useActionSubmit(vi.fn()));
    expect(result.current).toMatchObject({
      state: null,
      submitted: null,
      pending: false,
      saved: false,
    });
  });

  it("reports a successful result and the input that produced it", async () => {
    const action = vi.fn().mockResolvedValue(ok("done"));
    const { result } = renderHook(() => useActionSubmit<string, string>(action));

    act(() => result.current.submit("input"));

    await waitFor(() => expect(result.current.state).toEqual({ success: true, data: "done" }));
    expect(action).toHaveBeenCalledWith("input");
    expect(result.current.submitted).toBe("input");
    expect(result.current.saved).toBe(true);
  });

  it("passes an ActionResult failure through with its field errors", async () => {
    const failure = fail("Check the fields", { name: ["Required"] });
    const action = vi.fn().mockResolvedValue(failure);
    const { result } = renderHook(() => useActionSubmit<string, string>(action));

    act(() => result.current.submit("x"));

    await waitFor(() => expect(result.current.state).toEqual(failure));
    expect(result.current.saved).toBe(false);
  });

  it("maps a thrown error to the generic failure", async () => {
    const action = vi.fn().mockRejectedValue(new Error("secret internals"));
    const { result } = renderHook(() => useActionSubmit<string, string>(action));

    act(() => result.current.submit("x"));

    await waitFor(() =>
      expect(result.current.state).toEqual({
        success: false,
        error: "Something went wrong. Please try again.",
      }),
    );
  });

  it("is pending until the action settles", async () => {
    const pending = deferred<ActionResult<string>>();
    const action = vi.fn().mockReturnValue(pending.promise);
    const { result } = renderHook(() => useActionSubmit<string, string>(action));

    act(() => result.current.submit("x"));
    await waitFor(() => expect(result.current.pending).toBe(true));

    await act(async () => pending.resolve(ok("done")));
    await waitFor(() => expect(result.current.pending).toBe(false));
  });

  it("ignores a submit while one is in flight, even in the same tick", async () => {
    const pending = deferred<ActionResult<string>>();
    const action = vi.fn().mockReturnValue(pending.promise);
    const { result } = renderHook(() => useActionSubmit<string, string>(action));

    act(() => {
      result.current.submit("first");
      result.current.submit("second");
    });
    await act(async () => pending.resolve(ok("done")));
    await waitFor(() => expect(result.current.pending).toBe(false));

    expect(action).toHaveBeenCalledTimes(1);
    expect(action).toHaveBeenCalledWith("first");
  });

  it("accepts a new submit once the previous one settled", async () => {
    const action = vi.fn().mockResolvedValue(ok("done"));
    const { result } = renderHook(() => useActionSubmit<string, string>(action));

    act(() => result.current.submit("one"));
    await waitFor(() => expect(result.current.saved).toBe(true));
    act(() => result.current.submit("two"));
    await waitFor(() => expect(action).toHaveBeenCalledTimes(2));
  });

  it("hides the saved flag after an edit and restores it on the next save", async () => {
    const action = vi.fn().mockResolvedValue(ok("done"));
    const { result } = renderHook(() => useActionSubmit<string, string>(action));

    act(() => result.current.submit("x"));
    await waitFor(() => expect(result.current.saved).toBe(true));

    act(() => result.current.markEdited());
    expect(result.current.saved).toBe(false);

    act(() => result.current.submit("y"));
    await waitFor(() => expect(result.current.saved).toBe(true));
  });

  it("reports saved as false while a re-save is pending, even after an earlier success", async () => {
    const second = deferred<ActionResult<string>>();
    const action = vi.fn().mockResolvedValueOnce(ok("first")).mockReturnValueOnce(second.promise);
    const { result } = renderHook(() => useActionSubmit<string, string>(action));

    act(() => result.current.submit("one"));
    await waitFor(() => expect(result.current.saved).toBe(true));

    act(() => result.current.markEdited());
    act(() => result.current.submit("two"));
    await waitFor(() => expect(result.current.pending).toBe(true));
    expect(result.current.saved).toBe(false);

    await act(async () => second.resolve(ok("second")));
    await waitFor(() => expect(result.current.saved).toBe(true));
  });

  it("stays unsaved when the re-save fails", async () => {
    const action = vi.fn().mockResolvedValueOnce(ok("first")).mockResolvedValueOnce(fail("Nope"));
    const { result } = renderHook(() => useActionSubmit<string, string>(action));

    act(() => result.current.submit("one"));
    await waitFor(() => expect(result.current.saved).toBe(true));
    act(() => result.current.markEdited());
    act(() => result.current.submit("two"));

    await waitFor(() => expect(result.current.state).toEqual(fail("Nope")));
    expect(result.current.saved).toBe(false);
  });
});
