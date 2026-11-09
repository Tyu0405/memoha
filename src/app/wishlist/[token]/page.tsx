"use client";

import Link from "next/link";
import { BrandMark } from "../../../components/brand/brand-mark.tsx";
import { useEffect, useState, type FormEvent } from "react";
import { useParams } from "next/navigation";
import { motion, useReducedMotion } from "framer-motion";
import { Heart, Gift, Sparkles, AlertCircle, Send, ShieldCheck } from "lucide-react";

const POLICY_VERSION = "2026-11-v1";

interface PublicWishlistGiftItem {
  catalogItemId: string;
  title: string;
  description?: string | null;
  imageUrl?: string | null;
}

interface PublicWishlistPayload {
  wishlistId: string;
  senderDisplayName: string;
  recipientDisplayName: string;
  occasionLabel?: string | null;
  status: string;
  expiresAt: string;
  selectedItemIds?: string[];
  guestNote?: string | null;
  items: PublicWishlistGiftItem[];
}

export default function PublicWishlistPage() {
  const params = useParams<{ token: string }>();
  const token = typeof params?.token === "string" ? params.token : "";
  const reduceMotion = useReducedMotion();

  const [loading, setLoading] = useState(true);
  const [expiredOrInvalid, setExpiredOrInvalid] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [wishlist, setWishlist] = useState<PublicWishlistPayload | null>(null);

  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [guestNote, setGuestNote] = useState("");
  const [guestConsentAccepted, setGuestConsentAccepted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    if (!token) {
      setExpiredOrInvalid(true);
      setErrorMessage("Đường dẫn chọn quà không tồn tại hoặc đã hết hạn.");
      setLoading(false);
      return;
    }

    let active = true;
    async function loadWishlist() {
      setLoading(true);
      setExpiredOrInvalid(false);
      setErrorMessage("");
      try {
        const res = await fetch(`/api/wishlist/${encodeURIComponent(token)}`);
        const data = await res.json().catch(() => ({}));
        if (!active) return;

        if (res.status === 404 || res.status === 410 || !res.ok) {
          setExpiredOrInvalid(true);
          setErrorMessage(
            data.error?.message ||
              data.message ||
              "Đường dẫn chọn quà không tồn tại hoặc đã hết hạn."
          );
          return;
        }

        // Explicitly strip any accidental extra fields to guarantee Zero-Price & Zero-Affiliate in state
        const cleanItems: PublicWishlistGiftItem[] = Array.isArray(data.items)
          ? data.items.map((raw: any) => ({
              catalogItemId: String(raw.catalogItemId || raw.id || ""),
              title: String(raw.title || ""),
              description: raw.description ? String(raw.description) : null,
              imageUrl: raw.imageUrl ? String(raw.imageUrl) : null,
            }))
          : [];

        setWishlist({
          wishlistId: String(data.wishlistId || ""),
          senderDisplayName: String(data.senderDisplayName || "Người thương"),
          recipientDisplayName: String(data.recipientDisplayName || "Bạn"),
          occasionLabel: data.occasionLabel ? String(data.occasionLabel) : "Dịp đặc biệt",
          status: String(data.status || "ACTIVE"),
          expiresAt: String(data.expiresAt || ""),
          selectedItemIds: Array.isArray(data.selectedItemIds) ? data.selectedItemIds : [],
          guestNote: data.guestNote ? String(data.guestNote) : "",
          items: cleanItems,
        });

        if (Array.isArray(data.selectedItemIds) && data.selectedItemIds.length > 0) {
          setSelectedIds(data.selectedItemIds.slice(0, 5));
        }
        if (data.guestNote) {
          setGuestNote(String(data.guestNote));
        }
      } catch {
        if (active) {
          setExpiredOrInvalid(true);
          setErrorMessage("Đường dẫn chọn quà không tồn tại hoặc đã hết hạn.");
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    void loadWishlist();
    return () => {
      active = false;
    };
  }, [token]);

  function toggleSelect(catalogItemId: string) {
    setSubmitError("");
    setSelectedIds((prev) => {
      if (prev.includes(catalogItemId)) {
        return prev.filter((id) => id !== catalogItemId);
      }
      if (prev.length >= 5) {
        setSubmitError("Bạn có thể chọn tối đa 5 món quà yêu thích nhất nhé!");
        return prev;
      }
      return [...prev, catalogItemId];
    });
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (selectedIds.length === 0) {
      setSubmitError("Hãy tích chọn ít nhất 1 món quà bạn yêu thích nhé!");
      return;
    }
    if (!guestConsentAccepted) {
      setSubmitError("Vui lòng tích chọn ô đồng ý gửi lựa chọn món quà và lời nhắn trước khi gửi nhé!");
      return;
    }
    setSubmitting(true);
    setSubmitError("");
    try {
      const res = await fetch(`/api/wishlist/${encodeURIComponent(token)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          selectedItemIds: selectedIds,
          guestNote: guestNote.trim() || undefined,
          guestConsentAccepted: true,
          consentAccepted: true,
          policyVersion: POLICY_VERSION,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(
          data.error?.message || data.message || "Không thể gửi lựa chọn lúc này. Vui lòng thử lại."
        );
      }
      setSubmitted(true);
    } catch (err: any) {
      setSubmitError(err?.message || "Lỗi kết nối khi gửi lựa chọn.");
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) {
    return (
      <main className="min-h-screen bg-[#FAF9F6] text-[#35302C] flex items-center justify-center p-6">
        <div className="w-full max-w-xl rounded-3xl border border-[#EBE7DF] bg-white p-8 shadow-sm space-y-4 animate-pulse">
          <div className="h-5 w-40 rounded bg-[#F5F2EB] mx-auto" />
          <div className="h-8 w-64 rounded bg-[#F5F2EB] mx-auto" />
          <div className="h-48 w-full rounded-2xl bg-[#F5F2EB]" />
          <div className="h-48 w-full rounded-2xl bg-[#F5F2EB]" />
        </div>
      </main>
    );
  }

  if (expiredOrInvalid || !wishlist) {
    return (
      <main className="min-h-screen bg-[#FAF9F6] text-[#35302C] flex flex-col items-center justify-center p-6 gap-6">
        <div
          role="alert"
          className="w-full max-w-md rounded-3xl border border-[#EBE7DF] bg-white p-8 text-center shadow-sm space-y-4"
        >
          <div className="mx-auto inline-flex size-14 items-center justify-center rounded-full bg-[#FDF2EE] text-[#C86D51]">
            <AlertCircle className="size-7" />
          </div>
          <h1 className="font-serif text-xl font-bold text-[#35302C]">
            Đường dẫn chọn quà không tồn tại hoặc đã hết hạn
          </h1>
          <p className="text-sm text-[#7A6E63] leading-relaxed">
            {errorMessage ||
              "Thiệp chọn quà này đã hết thời hạn hiệu lực hoặc đã được thu hồi. Bạn hãy nhắn người gửi tạo lại đường dẫn mới nhé!"}
          </p>
        </div>
        <footer className="text-center text-xs text-[#7A6E63] space-x-2">
          <Link href="/privacy" target="_blank" rel="noopener noreferrer" className="underline hover:text-[#35302C]">
            Chính sách bảo vệ dữ liệu cá nhân
          </Link>
          <span>·</span>
          <Link href="/terms" target="_blank" rel="noopener noreferrer" className="underline hover:text-[#35302C]">
            Điều khoản dịch vụ
          </Link>
          <span>·</span>
          <a
            href="mailto:privacy@memoha.vn?subject=Bao%20cao%20lien%20ket%20Wishlist%20Memoha"
            className="underline hover:text-[#35302C]"
          >
            Báo cáo nội dung hoặc yêu cầu gỡ bỏ
          </a>
        </footer>
      </main>
    );
  }

  if (submitted) {
    return (
      <main className="min-h-screen bg-[#FAF9F6] text-[#35302C] flex flex-col items-center justify-center p-6 gap-6">
        <motion.div
          initial={reduceMotion ? false : { opacity: 0, scale: 0.96 }}
          animate={{ opacity: 1, scale: 1 }}
          className="w-full max-w-lg rounded-3xl border border-[#EBE7DF] bg-white p-8 text-center shadow-md space-y-4"
        >
          <div className="mx-auto inline-flex size-16 items-center justify-center rounded-full bg-[#EBF0EC] text-[#6C896F]">
            <Gift className="size-8" />
          </div>
          <h1 className="font-serif text-2xl font-bold text-[#35302C]">
            Cảm ơn {wishlist.recipientDisplayName}! Lựa chọn của bạn đã được gửi tới{" "}
            {wishlist.senderDisplayName} thành công.
          </h1>
          <p className="text-sm text-[#7A6E63] leading-relaxed">
            Chúc bạn có một dịp {wishlist.occasionLabel || "kỷ niệm"} thật ngọt ngào và ngập tràn niềm vui!
          </p>
          <button
            type="button"
            onClick={() => setSubmitted(false)}
            className="mt-2 inline-flex items-center gap-1.5 rounded-full border border-[#EBE7DF] bg-[#FAF9F6] px-4 py-2 text-xs font-semibold text-[#7A6E63] hover:text-[#35302C] cursor-pointer"
          >
            Xem hoặc đổi lại lựa chọn
          </button>
        </motion.div>
        <footer className="text-center text-xs text-[#7A6E63] space-x-2">
          <Link href="/privacy" target="_blank" rel="noopener noreferrer" className="underline hover:text-[#35302C]">
            Chính sách bảo vệ dữ liệu cá nhân
          </Link>
          <span>·</span>
          <Link href="/terms" target="_blank" rel="noopener noreferrer" className="underline hover:text-[#35302C]">
            Điều khoản dịch vụ
          </Link>
          <span>·</span>
          <a
            href="mailto:privacy@memoha.vn?subject=Bao%20cao%20lien%20ket%20Wishlist%20Memoha"
            className="underline hover:text-[#35302C]"
          >
            Báo cáo nội dung hoặc yêu cầu gỡ bỏ
          </a>
        </footer>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#FAF9F6] text-[#35302C] pb-36">
      <div className="mx-auto max-w-2xl px-4 pt-6 sm:pt-10 space-y-6">
        {/* Top Brand Bar */}
        <header className="flex items-center justify-between border-b border-[#EBE7DF] pb-3 text-xs text-[#7A6E63]">
          <span className="font-bold tracking-widest uppercase text-[#35302C] flex items-center gap-1.5">
            <Sparkles className="size-3.5 text-[#C86D51]" />
            MEMOHA · THIỆP GỢI Ý QUÀ TẶNG
          </span>
          <span>🇻🇳 Tiếng Việt</span>
        </header>

        {/* Greeting Card Hero */}
        <section className="rounded-3xl border border-[#EBE7DF] bg-white p-6 sm:p-8 text-center shadow-2xs space-y-2.5">
          <div className="inline-flex items-center gap-1.5 rounded-full bg-[#FDF2EE] px-3 py-1 text-xs font-semibold text-[#C86D51]">
            <Heart className="size-3.5 fill-[#C86D51]" />
            <span>Dành riêng cho {wishlist.recipientDisplayName}</span>
          </div>
          <h1 className="font-serif text-2xl sm:text-3xl font-bold text-[#35302C]">
            🌸 Chào {wishlist.recipientDisplayName} thân mến,
          </h1>
          <p className="text-sm sm:text-base text-[#7A6E63] leading-relaxed max-w-lg mx-auto">
            <strong className="text-[#35302C]">{wishlist.senderDisplayName}</strong> đang chuẩn bị một bất ngờ nho nhỏ nhân dịp{" "}
            <strong className="text-[#35302C]">{wishlist.occasionLabel || "đặc biệt"}</strong> của bạn! Hãy tích chọn những món quà bạn cảm thấy rung rinh nhất nhé 🎁
          </p>
        </section>

        {/* Gift Cards List (Zero-Price & Zero-Affiliate Link) */}
        <form onSubmit={handleSubmit} className="space-y-5" noValidate>
          <div className="space-y-4">
            {wishlist.items.map((item) => {
              const isSelected = selectedIds.includes(item.catalogItemId);
              return (
                <article
                  key={item.catalogItemId}
                  onClick={() => toggleSelect(item.catalogItemId)}
                  className={`rounded-2xl border overflow-hidden transition-all cursor-pointer ${
                    isSelected
                      ? "border-[#C86D51] bg-[#FDF2EE]/40 ring-2 ring-[#C86D51]/25 shadow-sm"
                      : "border-[#EBE7DF] bg-white hover:border-[#C86D51]/40 shadow-2xs"
                  }`}
                >
                  <div className="sm:flex">
                    <div className="sm:w-48 sm:shrink-0 aspect-[4/3] sm:aspect-square bg-[#F5F2EB] flex items-center justify-center overflow-hidden">
                      {item.imageUrl ? (
                        <img
                          src={item.imageUrl}
                          alt={item.title}
                          loading="lazy"
                          className="size-full object-cover"
                        />
                      ) : (
                        <Gift className="size-10 text-[#C86D51]" />
                      )}
                    </div>

                    <div className="p-4 sm:p-5 flex flex-1 flex-col justify-between space-y-3">
                      <div>
                        <h2 className="font-serif text-base sm:text-lg font-bold text-[#35302C]">
                          {item.title}
                        </h2>
                        {item.description && (
                          <p className="mt-1 text-xs sm:text-sm text-[#7A6E63] leading-relaxed">
                            {item.description}
                          </p>
                        )}
                      </div>

                      <div>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            toggleSelect(item.catalogItemId);
                          }}
                          className={`min-h-[44px] w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs sm:text-sm font-bold transition-all cursor-pointer active:scale-95 ${
                            isSelected
                              ? "bg-[#C86D51] text-white shadow-xs"
                              : "border border-[#EBE7DF] bg-[#FAF9F6] text-[#35302C] hover:bg-[#F5F2EB]"
                          }`}
                        >
                          <Heart
                            className={`size-4 ${isSelected ? "fill-white text-white" : "text-[#C86D51]"}`}
                          />
                          <span>
                            {isSelected ? "Tôi thích món này nhất ✓" : "Tích chọn món này"}
                          </span>
                        </button>
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>

          {/* Guest Note Input */}
          <div className="rounded-2xl border border-[#EBE7DF] bg-white p-4 sm:p-5 space-y-2">
            <label
              htmlFor="wishlist-guest-note"
              className="block text-xs sm:text-sm font-bold text-[#35302C]"
            >
              Ghi chú gửi kèm cho {wishlist.senderDisplayName} (không bắt buộc):
            </label>
            <textarea
              id="wishlist-guest-note"
              rows={3}
              maxLength={500}
              value={guestNote}
              onChange={(e) => setGuestNote(e.target.value)}
              placeholder={`Ví dụ: Mình rất thích mùi hương nhẹ nhàng hoặc tông màu be nhé ^^...`}
              className="w-full rounded-xl border border-[#EBE7DF] bg-[#FAF9F6] p-3 text-sm text-[#35302C] placeholder:text-[#7A6E63]/70 focus:outline-none focus:ring-2 focus:ring-[#C86D51]/30"
            />
          </div>

          {/* Guest Privacy Notice & Mandatory Unchecked Consent Checkbox */}
          <div className="rounded-2xl border border-[#EBE7DF] bg-white p-4 sm:p-5 space-y-3">
            <div className="flex items-start gap-2.5 text-xs text-[#7A6E63] leading-relaxed">
              <ShieldCheck className="size-4 text-[#6C896F] shrink-0 mt-0.5" />
              <p>
                🔒 <strong className="text-[#35302C]">Quyền riêng tư của bạn:</strong> Các món quà bạn tích chọn và lời
                nhắn bên trên được gửi cho <strong className="text-[#35302C]">{wishlist.senderDisplayName}</strong> xem
                trên Memoha để chuẩn bị quà tặng cho bạn. Vì đây là đường dẫn chia sẻ theo mã bí mật, bất kỳ ai đang giữ
                đường dẫn còn hiệu lực cũng có thể xem hoặc cập nhật lựa chọn trên đường dẫn này cho đến khi liên kết tự
                động ngừng truy cập khi hết hạn (<code className="text-[11px]">410 Gone</code>), và dữ liệu sẽ được xóa
                vĩnh viễn khi chủ tài khoản xóa hồ sơ người thân hoặc xóa tài khoản. Vui lòng không nhập mật khẩu, số
                CCCD hoặc thông tin tài khoản ngân hàng vào ô lời nhắn.
              </p>
            </div>

            <label className="flex items-start gap-2.5 cursor-pointer min-h-[44px] pt-1 select-none text-xs sm:text-sm text-[#35302C]">
              <input
                type="checkbox"
                name="guestConsentAccepted"
                required
                checked={guestConsentAccepted}
                onChange={(e) => {
                  setGuestConsentAccepted(e.target.checked);
                  if (e.target.checked) setSubmitError("");
                }}
                className="mt-0.5 size-4 shrink-0 rounded border-[#C86D51] text-[#C86D51] focus:ring-[#C86D51]/30 cursor-pointer"
              />
              <span className="leading-snug font-medium">
                Tôi đồng ý gửi lựa chọn món quà và lời nhắn này cho{" "}
                <strong>{wishlist.senderDisplayName}</strong> thông qua Memoha theo{" "}
                <Link
                  href="/privacy"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-bold text-[#C86D51] underline underline-offset-2 hover:opacity-85"
                >
                  Chính sách bảo vệ dữ liệu cá nhân ↗
                </Link>{" "}
                <em>(Phiên bản {POLICY_VERSION})</em>.
              </span>
            </label>
          </div>

          {submitError && (
            <p
              role="alert"
              className="rounded-xl border border-rose-200 bg-[#FEE2E2] px-4 py-3 text-xs font-semibold text-[#DC2626]"
            >
              {submitError}
            </p>
          )}

          {/* Legal & Report Footer inside page body */}
          <footer className="pt-2 pb-4 text-center text-xs text-[#7A6E63] leading-relaxed">
            <p className="flex items-center justify-center gap-1.5 flex-wrap">
              <BrandMark size={24} decorative />
              <span>
                Thiệp chọn quà bí mật được tạo trên <strong className="text-[#35302C]">Memoha</strong> (ẩn 100% giá tiền)
              </span>
              {" · "}
              <Link
                href="/privacy"
                target="_blank"
                rel="noopener noreferrer"
                className="underline underline-offset-2 hover:text-[#35302C]"
              >
                Chính sách bảo vệ dữ liệu cá nhân
              </Link>
              {" · "}
              <Link
                href="/terms"
                target="_blank"
                rel="noopener noreferrer"
                className="underline underline-offset-2 hover:text-[#35302C]"
              >
                Điều khoản dịch vụ
              </Link>
              {" · "}
              <a
                href="mailto:privacy@memoha.vn?subject=Bao%20cao%20lien%20ket%20Wishlist%20Memoha"
                className="underline underline-offset-2 hover:text-[#35302C]"
              >
                Báo cáo nội dung hoặc yêu cầu gỡ bỏ
              </a>
            </p>
          </footer>

          {/* Sticky Bottom CTA */}
          <div className="fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur border-t border-[#EBE7DF] p-4">
            <div className="mx-auto max-w-2xl flex items-center justify-between gap-3">
              <div className="text-xs text-[#7A6E63]">
                Đã chọn:{" "}
                <strong className="text-[#C86D51]">{selectedIds.length}/5</strong> món quà
              </div>
              <button
                type="submit"
                disabled={submitting || selectedIds.length === 0 || !guestConsentAccepted}
                className="min-h-[48px] flex-1 sm:flex-initial inline-flex items-center justify-center gap-2 rounded-xl bg-[#6C896F] px-6 py-3 text-sm font-bold text-white shadow-sm hover:opacity-95 disabled:opacity-50 transition-all cursor-pointer active:scale-95"
              >
                <Send className="size-4" />
                <span>
                  {submitting
                    ? "Đang gửi lựa chọn..."
                    : `💌 Gửi lựa chọn bí mật cho ${wishlist.senderDisplayName}`}
                </span>
              </button>
            </div>
          </div>
        </form>
      </div>
    </main>
  );
}
