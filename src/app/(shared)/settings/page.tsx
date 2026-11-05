import { requireActivePageUser } from "../../../server/auth/require-page-user.ts";
import SettingsClient from "./settings-client.tsx";

export default async function SettingsPage() {
  const actor = await requireActivePageUser();
  return <SettingsClient
    actorRole={actor.app_role as "USER" | "CATALOG_ADMIN"}
    initialProfile={{
      name: actor.name,
      email: actor.email,
      emailVerified: Boolean(actor.emailVerified),
      appRole: actor.app_role,
      createdAt: new Date(actor.createdAt).toISOString(),
    }}
  />;
}
