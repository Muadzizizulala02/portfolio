// @vitest-environment happy-dom
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Media } from "@/features/media/schema";

const createCertificate = vi.hoisted(() => vi.fn());
const deleteCertificate = vi.hoisted(() => vi.fn());
const updateCertificate = vi.hoisted(() => vi.fn());

vi.mock("../actions", () => ({ createCertificate, deleteCertificate, updateCertificate }));
vi.mock("@/components/admin/search-icons", () => ({
  searchIconsAction: vi.fn().mockResolvedValue({
    success: true,
    data: [{ slug: "github", title: "GitHub", hex: "181717" }],
  }),
}));
vi.mock("@/features/media/components/media-upload", () => ({
  MediaUpload: ({ onUploaded, label }: { onUploaded: (media: Media) => void; label?: string }) => (
    <button type="button" onClick={() => onUploaded({ id: "pdf-1", kind: "file" } as Media)}>
      {label}
    </button>
  ),
}));

import { CertificateManager } from "./certificate-manager";

const BASE = "https://cdn.example.com";
const existing = {
  id: "c1",
  title: "AWS",
  media: { id: "m1", kind: "file" } as Media,
  iconSlug: null,
  iconMedia: null,
};

async function click(name: string): Promise<void> {
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name }));
  });
}

describe("CertificateManager", () => {
  beforeEach(() => {
    createCertificate.mockReset().mockResolvedValue({ success: true, data: {} });
    deleteCertificate.mockReset().mockResolvedValue({ success: true, data: undefined });
    updateCertificate.mockReset().mockResolvedValue({ success: true, data: {} });
  });

  afterEach(cleanup);

  it("submits the title with the uploaded PDF, then clears the form", async () => {
    render(<CertificateManager certificates={[]} publicBaseUrl={BASE} />);
    fireEvent.change(screen.getByLabelText("Title"), { target: { value: "Azure" } });
    await click("Upload certificate PDF");
    await click("Add certificate");

    expect(createCertificate).toHaveBeenCalledWith({
      title: "Azure",
      mediaId: "pdf-1",
      iconSlug: "",
      iconMediaId: null,
    });
    expect(screen.getByText("Certificate added.")).toBeTruthy();
    expect(screen.getByLabelText<HTMLInputElement>("Title").value).toBe("");
  });

  it("shows field errors and keeps what was typed", async () => {
    createCertificate.mockResolvedValue({
      success: false,
      error: "Check the highlighted fields",
      fieldErrors: { mediaId: ["Upload the certificate PDF"] },
    });
    render(<CertificateManager certificates={[]} publicBaseUrl={BASE} />);
    fireEvent.change(screen.getByLabelText("Title"), { target: { value: "Azure" } });
    await click("Add certificate");

    expect(screen.getAllByText(/Upload the certificate PDF/).length).toBeGreaterThan(0);
    expect(screen.getByLabelText<HTMLInputElement>("Title").value).toBe("Azure");
  });

  it("links each certificate to its PDF and deletes after confirmation", async () => {
    render(<CertificateManager certificates={[existing]} publicBaseUrl={BASE} />);
    expect(screen.getByRole("link", { name: /View PDF/ }).getAttribute("href")).toBe(
      `${BASE}/media/m1/original`,
    );

    await click("Delete AWS");
    expect(deleteCertificate).not.toHaveBeenCalled();
    await click("Confirm delete");

    expect(deleteCertificate).toHaveBeenCalledWith("c1");
    expect(screen.getByText("Deleted AWS.")).toBeTruthy();
  });

  it("searches for a logo and saves it on an existing certificate", async () => {
    render(<CertificateManager certificates={[existing]} publicBaseUrl={BASE} />);
    await click("Edit AWS");
    const editor = screen.getByRole("form", { name: "Edit AWS" });
    fireEvent.change(within(editor).getByLabelText("Search logos"), {
      target: { value: "git" },
    });
    fireEvent.click(await within(editor).findByRole("button", { name: "GitHub" }));
    await act(async () => {
      fireEvent.submit(editor);
    });

    expect(updateCertificate).toHaveBeenCalledWith({
      id: "c1",
      title: "AWS",
      mediaId: "m1",
      iconSlug: "github",
      iconMediaId: null,
    });
    expect(screen.getByText("Saved AWS.")).toBeTruthy();
  });

  it("shows an empty state", () => {
    render(<CertificateManager certificates={[]} publicBaseUrl={BASE} />);
    expect(screen.getByText("No certificates yet")).toBeTruthy();
  });
});
