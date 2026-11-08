"use client";

import { useState } from "react";
import { Copy, Check, Sparkles, RefreshCw } from "lucide-react";

type ToneKey = "WARM" | "FORMAL" | "HUMOROUS";

const GREETING_SAMPLES: Record<
  ToneKey,
  {
    label: string;
    pair: string;
    occasion: string;
    memoryTag: string;
    variants: string[];
  }
> = {
  WARM: {
    label: "Ấm áp & Chân thành",
    pair: "Con – Mẹ",
    occasion: "Sinh nhật Mẹ (15/08 Âm lịch)",
    memoryTag: "Kỷ niệm: Buổi trà hoa cúc ấm áp chiều cuối tuần",
    variants: [
      "Mẹ thương yêu của con, nhân ngày sinh nhật Mẹ (15/08 Âm lịch), con chúc Mẹ luôn bình an, khỏe mạnh và mỗi sớm mai đều thơm hương trà hoa cúc mà Mẹ yêu thích. Cảm ơn Mẹ vì luôn là chốn bình yên nhất của chúng con!",
      "Chúc mừng sinh nhật Mẹ yêu! Con vẫn nhớ buổi chiều hai mẹ con ngồi thưởng trà hoa cúc và trò chuyện thật lâu. Mong Mẹ tuổi mới luôn rạng rỡ nụ cười, mọi điều lo toan đều nhường chỗ cho niềm vui bên gia đình mình.",
    ],
  },
  FORMAL: {
    label: "Trang trọng & Tinh tế",
    pair: "Em – Chị",
    occasion: "Kỷ niệm ngày thành lập bộ phận",
    memoryTag: "Sở thích: Sách nghệ thuật & Cà phê Arabica",
    variants: [
      "Nhân dịp đặc biệt hôm nay, em xin gửi tới Chị lời chúc sức khỏe, hạnh phúc và nhiều nguồn cảm hứng mới trong công việc cũng như cuộc sống. Cảm ơn Chị đã luôn tận tâm dẫn dắt và sẻ chia cùng em trong suốt thời gian qua.",
      "Kính chúc Chị một ngày kỷ niệm thật nhiều niềm vui và ý nghĩa. Mong mỗi ngày mới của Chị đều khởi đầu tràn đầy năng lượng bên tách cà phê thơm và những trang sách hay mà Chị tâm đắc.",
    ],
  },
  HUMOROUS: {
    label: "Hài hước & Đáng yêu",
    pair: "Mình – Bạn thân",
    occasion: "Sinh nhật bạn thân 10 năm",
    memoryTag: "Kỷ niệm: Ngồi nói chuyện tới 2 giờ sáng ở Đà Lạt",
    variants: [
      "Chúc mừng sinh nhật tri kỷ 10 năm! Chúc bạn tuổi mới tiền vào như nước, deadline tự động tránh đường và sớm có thêm một chuyến Đà Lạt thức tới 2 giờ sáng tâm sự cùng mình nhé (yên tâm, quà năm nay đã né 100% đồ ngọt bạn kiêng!).",
      "Happy Birthday người bạn thân nhất quả đất! Thêm một tuổi mới thật rực rỡ, ăn ngon ngủ kỹ và luôn giữ vững phong độ 'cạ cứng' của mình trong mọi chuyến đi sắp tới nha!",
    ],
  },
};

export function InteractiveGreetingDemo() {
  const [tone, setTone] = useState<ToneKey>("WARM");
  const [variantIdx, setVariantIdx] = useState(0);
  const [copied, setCopied] = useState(false);

  const current = GREETING_SAMPLES[tone];
  const text = current.variants[variantIdx % current.variants.length];

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // Fallback silent if clipboard restricted
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  }

  return (
    <div className="rounded-2xl border border-[#291E19]/10 bg-[#FDF8F4] p-4 sm:p-5 space-y-3.5 shadow-2xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#2D4A3E]">
          <Sparkles className="size-3.5 text-[#FA7C48]" />
          <span>Thử nghiệm trực tiếp · Greeting Studio</span>
        </span>
        <span className="rounded-full bg-[#2D4A3E]/10 px-2.5 py-0.5 text-[11px] font-semibold text-[#2D4A3E]">
          Xưng hô: {current.pair}
        </span>
      </div>

      {/* Tone Switcher */}
      <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Chọn văn phong lời chúc">
        {(Object.keys(GREETING_SAMPLES) as ToneKey[]).map((key) => {
          const active = tone === key;
          return (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => {
                setTone(key);
                setVariantIdx(0);
                setCopied(false);
              }}
              className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition-all cursor-pointer ${
                active
                  ? "bg-[#2D4A3E] text-white shadow-2xs"
                  : "border border-[#291E19]/12 bg-white text-[#6B5A50] hover:text-[#291E19]"
              }`}
            >
              {GREETING_SAMPLES[key].label}
            </button>
          );
        })}
      </div>

      {/* Context Meta */}
      <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#6B5A50]">
        <span className="rounded-lg bg-white border border-[#291E19]/8 px-2 py-0.5">
          🎉 {current.occasion}
        </span>
        <span className="rounded-lg bg-white border border-[#291E19]/8 px-2 py-0.5">
          💭 {current.memoryTag}
        </span>
      </div>

      {/* Greeting Output Box */}
      <blockquote className="rounded-xl border border-[#291E19]/10 bg-white p-3.5 text-xs sm:text-sm text-[#291E19] leading-relaxed italic">
        &ldquo;{text}&rdquo;
      </blockquote>

      {/* Actions */}
      <div className="flex items-center justify-between gap-2 pt-1">
        <button
          type="button"
          onClick={() => {
            setVariantIdx((prev) => prev + 1);
            setCopied(false);
          }}
          className="inline-flex items-center gap-1.5 rounded-xl border border-[#291E19]/15 bg-white px-3 py-1.5 text-xs font-semibold text-[#291E19] hover:bg-[#F5EFE6] transition-colors cursor-pointer"
        >
          <RefreshCw className="size-3.5" />
          <span>Đổi biến thể lời chúc</span>
        </button>

        <button
          type="button"
          onClick={() => void handleCopy()}
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#FA7C48] px-3.5 py-1.5 text-xs font-semibold text-white shadow-2xs hover:bg-[#E56935] transition-colors cursor-pointer"
        >
          {copied ? (
            <>
              <Check className="size-3.5" />
              <span>Đã sao chép! ✨</span>
            </>
          ) : (
            <>
              <Copy className="size-3.5" />
              <span>Sao chép 1-chạm</span>
            </>
          )}
        </button>
      </div>
    </div>
  );
}
