import { Metadata } from "next";
import { PlacesView } from "../../../components/places/places-view.tsx";

export const metadata: Metadata = {
  title: "Địa điểm & Sổ tay quán quen — Memoha",
  description: "Gợi ý địa điểm cho bạn bè, gia đình, người thương; sổ tay quán quen và trải nghiệm cộng đồng.",
};

export default function PlacesPage() {
  return <PlacesView />;
}
