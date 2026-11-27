import { Container } from "@/components/site/container";
import { SiteFooter } from "@/components/site/site-footer";
import { SiteHeader } from "@/components/site/site-header";

// Placeholder until Task 14 reads the Owner's name from the Profile.
const OWNER_NAME = "Portfolio";

export default function SiteLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <a
        href="#main"
        className="sr-only rounded-md bg-accent px-3 py-2 text-accent-fg focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50"
      >
        Skip to content
      </a>
      <SiteHeader ownerName={OWNER_NAME} />
      <main id="main" className="flex-1 pt-16 sm:pt-24">
        <Container>{children}</Container>
      </main>
      <SiteFooter ownerName={OWNER_NAME} />
    </>
  );
}
