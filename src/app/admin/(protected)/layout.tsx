import { AdminNav } from "@/components/admin/admin-nav";
import { requireOwner } from "@/lib/auth/owner";
import { signOutOwner } from "./actions";

export default async function ProtectedAdminLayout({ children }: { children: React.ReactNode }) {
  const owner = await requireOwner();

  return (
    <div>
      <header className="flex flex-wrap items-center justify-between gap-4 border-b p-4">
        <AdminNav signOutAction={signOutOwner} />
        <span>{owner.name}</span>
      </header>
      {children}
    </div>
  );
}
