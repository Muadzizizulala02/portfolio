// @vitest-environment happy-dom
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { SocialLink } from "../schema";

const updateSocialLinks = vi.hoisted(() => vi.fn());

vi.mock("../actions", () => ({ updateSocialLinks }));
vi.mock("@/components/admin/search-icons", () => ({ searchIconsAction: vi.fn() }));
vi.mock("@/components/admin/icon-picker", () => ({
  IconPicker: ({
    value,
    onChange,
  }: {
    value: string;
    onChange: (slug: string, icon: { slug: string; title: string; hex: string }) => void;
  }) => (
    <button
      type="button"
      onClick={() => onChange("mastodon", { slug: "mastodon", title: "Mastodon", hex: "6364FF" })}
    >
      {`platform:${value || "none"}`}
    </button>
  ),
}));

import { SocialLinksEditor } from "./social-links-editor";

const link = (id: string, label: string): SocialLink => ({
  id,
  platform: label.toLowerCase(),
  label,
  url: `https://${label.toLowerCase()}.com/ada`,
  position: 0,
});

const initialLinks = [link("1", "GitHub"), link("2", "Bluesky")];

async function save(): Promise<void> {
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name: "Save links" }));
  });
}

describe("SocialLinksEditor", () => {
  beforeEach(() => {
    updateSocialLinks.mockReset().mockResolvedValue({ success: true, data: [] });
  });

  afterEach(cleanup);

  it("shows an empty state", () => {
    render(<SocialLinksEditor initialLinks={[]} />);
    expect(screen.getByText("No links yet")).toBeTruthy();
  });

  it("submits the links in order without client-only ids", async () => {
    render(<SocialLinksEditor initialLinks={initialLinks} />);
    await save();
    expect(updateSocialLinks).toHaveBeenCalledWith([
      { platform: "github", label: "GitHub", url: "https://github.com/ada" },
      { platform: "bluesky", label: "Bluesky", url: "https://bluesky.com/ada" },
    ]);
    await waitFor(() => expect(screen.getByText("Links saved.")).toBeTruthy());
  });

  it("adds a link, fills it in, and submits it last", async () => {
    render(<SocialLinksEditor initialLinks={[link("1", "GitHub")]} />);
    fireEvent.click(screen.getByRole("button", { name: "Add link" }));

    fireEvent.click(screen.getByRole("button", { name: "platform:none" }));
    const labels = screen.getAllByLabelText("Label");
    const urls = screen.getAllByLabelText("URL");
    expect((labels[1] as HTMLInputElement).value).toBe("Mastodon");
    fireEvent.change(urls[1]!, { target: { value: "https://mastodon.social/@ada" } });
    await save();

    const sent = updateSocialLinks.mock.calls[0]?.[0] as unknown[];
    expect(sent).toHaveLength(2);
    expect(sent[1]).toEqual({
      platform: "mastodon",
      label: "Mastodon",
      url: "https://mastodon.social/@ada",
    });
  });

  it("keeps a label the owner already typed when picking a platform", () => {
    render(<SocialLinksEditor initialLinks={[link("1", "GitHub")]} />);
    fireEvent.click(screen.getByRole("button", { name: "platform:github" }));
    expect((screen.getByLabelText("Label") as HTMLInputElement).value).toBe("GitHub");
  });

  it("removes a link", async () => {
    render(<SocialLinksEditor initialLinks={initialLinks} />);
    fireEvent.click(screen.getByRole("button", { name: "Remove GitHub" }));
    await save();
    expect(updateSocialLinks.mock.calls[0]?.[0]).toEqual([
      { platform: "bluesky", label: "Bluesky", url: "https://bluesky.com/ada" },
    ]);
  });

  it("reorders with the move buttons", async () => {
    render(<SocialLinksEditor initialLinks={initialLinks} />);
    fireEvent.click(screen.getByRole("button", { name: "Move GitHub down" }));
    await save();
    const sent = updateSocialLinks.mock.calls[0]?.[0] as { label: string }[];
    expect(sent.map((item) => item.label)).toEqual(["Bluesky", "GitHub"]);
  });

  it("shows row-level field errors next to the right field", async () => {
    updateSocialLinks.mockResolvedValue({
      success: false,
      error: "Enter a valid https:// URL",
      fieldErrors: { "links.1.url": ["Enter a valid https:// URL"] },
    });
    render(<SocialLinksEditor initialLinks={initialLinks} />);
    await save();

    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toContain("Link 2 URL: Enter a valid https:// URL");
    const urls = screen.getAllByLabelText("URL");
    expect(urls[0]!.getAttribute("aria-invalid")).toBeNull();
    expect(urls[1]!.getAttribute("aria-invalid")).toBe("true");
    const rows = screen.getByRole("list", { name: "Social links" }).children;
    expect(within(rows[1] as HTMLElement).getByText("Enter a valid https:// URL")).toBeTruthy();
    expect(within(rows[0] as HTMLElement).queryByText("Enter a valid https:// URL")).toBeNull();
  });

  it("disables adding once the maximum is reached", () => {
    const many = Array.from({ length: 20 }, (_, i) => link(String(i), `Site${i}`));
    render(<SocialLinksEditor initialLinks={many} />);
    expect((screen.getByRole("button", { name: "Add link" }) as HTMLButtonElement).disabled).toBe(
      true,
    );
  });
  describe("row errors after the rows change", () => {
    const failOnSecondUrl = () =>
      updateSocialLinks.mockResolvedValue({
        success: false,
        error: "Enter a valid https:// URL",
        fieldErrors: { "links.1.url": ["Enter a valid https:// URL"] },
      });

    async function renderFailed() {
      failOnSecondUrl();
      render(<SocialLinksEditor initialLinks={initialLinks} />);
      await save();
      await screen.findByRole("alert");
    }

    it("moves the error with its row when the row is reordered", async () => {
      await renderFailed();
      fireEvent.click(screen.getByRole("button", { name: "Move Bluesky up" }));

      const urls = screen.getAllByLabelText("URL");
      expect(urls[0]!.getAttribute("aria-invalid")).toBe("true");
      expect(urls[1]!.getAttribute("aria-invalid")).toBeNull();
      const alert = screen.getByRole("alert");
      expect(alert.textContent).toContain("Link 1 URL: Enter a valid https:// URL");
      expect(alert.textContent).not.toContain("Link 2 URL");
      const rows = screen.getByRole("list", { name: "Social links" }).children;
      expect(within(rows[1] as HTMLElement).queryByText("Enter a valid https:// URL")).toBeNull();
    });

    it("keeps the error on the right row when an earlier row is removed", async () => {
      await renderFailed();
      fireEvent.click(screen.getByRole("button", { name: "Remove GitHub" }));

      const url = screen.getByLabelText("URL");
      expect(url.getAttribute("aria-invalid")).toBe("true");
      expect(screen.getByRole("alert").textContent).toContain("Link 1 URL");
    });

    it("drops the error when its row is removed", async () => {
      await renderFailed();
      fireEvent.click(screen.getByRole("button", { name: "Remove Bluesky" }));

      expect(screen.getByLabelText("URL").getAttribute("aria-invalid")).toBeNull();
      expect(screen.getByRole("alert").textContent).not.toContain("Link");
    });
  });

  it("clears the saved message as soon as the owner edits again", async () => {
    render(<SocialLinksEditor initialLinks={initialLinks} />);
    await save();
    await waitFor(() => expect(screen.getByText("Links saved.")).toBeTruthy());

    fireEvent.change(screen.getAllByLabelText("Label")[0]!, { target: { value: "Gh" } });
    expect(screen.queryByText("Links saved.")).toBeNull();
  });

  it("ignores a second submit while a save is pending", async () => {
    updateSocialLinks.mockReturnValue(new Promise(() => undefined));
    render(<SocialLinksEditor initialLinks={initialLinks} />);
    const form = screen.getByRole("button", { name: "Save links" }).closest("form")!;

    await act(async () => {
      fireEvent.submit(form);
      fireEvent.submit(form);
    });

    expect(updateSocialLinks).toHaveBeenCalledTimes(1);
  });
});
