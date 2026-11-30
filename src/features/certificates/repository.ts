import "server-only";
import { desc, eq } from "drizzle-orm";
import { db } from "@/db/client";
import { certificates, media } from "@/db/schema";
import type { Certificate, ParsedCertificateInput } from "./schema";

export async function listCertificates(): Promise<Certificate[]> {
  return db
    .select({ id: certificates.id, title: certificates.title, media })
    .from(certificates)
    .innerJoin(media, eq(media.id, certificates.mediaId))
    .orderBy(desc(certificates.createdAt));
}

export async function createCertificate(input: ParsedCertificateInput) {
  const [row] = await db.insert(certificates).values(input).returning();
  if (!row) throw new Error("Certificate insert returned no row");
  return row;
}

export async function deleteCertificate(id: string): Promise<void> {
  await db.delete(certificates).where(eq(certificates.id, id));
}
