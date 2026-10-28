import { redirect } from "next/navigation";
import { requireActivePageUser } from "../../server/auth/require-page-user.ts";
import { AppShell } from "../../components/app-shell.tsx";

export default async function UserLayout({ children }: { children: React.ReactNode }) {
  const user = await requireActivePageUser();
  if (user.app_role === "CATALOG_ADMIN") redirect("/catalog");
  return <AppShell section="user">{children}</AppShell>;
}
