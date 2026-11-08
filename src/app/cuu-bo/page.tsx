import { Metadata } from "next";
import { PublicQuizWizard } from "../../components/public-quiz/public-quiz-wizard.tsx";

export const metadata: Metadata = {
  title: "Cứu Bồ 10 Giây — Gợi Ý Quà Tặng & Địa Điểm Chuẩn Gu | Memoha",
  description: "Trắc nghiệm 5 chạm siêu tốc giúp bạn tìm đúng quà, chuẩn quán hẹn hò cho nàng mà không sợ tặng nhầm.",
};

export default function CuuBoPage() {
  return <PublicQuizWizard />;
}
