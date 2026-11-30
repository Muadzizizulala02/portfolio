// @vitest-environment happy-dom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Media } from "@/features/media/schema";
import { CertificateList } from "./certificate-list";

vi.mock("@/env", () => ({ env: { PUBLIC_MEDIA_BASE_URL: "https://cdn.example.com" } }));

const certificates = (count: number) =>
  Array.from({ length: count }, (_, index) => ({
    id: `c${index}`,
    title: `Certificate ${index + 1}`,
    media: { id: `m${index}`, kind: "file" } as Media,
    iconSlug: null as string | null,
    iconMedia: null as Media | null,
  }));

const cards = (container: HTMLElement) => [...container.querySelectorAll("li")];

afterEach(cleanup);

describe("CertificateList", () => {
  it("slides a track made of two identical halves so the loop has no seam", () => {
    const { container } = render(<CertificateList certificates={certificates(3)} />);
    const titles = cards(container).map((card) => card.textContent);
    const half = titles.length / 2;
    expect(titles.slice(0, half)).toEqual(titles.slice(half));
    expect(screen.getByRole("list").className).toContain("marquee-track");
  });

  it("shows the searched or uploaded logo in place of the PDF label", () => {
    const [searched, uploaded, plain] = certificates(3);
    const image = { id: "logo", kind: "image", variantWidths: [320] } as unknown as Media;
    const { container } = render(
      <CertificateList
        certificates={[
          { ...searched!, iconSlug: "github" },
          { ...uploaded!, iconMedia: image },
          plain!,
        ]}
      />,
    );
    const [first, second, third] = cards(container);
    expect(first!.querySelector("svg")).toBeTruthy();
    expect(second!.querySelector("img")?.getAttribute("src")).toContain("/media/logo/");
    expect(first!.textContent).not.toContain("PDF");
    expect(third!.textContent).toContain("PDF");
    expect(screen.getByRole("link", { name: /Certificate 1/ })).toBeTruthy();
  });

  it.each([1, 3, 12])("fills the row when there are %i certificates", (count) => {
    const { container } = render(<CertificateList certificates={certificates(count)} />);
    expect(cards(container).length / 2).toBeGreaterThanOrEqual(8);
  });

  it("keeps one speed however many cards there are", () => {
    const { container } = render(<CertificateList certificates={certificates(12)} />);
    const seconds = parseFloat(screen.getByRole("list").style.animationDuration);
    expect(seconds / (cards(container).length / 2)).toBe(4);
  });

  it("exposes each certificate once to keyboard and screen reader users", () => {
    const { container } = render(<CertificateList certificates={certificates(2)} />);
    expect(screen.getAllByRole("link")).toHaveLength(2);
    expect(container.querySelectorAll("a:not([tabindex='-1'])")).toHaveLength(2);
    expect(container.querySelectorAll("a[target='_blank']")).toHaveLength(cards(container).length);
  });
});
