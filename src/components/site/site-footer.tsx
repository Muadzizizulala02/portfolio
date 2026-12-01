import { Container } from "./container";
import { FooterMascot } from "./footer-mascot";

export function SiteFooter({ ownerName }: { ownerName: string }) {
  return (
    <footer className="mt-12 border-t sm:mt-16">
      <Container className="relative py-10 text-center text-sm text-muted">
        <p>
          © {new Date().getUTCFullYear()} {ownerName}
        </p>
        {/* Laid over the line above, so the mascot passes in front of it. */}
        <div className="absolute inset-x-5 top-1/2 -translate-y-1/2 sm:inset-x-10">
          <FooterMascot />
        </div>
      </Container>
    </footer>
  );
}
