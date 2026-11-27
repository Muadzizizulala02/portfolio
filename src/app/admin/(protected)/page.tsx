import { requireOwner } from "@/lib/auth/owner";

export default async function AdminDashboardPage() {
  // Layouts don't re-render on client navigation, so every page re-checks
  const owner = await requireOwner();

  return (
    <main>
      <h1>Dashboard</h1>
      <p>Signed in as {owner.name}.</p>
    </main>
  );
}
