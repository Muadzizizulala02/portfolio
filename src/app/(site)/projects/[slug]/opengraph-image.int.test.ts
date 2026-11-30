import { beforeEach, describe, expect, it, vi } from "vitest";
import { createProject, setProjectStatus } from "@/features/projects/repository";
import { input } from "@tests/projects-fixtures";
import { withTestDb } from "@tests/test-db";

const renderMarkdown = vi.hoisted(() => vi.fn());

vi.mock("@/db/client", async () => (await import("@tests/test-db")).mockDbClient());
vi.mock("@/lib/markdown", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/markdown")>();
  renderMarkdown.mockImplementation(actual.renderMarkdown);
  return { renderMarkdown };
});

import Image, { contentType, dynamic, size } from "./opengraph-image";

const params = (slug: string) => ({ params: Promise.resolve({ slug }) });
const cacheOf = (response: Response) => response.headers.get("cache-control");

describe("Project opengraph-image", () => {
  beforeEach(() => {
    vi.stubEnv("NODE_ENV", "production");
    renderMarkdown.mockClear();
  });

  it("declares a per-request 1200x630 PNG", () => {
    expect(dynamic).toBe("force-dynamic");
    expect(size).toEqual({ width: 1200, height: 630 });
    expect(contentType).toBe("image/png");
  });

  it("serves a PNG for a published Project with a short shared cache, without rendering Markdown", () =>
    withTestDb(async () => {
      const project = await createProject(input({ slug: "live", body: "## body" }));
      await setProjectStatus(project.id, "published");
      const response = await Image(params("live"));
      expect(response.status).toBe(200);
      expect(response.headers.get("content-type")).toBe("image/png");
      expect(cacheOf(response)).toBe("public, max-age=0, s-maxage=600, stale-while-revalidate=60");
      expect(renderMarkdown).not.toHaveBeenCalled();
    }));

  it("answers 404 for a draft, leaking nothing and rendering no Markdown", () =>
    withTestDb(async () => {
      await createProject(
        input({ slug: "secret-draft", title: "Secret title", tagline: "Secret" }),
      );
      const response = await Image(params("secret-draft"));
      expect(response.status).toBe(404);
      expect(cacheOf(response)).toBe("no-store");
      expect(await response.text()).not.toMatch(/secret/i);
      expect(renderMarkdown).not.toHaveBeenCalled();
    }));

  it.each(["no-such-project", "BAD Slug!", "../etc"])(
    "answers 404 for the unknown or invalid slug %j without rendering Markdown",
    (slug) =>
      withTestDb(async () => {
        const response = await Image(params(slug));
        expect(response.status).toBe(404);
        expect(renderMarkdown).not.toHaveBeenCalled();
      }),
  );
});
