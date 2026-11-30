// @vitest-environment happy-dom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const previewMarkdown = vi.hoisted(() => vi.fn());

vi.mock("./preview-markdown", () => ({ previewMarkdown }));

import { MarkdownEditor } from "./markdown-editor";

async function advance(ms: number): Promise<void> {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });
}

describe("MarkdownEditor", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    previewMarkdown.mockReset().mockImplementation(async (md: string) => `<p>${md}</p>`);
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  it("renders a named textarea with the default value", () => {
    render(<MarkdownEditor id="bio" name="bio" defaultValue="hello" />);
    const textarea = screen.getByRole<HTMLTextAreaElement>("textbox");
    expect(textarea.name).toBe("bio");
    expect(textarea.id).toBe("bio");
    expect(textarea.value).toBe("hello");
  });

  it("debounces the preview call by 300 ms and renders the result", async () => {
    render(<MarkdownEditor name="bio" defaultValue="" />);
    const textarea = screen.getByRole("textbox");

    fireEvent.change(textarea, { target: { value: "a" } });
    await advance(200);
    fireEvent.change(textarea, { target: { value: "ab" } });
    await advance(299);
    expect(previewMarkdown).not.toHaveBeenCalled();

    await advance(1);
    expect(previewMarkdown).toHaveBeenCalledTimes(1);
    expect(previewMarkdown).toHaveBeenCalledWith("ab");
    expect(screen.getByLabelText("Markdown preview").innerHTML).toContain("<p>ab</p>");
  });

  it("renders the preview HTML inside the shared prose styles", async () => {
    render(<MarkdownEditor name="bio" defaultValue="styled" />);
    await advance(300);
    const body = screen.getByLabelText("Markdown preview").querySelector(".prose");
    expect(body?.innerHTML).toBe("<p>styled</p>");
  });

  it("previews the default value on mount", async () => {
    render(<MarkdownEditor name="bio" defaultValue="start" />);
    await advance(300);
    expect(previewMarkdown).toHaveBeenCalledWith("start");
  });

  it("clears the preview without calling the server for empty text", async () => {
    render(<MarkdownEditor name="bio" defaultValue="" />);
    await advance(300);
    expect(previewMarkdown).not.toHaveBeenCalled();
    expect(screen.getByLabelText("Markdown preview").textContent).toBe("Nothing to preview");
  });

  it("shows a message when the preview fails and recovers on the next edit", async () => {
    previewMarkdown.mockRejectedValueOnce(new Error("boom"));
    render(<MarkdownEditor name="bio" defaultValue="x" />);
    await advance(300);
    expect(screen.getByLabelText("Markdown preview").textContent).toBe("Preview unavailable");

    fireEvent.change(screen.getByRole("textbox"), { target: { value: "y" } });
    await advance(300);
    expect(screen.getByLabelText("Markdown preview").innerHTML).toContain("<p>y</p>");
  });

  it("ignores a stale response that resolves after a newer edit", async () => {
    let resolveFirst: (html: string) => void = () => undefined;
    previewMarkdown.mockImplementationOnce(
      () => new Promise<string>((resolve) => (resolveFirst = resolve)),
    );
    render(<MarkdownEditor name="bio" defaultValue="first" />);
    await advance(300);

    fireEvent.change(screen.getByRole("textbox"), { target: { value: "second" } });
    await advance(300);
    await act(async () => resolveFirst("<p>stale</p>"));

    const preview = screen.getByLabelText("Markdown preview").innerHTML;
    expect(preview).toContain("<p>second</p>");
    expect(preview).not.toContain("stale");
  });

  it("passes accessibility attributes through to the textarea", () => {
    render(<MarkdownEditor name="bio" aria-describedby="err" aria-invalid={true} maxLength={10} />);
    const textarea = screen.getByRole("textbox");
    expect(textarea.getAttribute("aria-describedby")).toBe("err");
    expect(textarea.getAttribute("aria-invalid")).toBe("true");
    expect(textarea.getAttribute("maxlength")).toBe("10");
  });
});
