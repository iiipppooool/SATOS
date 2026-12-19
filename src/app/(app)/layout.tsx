import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { getEntitlements } from "@/lib/billing";
import { Sidebar } from "@/components/sidebar";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const entitlements = await getEntitlements(user.id);

  return (
    <div className="min-h-dvh bg-bg">
      <Sidebar email={user.email} name={user.name} plus={entitlements.plus} />
      <div className="lg:pl-60">
        <main className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          {children}
        </main>
      </div>
    </div>
  );
}
