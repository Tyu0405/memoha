import { cookies } from "next/headers";
import { requireActivePageUser } from "../../server/auth/require-page-user.ts";
import { AppShell } from "../../components/app-shell.tsx";

export default async function SharedAuthenticatedLayout({ children }: { children: React.ReactNode }) {
  const user = await requireActivePageUser();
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
    </AppShell>
  );
}
