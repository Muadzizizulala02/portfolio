// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Media } from "../schema";
import { MediaUpload } from "./media-upload";

const requestUpload = vi.hoisted(() => vi.fn());
const finalizeUpload = vi.hoisted(() => vi.fn());

vi.mock("../actions", () => ({ requestUpload, finalizeUpload }));

const ID = "6f1d2c1e-3b0a-4f43-9a52-0f5f7a6a9b11";
const BASE = "https://cdn.example.com/b";

const finalized: Media = {
  id: ID,
  kind: "image",
  key: `media/${ID}/original`,
  contentType: "image/png",
  bytes: 3,
  width: 800,
  height: 600,
  variantWidths: [320, 640],
  alt: "Cover",
  createdAt: new Date(0),
  finalizedAt: new Date(0),
};

const fetchMock = vi.fn();

function pick(file: File, label: string | RegExp = /upload/i): void {
  fireEvent.change(screen.getByLabelText(label), { target: { files: [file] } });
}

describe("MediaUpload", () => {
  beforeEach(() => {
    vi.stubGlobal("fetch", fetchMock);
    requestUpload.mockResolvedValue({
      success: true,
      data: { mediaId: ID, uploadUrl: "https://s3/put" },
    });
    finalizeUpload.mockResolvedValue({ success: true, data: finalized });
    fetchMock.mockResolvedValue({ ok: true });
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    vi.clearAllMocks();
  });

  it("requests, PUTs the file, finalizes and reports the media", async () => {
    const onUploaded = vi.fn();
    render(<MediaUpload kind="image" publicBaseUrl={BASE} onUploaded={onUploaded} alt="Cover" />);
    const file = new File(["abc"], "a.png", { type: "image/png" });

    pick(file);

    await waitFor(() => expect(onUploaded).toHaveBeenCalledWith(finalized));
    expect(requestUpload).toHaveBeenCalledWith({
      kind: "image",
      contentType: "image/png",
      bytes: 3,
    });
    expect(fetchMock).toHaveBeenCalledWith("https://s3/put", {
      method: "PUT",
      headers: { "Content-Type": "image/png" },
      body: file,
    });
    expect(finalizeUpload).toHaveBeenCalledWith(ID, "Cover");
    expect(screen.getByRole("img", { name: "Cover" }).getAttribute("src")).toBe(
      `${BASE}/media/${ID}/320.webp`,
    );
  });

  it("is busy and disabled while uploading", async () => {
    let release: (value: unknown) => void = () => undefined;
    fetchMock.mockReturnValue(new Promise((resolve) => (release = resolve)));
    render(<MediaUpload kind="image" publicBaseUrl={BASE} onUploaded={vi.fn()} />);

    pick(new File(["abc"], "a.png", { type: "image/png" }));

    await waitFor(() => expect(screen.getByRole("status").textContent).toBe("Uploading…"));
    expect((screen.getByLabelText(/upload/i) as HTMLInputElement).disabled).toBe(true);
    release({ ok: true });
    await waitFor(() => expect(screen.getByRole("status").textContent).toBe(""));
  });

  it("shows the server error and does not call storage", async () => {
    requestUpload.mockResolvedValue({ success: false, error: "Unsupported image type" });
    const onUploaded = vi.fn();
    render(<MediaUpload kind="image" publicBaseUrl={BASE} onUploaded={onUploaded} />);

    pick(new File(["abc"], "a.heic", { type: "image/heic" }));

    expect((await screen.findByRole("alert")).textContent).toBe("Unsupported image type");
    expect(fetchMock).not.toHaveBeenCalled();
    expect(onUploaded).not.toHaveBeenCalled();
    expect(screen.getByLabelText(/upload/i).getAttribute("aria-invalid")).toBe("true");
  });

  it("reports a failed PUT and asks the server to discard the pending row", async () => {
    fetchMock.mockResolvedValue({ ok: false });
    render(<MediaUpload kind="image" publicBaseUrl={BASE} onUploaded={vi.fn()} />);

    pick(new File(["abc"], "a.png", { type: "image/png" }));

    expect((await screen.findByRole("alert")).textContent).toMatch(/storage/i);
    expect(finalizeUpload).toHaveBeenCalledTimes(1);
  });

  it("shows a processing failure", async () => {
    finalizeUpload.mockResolvedValue({ success: false, error: "Not a valid image" });
    render(<MediaUpload kind="image" publicBaseUrl={BASE} onUploaded={vi.fn()} />);

    pick(new File(["abc"], "a.png", { type: "image/png" }));

    expect((await screen.findByRole("alert")).textContent).toBe("Not a valid image");
  });

  it("uses a generic message for unexpected failures", async () => {
    requestUpload.mockRejectedValue("network down");
    render(<MediaUpload kind="image" publicBaseUrl={BASE} onUploaded={vi.fn()} />);

    pick(new File(["abc"], "a.png", { type: "image/png" }));

    expect((await screen.findByRole("alert")).textContent).toMatch(/try again/i);
  });

  it("links to an uploaded pdf and restricts the file picker", async () => {
    finalizeUpload.mockResolvedValue({
      success: true,
      data: { ...finalized, kind: "file", contentType: "application/pdf", variantWidths: [] },
    });
    render(<MediaUpload kind="file" publicBaseUrl={BASE} onUploaded={vi.fn()} label="Resume" />);

    const input = screen.getByLabelText("Resume");
    expect(input.getAttribute("accept")).toBe("application/pdf");
    pick(new File(["%PDF-"], "cv.pdf", { type: "application/pdf" }), "Resume");

    const link = await screen.findByRole("link", { name: /view uploaded file/i });
    expect(link.getAttribute("href")).toBe(`${BASE}/media/${ID}/original`);
  });

  describe("with multiple files", () => {
    const png = (name: string) => new File(["abc"], name, { type: "image/png" });

    function pickAll(files: File[]): void {
      fireEvent.change(screen.getByLabelText(/upload/i), { target: { files } });
    }

    function renderMultiple(maxFiles = 12) {
      const onUploaded = vi.fn();
      render(
        <MediaUpload
          kind="image"
          publicBaseUrl={BASE}
          onUploaded={onUploaded}
          multiple
          maxFiles={maxFiles}
        />,
      );
      return onUploaded;
    }

    it("uploads every picked file and reports each one", async () => {
      const onUploaded = renderMultiple();
      expect((screen.getByLabelText(/upload/i) as HTMLInputElement).multiple).toBe(true);

      pickAll([png("a.png"), png("b.png")]);

      await waitFor(() => expect(onUploaded).toHaveBeenCalledTimes(2));
      expect(requestUpload).toHaveBeenCalledTimes(2);
      expect(screen.queryByRole("img")).toBeNull();
    });

    it("shows which file is uploading", async () => {
      fetchMock.mockReturnValue(new Promise(() => undefined));
      renderMultiple();

      pickAll([png("a.png"), png("b.png")]);

      await waitFor(() =>
        expect(screen.getByRole("status").textContent).toBe("Uploading… (1 of 2)"),
      );
    });

    it("continues past a failed file and names it", async () => {
      finalizeUpload.mockResolvedValueOnce({ success: false, error: "Not a valid image" });
      const onUploaded = renderMultiple();

      pickAll([png("a.png"), png("b.png")]);

      await waitFor(() => expect(onUploaded).toHaveBeenCalledTimes(1));
      expect((await screen.findByRole("alert")).textContent).toBe("a.png: Not a valid image");
    });

    it("rejects a selection larger than the remaining room", async () => {
      renderMultiple(1);

      pickAll([png("a.png"), png("b.png")]);

      expect((await screen.findByRole("alert")).textContent).toBe(
        "You can add 1 more. Select fewer files.",
      );
      expect(requestUpload).not.toHaveBeenCalled();
    });
  });

  it("ignores a cancelled file dialog", () => {
    render(<MediaUpload kind="image" publicBaseUrl={BASE} onUploaded={vi.fn()} />);
    fireEvent.change(screen.getByLabelText(/upload/i), { target: { files: [] } });
    expect(requestUpload).not.toHaveBeenCalled();
  });
});
