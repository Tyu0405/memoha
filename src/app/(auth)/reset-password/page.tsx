import AuthForm from "../auth-form";
export default async function ResetPasswordPage({ searchParams }: { searchParams: Promise<{ token?: string | string[]; error?: string | string[] }> }) {
  const { token, error } = await searchParams;
  return <AuthForm mode="reset" resetToken={!error && typeof token === "string" ? token : undefined} />;
}
