import { notFound } from "next/navigation";

// Unmatched URLs would otherwise get Next's bare root 404; routing them here renders the
// (site) not-found inside the site shell. Static routes such as /admin and /api still win.
export default function MissingPage() {
  notFound();
}
