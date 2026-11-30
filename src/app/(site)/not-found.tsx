import Link from "next/link";
import { PageHeader } from "@/components/site/section";

export default function NotFound() {
  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        title="Page not found"
        intro="The page you were looking for does not exist, or it is not published."
      />
      <Link
        href="/"
        className="self-start text-[0.9375rem] text-accent underline-offset-4 hover:underline"
      >
        Back to home
      </Link>
    </div>
  );
}
