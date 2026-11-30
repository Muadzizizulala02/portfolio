import { env } from "@/env";
import { CertificateManager } from "@/features/certificates/components/certificate-manager";
import { listCertificates } from "@/features/certificates/repository";
import { requireOwner } from "@/lib/auth/owner";

export default async function AdminCertificatesPage() {
  // Layouts don't re-render on client navigation, so every page re-checks
  await requireOwner();

  const certificates = await listCertificates();

  return (
    <main className="flex flex-col gap-6 p-6">
      <h1 className="text-2xl font-bold">Certificates</h1>
      <CertificateManager certificates={certificates} publicBaseUrl={env.PUBLIC_MEDIA_BASE_URL} />
    </main>
  );
}
