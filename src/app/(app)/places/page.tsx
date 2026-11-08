import { Metadata } from "next";
import { PlacesView } from "../../../components/places/places-view.tsx";

export const metadata: Metadata = {
  title: "Địa điểm hẹn hò & Sổ tay quán quen — Memoha",
  description: "Gợi ý địa điểm hẹn hò chuẩn gu, sổ tay lưu quán ruột và cẩm nang từ cộng đồng Memoha.",
};

export default function PlacesPage() {
  return <PlacesView />;
}
