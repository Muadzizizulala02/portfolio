import { requireOwner } from "@/lib/auth/owner";
import { signOutOwner } from "./actions";

export default async function ProtectedAdminLayout({ children }: { children: React.ReactNode }) {
  const owner = await requireOwner();

  return (
    <div>
      <header>
        <span>{owner.name}</span>
        <form action={signOutOwner}>
          <button type="submit">Sign out</button>
        </form>
      </header>
      {children}
    </div>
  );
}
