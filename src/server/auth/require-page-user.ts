import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { getAuth } from "./auth.ts";

export async function requireActivePageUser() {
  // headers() must run before getAuth(): it flips the route to dynamic during
  // prerender, and auth init refuses http baseURLs in production builds.
  const requestHeaders = await headers();
  const session = await getAuth().api.getSession({ headers: requestHeaders, query: { disableCookieCache: true } });
  if (!session?.user.emailVerified) redirect("/login");
  if (session.user.account_status === "PENDING_CONSENT") redirect("/onboarding");
  if (session.user.account_status !== "ACTIVE") redirect("/login");
  return session.user;
}
