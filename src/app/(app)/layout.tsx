import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { requireActivePageUser } from "../../server/auth/require-page-user.ts";
import { AppShell } from "../../components/app-shell.tsx";

export default async function UserLayout({ children, modal = null }: { children: React.ReactNode; modal?: React.ReactNode }) {
  const user = await requireActivePageUser();
  if (user.app_role === "CATALOG_ADMIN") redirect("/catalog");
  const quickBlurred = (await cookies()).get("memoha.quick-blur")?.value === "1";
  return (
    <AppShell
      section="user"
      actorId={user.id}
      actorRole={user.app_role as "USER" | "CATALOG_ADMIN"}
      quickBlurred={quickBlurred}
      userName={user.name}
    >
      {children}
      {modal}
    </AppShell>
  );
}
