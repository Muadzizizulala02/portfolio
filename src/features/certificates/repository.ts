import "server-only";
import { desc, eq } from "drizzle-orm";
import { db } from "@/db/client";
import { certificates } from "@/db/schema";
import { findMediaById } from "@/features/media/repository";
import type { Certificate, ParsedCertificateInput } from "./schema";

export async function listCertificates(): Promise<Certificate[]> {
  const rows = await db.select().from(certificates).orderBy(desc(certificates.createdAt));
  const media = await findMediaById(
    rows.flatMap((row) => [row.mediaId, row.iconMediaId].flatMap((id) => id ?? [])),
  );
  return rows.flatMap(({ id, title, mediaId, iconSlug, iconMediaId }) => {
    const file = media[mediaId];
    if (!file) return [];
    const iconMedia = iconMediaId ? (media[iconMediaId] ?? null) : null;
    return [{ id, title, media: file, iconSlug, iconMedia }];
  });
}

export async function createCertificate(input: ParsedCertificateInput) {
  const [row] = await db.insert(certificates).values(input).returning();
  if (!row) throw new Error("Certificate insert returned no row");
  return row;
}

export async function updateCertificate(id: string, input: ParsedCertificateInput) {
  const [row] = await db.update(certificates).set(input).where(eq(certificates.id, id)).returning();
  return row ?? null;
}

export async function deleteCertificate(id: string): Promise<void> {
  await db.delete(certificates).where(eq(certificates.id, id));
}
