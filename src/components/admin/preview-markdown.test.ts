import { beforeEach, describe, expect, it, vi } from "vitest";

const requireOwner = vi.hoisted(() => vi.fn());
const renderMarkdown = vi.hoisted(() => vi.fn());

vi.mock("@/lib/auth/owner", () => ({ requireOwner }));
vi.mock("@/lib/markdown", () => ({ renderMarkdown }));

import { previewMarkdown } from "./preview-markdown";

describe("previewMarkdown", () => {
  beforeEach(() => {
    requireOwner.mockReset().mockResolvedValue({ githubId: "1", name: "Owner" });
    renderMarkdown.mockReset().mockResolvedValue("<p>html</p>");
  });

  it("renders markdown for the owner", async () => {
    await expect(previewMarkdown("hi")).resolves.toBe("<p>html</p>");
    expect(renderMarkdown).toHaveBeenCalledWith("hi");
  });

  it("refuses a non-owner before rendering", async () => {
    requireOwner.mockRejectedValue(new Error("NEXT_REDIRECT"));
    await expect(previewMarkdown("hi")).rejects.toThrow("NEXT_REDIRECT");
    expect(renderMarkdown).not.toHaveBeenCalled();
  });

  it("rejects input over 100,000 characters without rendering", async () => {
    await expect(previewMarkdown("x".repeat(100_001))).rejects.toThrow();
    expect(renderMarkdown).not.toHaveBeenCalled();
  });

  it("rejects a non-string argument", async () => {
    await expect(previewMarkdown(42 as never)).rejects.toThrow();
    expect(renderMarkdown).not.toHaveBeenCalled();
  });
});
