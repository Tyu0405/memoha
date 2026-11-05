import { Suspense } from "react";
import { GiftsView } from "../../../components/gifts/gifts-view.tsx";

export default function GiftsPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-[1200px] px-6 py-12 text-center text-sm text-muted-foreground">
          Đang tải danh sách quà tặng...
        </div>
      }
    >
      <GiftsView initialTab="ideas" />
    </Suspense>
  );
}
