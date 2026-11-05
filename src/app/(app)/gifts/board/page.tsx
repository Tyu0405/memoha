import { redirect } from "next/navigation";

export default function GiftsBoardPage() {
  redirect("/gifts?tab=status");
}
