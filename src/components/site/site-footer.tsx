import { Container } from "./container";

export function SiteFooter({ ownerName }: { ownerName: string }) {
  return (
    <footer className="mt-12 sm:mt-16 border-t">
      <Container className="py-8 text-center text-sm text-muted">
        <p>
          © {new Date().getUTCFullYear()} {ownerName}
        </p>
      </Container>
    </footer>
  );
}
