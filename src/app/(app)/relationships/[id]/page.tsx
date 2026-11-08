import { redirect } from "next/navigation";

export default async function RelativeDetailRedirectPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  if (id === "new") {
    redirect("/relationships?new=1");
  }
  redirect(`/relationships?id=${encodeURIComponent(id)}`);
}
