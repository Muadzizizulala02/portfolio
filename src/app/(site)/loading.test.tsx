// @vitest-environment happy-dom
import { existsSync } from "node:fs";
import { join } from "node:path";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import HomeLoading from "./(home)/loading";
import AboutLoading from "./about/loading";
import BlogLoading from "./blog/(list)/loading";
import GalleryLoading from "./gallery/loading";
import ProjectsLoading from "./projects/(list)/loading";

afterEach(cleanup);

describe("tab loading skeletons", () => {
  it.each([
    ["Home", HomeLoading],
    ["About", AboutLoading],
    ["Projects", ProjectsLoading],
    ["Blog", BlogLoading],
    ["Gallery", GalleryLoading],
  ])("%s announces loading and hides the placeholder shapes", (_, Loading) => {
    const { container } = render(<Loading />);
    expect(screen.getByRole("status").textContent).toBe("Loading page");
    expect(container.querySelector("[aria-hidden='true'] .animate-pulse")).toBeTruthy();
  });

  // A loading file above a detail route starts streaming, which turns its 404 into a 200.
  it.each([".", "blog", "blog/[slug]", "projects", "projects/[slug]"])(
    "has no loading file at %s",
    (segment) => {
      expect(existsSync(join(import.meta.dirname, segment, "loading.tsx"))).toBe(false);
    },
  );
});
