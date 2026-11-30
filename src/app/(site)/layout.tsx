import { Container } from "@/components/site/container";
import { SiteFooter } from "@/components/site/site-footer";
import { SiteHeader } from "@/components/site/site-header";
import { loadOwnerName } from "@/features/profile/owner-name";

export const dynamic = "force-dynamic";

export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  const ownerName = await loadOwnerName();
  return (
    <>
      <a
        href="#main"
        className="sr-only rounded-md bg-accent px-3 py-2 text-accent-fg focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50"
      >
        Skip to content
      </a>
      <SiteHeader ownerName={ownerName} />
      <main id="main" className="flex-1 pt-16 sm:pt-24">
        <Container>{children}</Container>
      </main>
      <SiteFooter ownerName={ownerName} />
    </>
  );
}
