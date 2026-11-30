import { describe, expect, it, vi } from "vitest";
import { GENERIC_CARD_SUBTITLE, loadOgCard } from "./og-card";

const genericCard = { title: "Ada", subtitle: GENERIC_CARD_SUBTITLE, owner: "Ada" };

describe("loadOgCard", () => {
  it("shows the title and subtitle of a published entity with the owner name", async () => {
    const card = await loadOgCard(
      async () => ({ title: "Ledgerline", subtitle: "Invoicing" }),
      "Ada",
    );
    expect(card).toEqual({ title: "Ledgerline", subtitle: "Invoicing", owner: "Ada" });
  });

  it("renders the generic site card when the slug is unknown or a draft", async () => {
    expect(await loadOgCard(async () => null, "Ada")).toEqual(genericCard);
  });

  it("renders the generic site card instead of throwing when the lookup fails", async () => {
    const lookup = vi.fn().mockRejectedValue(new Error("db down"));
    expect(await loadOgCard(lookup, "Ada")).toEqual(genericCard);
  });

  it("clips very long titles and subtitles", async () => {
    const card = await loadOgCard(
      async () => ({ title: "t".repeat(200), subtitle: "s".repeat(400) }),
      "Ada",
    );
    expect(card.title.length).toBeLessThanOrEqual(90);
    expect(card.title.endsWith("…")).toBe(true);
    expect(card.subtitle.length).toBeLessThanOrEqual(180);
  });
});
