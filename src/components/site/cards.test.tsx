// @vitest-environment happy-dom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { imageMedia, postCard } from "@tests/site-fixtures";

vi.mock("@/env", () => ({ env: { PUBLIC_MEDIA_BASE_URL: "https://cdn.example.com" } }));

import { PostCard } from "./post-card";
import { SkillGroup } from "./skill-group";
import { SocialLinks } from "./social-links";

afterEach(cleanup);

describe("PostCard", () => {
  it("links to the Post with an h3 title, date and read time", () => {
    render(<PostCard post={postCard()} />);
    expect(screen.getByRole("link").getAttribute("href")).toBe("/blog/why-postgres");
    expect(screen.getByRole("heading", { level: 3 }).textContent).toBe(
      "Why the queue lives in Postgres",
    );
    expect(screen.getByText("14 Oct 2026").getAttribute("datetime")).toBe(
      "2026-10-14T09:00:00.000Z",
    );
    expect(screen.getByText("6 min read")).toBeTruthy();
  });

  it("shows the cover as a decorative image in a 16:9 box", () => {
    const { container } = render(<PostCard post={postCard({ cover: imageMedia() })} />);
    const img = container.querySelector("img");
    expect(img?.getAttribute("alt")).toBe("");
    expect(img?.parentElement?.className).toContain("aspect-video");
  });
});

describe("SkillGroup", () => {
  const skill = {
    id: "s1",
    categoryId: "c1",
    name: "Internal DSL",
    iconSlug: null,
    iconMediaId: "m1",
    url: null,
    note: null,
    position: 0,
  };
  const group = { category: { id: "c1", name: "Tools", position: 0 }, skills: [skill] };

  it("uses an uploaded icon when the Skill has no Simple Icons slug", () => {
    const { container } = render(<SkillGroup group={group} icons={{ m1: imageMedia() }} />);
    expect(container.querySelector("li img")?.getAttribute("alt")).toBe("");
    expect(screen.getByRole("listitem").textContent).toBe("Internal DSL");
  });

  it("renders the chip without an icon when the uploaded icon is missing", () => {
    const { container } = render(<SkillGroup group={group} icons={{}} />);
    expect(container.querySelector("li img, li svg")).toBeNull();
  });
});

describe("SocialLinks", () => {
  it("renders nothing without links", () => {
    const { container } = render(<SocialLinks links={[]} />);
    expect(container.firstChild).toBeNull();
  });

  it("names each link by its label and opens it in a new tab", () => {
    render(
      <SocialLinks
        links={[
          {
            id: "l1",
            platform: "github",
            label: "GitHub",
            url: "https://github.com/ada",
            position: 0,
          },
        ]}
      />,
    );
    const link = screen.getByRole("link", { name: "GitHub (opens in new tab)" });
    expect(link.getAttribute("target")).toBe("_blank");
    expect(link.getAttribute("rel")).toBe("noopener noreferrer");
  });
});
