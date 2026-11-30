import { describe, expect, it, vi } from "vitest";
import { GENERIC_CARD_SUBTITLE, resolveOgCard } from "./og-card";

const owner = async () => "Ada";

describe("resolveOgCard", () => {
  it("shows the title and subtitle of a published entity with the owner name", async () => {
    const lookup = vi.fn().mockResolvedValue({ title: "Ledgerline", subtitle: "Invoicing" });
    expect(await resolveOgCard("ledgerline", lookup, owner)).toEqual({
      status: "found",
      card: { title: "Ledgerline", subtitle: "Invoicing", owner: "Ada" },
    });
    expect(lookup).toHaveBeenCalledWith("ledgerline");
  });

  it("is missing for an unknown slug or a draft (the lookup returns null)", async () => {
    expect(await resolveOgCard("secret-draft", async () => null, owner)).toEqual({
      status: "missing",
    });
  });

  it.each(["BAD Slug!", "a/b", "Upper", "-x", "", "x--y"])(
    "is missing for the invalid slug %j without calling the lookup",
    async (slug) => {
      const lookup = vi.fn();
      expect(await resolveOgCard(slug, lookup, owner)).toEqual({ status: "missing" });
      expect(lookup).not.toHaveBeenCalled();
    },
  );

  it("falls back to the generic site card when the lookup fails", async () => {
    const lookup = vi.fn().mockRejectedValue(new Error("db down"));
    expect(await resolveOgCard("x", lookup, owner)).toEqual({
      status: "error",
      card: { title: "Ada", subtitle: GENERIC_CARD_SUBTITLE, owner: "Ada" },
    });
  });

  it("clips very long titles and subtitles", async () => {
    const result = await resolveOgCard(
      "x",
      async () => ({ title: "t".repeat(200), subtitle: "s".repeat(400) }),
      owner,
    );
    if (result.status !== "found") throw new Error("expected a found card");
    expect(result.card.title.length).toBeLessThanOrEqual(90);
    expect(result.card.title.endsWith("…")).toBe(true);
    expect(result.card.subtitle.length).toBeLessThanOrEqual(180);
  });
});
