import { beforeEach, describe, expect, it, vi } from "vitest";

const getPublishedProject = vi.hoisted(() => vi.fn());
const loadOwnerName = vi.hoisted(() => vi.fn());
const renderOgImage = vi.hoisted(() =>
  vi.fn<(card: unknown) => Response>(() => new Response("png")),
);

vi.mock("@/features/projects/repository", () => ({ getPublishedProject }));
vi.mock("@/features/profile/owner-name", () => ({ loadOwnerName }));
vi.mock("@/lib/og-image", () => ({ renderOgImage }));

import Image, { contentType, dynamic, size } from "./opengraph-image";

const params = (slug: string) => ({ params: Promise.resolve({ slug }) });

describe("Project opengraph-image", () => {
  beforeEach(() => {
    getPublishedProject.mockReset();
    loadOwnerName.mockReset().mockResolvedValue("Ada");
    renderOgImage.mockClear();
  });

  it("declares a per-request 1200x630 PNG", () => {
    expect(dynamic).toBe("force-dynamic");
    expect(size).toEqual({ width: 1200, height: 630 });
    expect(contentType).toBe("image/png");
  });

  it("draws the published Project's title and tagline with the owner name", async () => {
    getPublishedProject.mockResolvedValue({ title: "Ledgerline", tagline: "A queue" });
    await Image(params("ledgerline"));
    expect(getPublishedProject).toHaveBeenCalledWith("ledgerline");
    expect(renderOgImage).toHaveBeenCalledWith({
      title: "Ledgerline",
      subtitle: "A queue",
      owner: "Ada",
    });
  });

  it("draws the generic site card for a draft or unknown slug, revealing nothing", async () => {
    getPublishedProject.mockResolvedValue(null);
    await Image(params("secret-draft"));
    const card = renderOgImage.mock.calls[0]?.[0] as unknown as Record<string, string>;
    expect(card.title).toBe("Ada");
    expect(JSON.stringify(card)).not.toContain("secret");
  });

  it("draws the generic site card when the lookup throws", async () => {
    getPublishedProject.mockRejectedValue(new Error("db down"));
    await expect(Image(params("x"))).resolves.toBeInstanceOf(Response);
    expect(renderOgImage.mock.calls[0]?.[0]).toMatchObject({ title: "Ada" });
  });
});
