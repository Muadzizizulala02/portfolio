// @vitest-environment happy-dom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ReactionSummary } from "../schema";
import { ReactionBar } from "./reaction-bar";

const fetchMock = vi.fn();

const initial: ReactionSummary = {
  counts: { thumbsup: 0, heart: 2, fire: 3, tada: 0, thinking: 1 },
  mine: ["heart"],
};

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), { status });
}

const summaryResponse = (summary: ReactionSummary) =>
  jsonResponse(200, { success: true, data: summary });

const tooManyRequests = () => jsonResponse(429, { success: false, error: "Too many requests" });

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

const button = (name: RegExp | string) => screen.getByRole("button", { name });

async function renderBar(summary: ReactionSummary = initial) {
  render(<ReactionBar slug="hello" initial={summary} />);
  await act(async () => {});
}

async function click(name: RegExp | string) {
  await act(async () => {
    fireEvent.click(button(name));
  });
}

function postCalls() {
  return fetchMock.mock.calls.filter(([, init]) => init?.method === "POST");
}

describe("ReactionBar", () => {
  beforeEach(() => {
    fetchMock.mockReset().mockImplementation(async () => summaryResponse(initial));
    vi.stubGlobal("fetch", fetchMock);
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it("renders one native button per emoji with a pressed state and an accessible name", async () => {
    await renderBar();

    expect(screen.getAllByRole("button")).toHaveLength(5);
    expect(button("React with fire, 3 reactions").getAttribute("aria-pressed")).toBe("false");
    expect(button("React with heart, 2 reactions").getAttribute("aria-pressed")).toBe("true");
    expect(button("React with thinking, 1 reaction").tagName).toBe("BUTTON");
    expect(button("React with thumbs up, 0 reactions").getAttribute("type")).toBe("button");
  });

  it("refreshes the summary from GET on mount", async () => {
    fetchMock.mockImplementation(async () =>
      summaryResponse({
        counts: { thumbsup: 4, heart: 2, fire: 3, tada: 0, thinking: 1 },
        mine: ["thumbsup", "heart"],
      }),
    );

    await renderBar();

    expect(fetchMock).toHaveBeenCalledWith("/api/posts/hello/reactions", expect.anything());
    expect(button(/thumbs up/).getAttribute("aria-pressed")).toBe("true");
    expect(button(/thumbs up/).getAttribute("aria-label")).toBe(
      "React with thumbs up, 4 reactions",
    );
  });

  it("keeps the initial summary when the mount refresh fails", async () => {
    fetchMock.mockRejectedValue(new Error("offline"));

    await renderBar();

    expect(button(/fire/).getAttribute("aria-label")).toBe("React with fire, 3 reactions");
  });

  it("encodes the slug in the request path", async () => {
    render(<ReactionBar slug="a b/c" initial={initial} />);
    await act(async () => {});

    expect(fetchMock.mock.calls[0]?.[0]).toBe("/api/posts/a%20b%2Fc/reactions");
  });

  it("adds a reaction optimistically, posts it, then settles on the server count", async () => {
    await renderBar();
    const pending = deferred<Response>();
    fetchMock.mockImplementationOnce(() => pending.promise);

    await click(/fire/);

    expect(button(/fire/).getAttribute("aria-pressed")).toBe("true");
    expect(button(/fire/).getAttribute("aria-label")).toBe("React with fire, 4 reactions");
    const [url, init] = postCalls()[0] ?? [];
    expect(url).toBe("/api/posts/hello/reactions");
    expect(JSON.parse(init.body)).toEqual({ emoji: "fire", active: true });
    expect(init.headers).toMatchObject({ "Content-Type": "application/json" });

    await act(async () => {
      pending.resolve(
        summaryResponse({
          counts: { thumbsup: 0, heart: 2, fire: 9, tada: 0, thinking: 1 },
          mine: ["heart", "fire"],
        }),
      );
    });

    expect(button(/fire/).getAttribute("aria-label")).toBe("React with fire, 9 reactions");
  });

  it("withdraws a pressed reaction", async () => {
    await renderBar();
    fetchMock.mockImplementationOnce(async () => new Promise(() => undefined));

    await click(/heart/);

    expect(button(/heart/).getAttribute("aria-pressed")).toBe("false");
    expect(button(/heart/).getAttribute("aria-label")).toBe("React with heart, 1 reaction");
    expect(JSON.parse(postCalls()[0]?.[1].body)).toEqual({ emoji: "heart", active: false });
  });

  it("rolls back the optimistic count on 429 and says so politely", async () => {
    await renderBar();
    fetchMock.mockImplementationOnce(async () => tooManyRequests());

    await click(/fire/);

    expect(button(/fire/).getAttribute("aria-pressed")).toBe("false");
    expect(button(/fire/).getAttribute("aria-label")).toBe("React with fire, 3 reactions");
    const status = screen.getByRole("status");
    expect(status.getAttribute("aria-live")).toBe("polite");
    expect(status.textContent).toBe("You're reacting too fast — try again in a moment");
  });

  it("rolls back a withdrawal on a server error", async () => {
    await renderBar();
    fetchMock.mockImplementationOnce(async () =>
      jsonResponse(500, { success: false, error: "Something went wrong" }),
    );

    await click(/heart/);

    expect(button(/heart/).getAttribute("aria-pressed")).toBe("true");
    expect(button(/heart/).getAttribute("aria-label")).toBe("React with heart, 2 reactions");
    expect(screen.getByRole("status").textContent).toBe(
      "Your reaction could not be saved — try again",
    );
  });

  it("rolls back when the network fails", async () => {
    await renderBar();
    fetchMock.mockImplementationOnce(async () => {
      throw new TypeError("Failed to fetch");
    });

    await click(/fire/);

    expect(button(/fire/).getAttribute("aria-pressed")).toBe("false");
    expect(screen.getByRole("status").textContent).toBe(
      "Your reaction could not be saved — try again",
    );
  });

  it("clears the message on the next successful reaction", async () => {
    await renderBar();
    fetchMock.mockImplementationOnce(async () => tooManyRequests());
    await click(/fire/);

    await click(/celebration/);

    expect(screen.getByRole("status").textContent).toBe("");
  });

  it("ignores further clicks on an emoji while its request is in flight", async () => {
    await renderBar();
    const pending = deferred<Response>();
    fetchMock.mockImplementationOnce(() => pending.promise);

    await click(/fire/);
    await click(/fire/);
    await click(/fire/);

    expect(postCalls()).toHaveLength(1);
    expect(button(/fire/).getAttribute("aria-disabled")).toBe("true");
    expect(button(/fire/).getAttribute("aria-label")).toBe("React with fire, 4 reactions");

    await act(async () => {
      pending.resolve(summaryResponse(initial));
    });
    expect(button(/fire/).getAttribute("aria-disabled")).toBe("false");
  });

  it("keeps other emoji usable while one is in flight", async () => {
    await renderBar();
    fetchMock.mockImplementationOnce(() => new Promise(() => undefined));

    await click(/fire/);
    await click(/celebration/);

    expect(postCalls().map(([, init]) => JSON.parse(init.body).emoji)).toEqual(["fire", "tada"]);
  });

  it("rolling one emoji back leaves another in-flight optimistic change intact", async () => {
    await renderBar();
    const fire = deferred<Response>();
    fetchMock
      .mockImplementationOnce(() => fire.promise)
      .mockImplementationOnce(() => new Promise(() => undefined));

    await click(/fire/);
    await click(/celebration/);
    await act(async () => {
      fire.resolve(tooManyRequests());
    });

    expect(button(/fire/).getAttribute("aria-pressed")).toBe("false");
    expect(button(/celebration/).getAttribute("aria-pressed")).toBe("true");
    expect(button(/celebration/).getAttribute("aria-label")).toBe(
      "React with celebration, 1 reaction",
    );
  });

  it("does not let a late mount refresh overwrite an emoji the visitor has toggled", async () => {
    const refresh = deferred<Response>();
    fetchMock.mockImplementationOnce(() => refresh.promise);
    render(<ReactionBar slug="hello" initial={initial} />);
    fetchMock.mockImplementationOnce(async () =>
      summaryResponse({
        counts: { thumbsup: 0, heart: 2, fire: 9, tada: 0, thinking: 1 },
        mine: ["heart", "fire"],
      }),
    );
    await click(/fire/);

    await act(async () => {
      refresh.resolve(
        summaryResponse({
          counts: { thumbsup: 5, heart: 2, fire: 3, tada: 0, thinking: 1 },
          mine: ["heart"],
        }),
      );
    });

    expect(button(/fire/).getAttribute("aria-label")).toBe("React with fire, 9 reactions");
    expect(button(/fire/).getAttribute("aria-pressed")).toBe("true");
    expect(button(/thumbs up/).getAttribute("aria-label")).toBe(
      "React with thumbs up, 5 reactions",
    );
  });

  it("decides add or withdraw from the latest state, not the last render", async () => {
    await renderBar();
    fetchMock.mockImplementationOnce(async () =>
      summaryResponse({ counts: { ...initial.counts, fire: 4 }, mine: ["heart", "fire"] }),
    );

    await act(async () => {
      fireEvent.click(button(/fire/));
      await new Promise((resolve) => setTimeout(resolve, 0));
      fireEvent.click(button(/fire/));
    });

    expect(postCalls().map(([, init]) => JSON.parse(init.body).active)).toEqual([true, false]);
  });
});
