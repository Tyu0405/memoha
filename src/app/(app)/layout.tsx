import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { getAuth } from "../../server/auth/auth.ts";
import { AppShell } from "../../components/app-shell.tsx";

export default async function UserLayout({ children }: { children: React.ReactNode }) {
  const session = await getAuth().api.getSession({ headers: await headers(), query: { disableCookieCache: true } });
  if (!session?.user.emailVerified) redirect("/login");
  if (session.user.account_status === "PENDING_CONSENT") redirect("/onboarding");
  if (session.user.account_status !== "ACTIVE") redirect("/login");
  if (session.user.app_role === "CATALOG_ADMIN") redirect("/catalog");
  return <AppShell section="user">{children}</AppShell>;
}
