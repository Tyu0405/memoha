import { redirect } from "next/navigation";

export default function GiftsLibraryPage() {
  redirect("/gifts?tab=ideas");
}
