"use client";

import React, { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { PlugZap, ShieldCheck, AlertTriangle, Eye, EyeOff, Loader2, Check, RefreshCw, X, ExternalLink } from "lucide-react";

export interface AccessTradeSettings {
  providerCode: "ACCESSTRADE";
  configured: boolean;
  apiKeyMasked: string | null;
  publisherId: string | null;
  utmSource: string;
  utmMedium: string;
  utmCampaign: string;
  campaignMapping: Record<string, string>;
  campaigns: Array<{ id: string; name: string; merchant: string; status: number; approval: string }>;
  isActive: boolean;
  lastVerifiedAt: string | null;
  updatedAt: string | null;
}

interface AccessTradeConfigModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSaved: () => void;
  showToast: (msg: string, tone?: "success" | "error") => void;
}

export function AccessTradeConfigModal({
  isOpen,
  onClose,
  onSaved,
  showToast,
}: AccessTradeConfigModalProps) {
  const [settings, setSettings] = useState<AccessTradeSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [verifyNotice, setVerifyNotice] = useState<string | null>(null);

  // Form states
  const [apiKey, setApiKey] = useState("");
  const [showApiKey, setShowApiKey] = useState(false);
  const [publisherId, setPublisherId] = useState("");
  const [utmSource, setUtmSource] = useState("memoha");
  const [utmMedium, setUtmMedium] = useState("crm_gift_catalog");
  const [utmCampaign, setUtmCampaign] = useState("gift_recommendation");
  const [isActive, setIsActive] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;
    setLoading(true);
    setError(null);
    setVerifyNotice(null);

    fetch("/api/admin/accesstrade/settings")
      .then((res) => {
        if (!res.ok) throw new Error("Không thể tải cấu hình AccessTrade.");
        return res.json();
      })
      .then((data: AccessTradeSettings) => {
        if (cancelled) return;
        setSettings(data);
        setPublisherId(data.publisherId || "");
        setUtmSource(data.utmSource || "memoha");
        setUtmMedium(data.utmMedium || "crm_gift_catalog");
        setUtmCampaign(data.utmCampaign || "gift_recommendation");
        setIsActive(data.isActive ?? false);
        setApiKey("");
      })
      .catch((err: any) => {
        if (!cancelled) setError(err.message || "Lỗi tải cấu hình.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [isOpen]);

  async function handleVerify() {
    setVerifying(true);
    setError(null);
    setVerifyNotice(null);
    try {
      const res = await fetch("/api/admin/accesstrade/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ apiKey: apiKey.trim() || undefined }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.message || "Kiểm tra kết nối thất bại.");

      setVerifyNotice(`✅ Đã kết nối thành công! Đồng bộ ${data.count || 0} chiến dịch từ AccessTrade.`);
      // Reload settings to refresh campaigns cache
      const updatedRes = await fetch("/api/admin/accesstrade/settings");
      if (updatedRes.ok) {
        const updated = await updatedRes.json();
        setSettings(updated);
        setIsActive(updated.isActive);
      }
      showToast(`Đã đồng bộ ${data.count || 0} chiến dịch sàn TMĐT thành công!`, "success");
    } catch (err: any) {
      setError(err.message || "Không thể xác minh API Key với AccessTrade.");
      showToast(err.message || "Xác minh thất bại", "error");
    } finally {
      setVerifying(false);
    }
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const payload: any = {
        publisherId: publisherId.trim() || null,
        utmSource: utmSource.trim() || "memoha",
        utmMedium: utmMedium.trim() || "crm_gift_catalog",
        utmCampaign: utmCampaign.trim() || "gift_recommendation",
        isActive,
      };
      if (apiKey.trim()) {
        payload.apiKey = apiKey.trim();
      }

      const res = await fetch("/api/admin/accesstrade/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.message || "Không thể lưu cấu hình.");

      setSettings(data);
      showToast("Đã lưu cấu hình AccessTrade thành công!", "success");
      onSaved();
      onClose();
    } catch (err: any) {
      setError(err.message || "Lỗi lưu cấu hình AccessTrade.");
      showToast(err.message || "Lỗi lưu cấu hình", "error");
    } finally {
      setSaving(false);
    }
  }

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs animate-in fade-in duration-200"
      onClick={onClose}
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: 12 }}
        transition={{ duration: 0.2 }}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-xl bg-white rounded-3xl p-6 sm:p-7 shadow-2xl border border-stone-200 relative overflow-hidden max-h-[90vh] flex flex-col"
      >
        {/* Header */}
        <div className="flex items-start justify-between pb-4 border-b border-stone-200/80 shrink-0">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="p-1.5 rounded-lg bg-emerald-100 text-emerald-800">
                <PlugZap size={18} />
              </span>
              <h2 className="text-lg font-bold uppercase tracking-wide text-stone-900">
                CẤU HÌNH ACCESSTRADE API
              </h2>
            </div>
            <p className="text-xs text-stone-600">
              Tự động hóa tiếp thị liên kết và sinh link hoa hồng cho Memoha
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="size-8 rounded-full bg-stone-100 text-stone-500 hover:text-stone-800 hover:bg-stone-200 grid place-items-center transition-colors cursor-pointer"
            title="Đóng"
          >
            <X size={16} />
          </button>
        </div>

        {/* Scrollable Form Body */}
        {loading ? (
          <div className="py-12 flex flex-col items-center justify-center gap-3 text-stone-500 text-sm">
            <Loader2 size={24} className="animate-spin text-[#6C896F]" />
            <span>Đang tải cấu hình kết nối...</span>
          </div>
        ) : (
          <form id="accesstrade-config-form" onSubmit={handleSave} className="flex-1 overflow-y-auto py-4 space-y-4 pr-1 text-xs text-stone-700">
            {error && (
              <div role="alert" className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-700 flex items-center gap-2">
                <AlertTriangle size={15} className="shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {verifyNotice && (
              <div role="status" className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-xs text-emerald-800 flex items-center gap-2">
                <ShieldCheck size={15} className="shrink-0 text-emerald-600" />
                <span>{verifyNotice}</span>
              </div>
            )}

            {/* 1. Access Key */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="font-semibold text-stone-800">
                  Access Key (API Token) <span className="text-rose-500">*</span>
                </label>
                {settings?.configured && (
                  <span className="text-[11px] text-emerald-700 font-medium inline-flex items-center gap-1">
                    <span className="size-1.5 rounded-full bg-emerald-500" />
                    Đã lưu: {settings.apiKeyMasked}
                  </span>
                )}
              </div>
              <div className="relative">
                <input
                  type={showApiKey ? "text" : "password"}
                  value={apiKey}
                  onChange={(e) => setApiKey(e.target.value)}
                  placeholder={settings?.apiKeyMasked ? `Để trống nếu giữ nguyên (${settings.apiKeyMasked})` : "Nhập Access Key từ dashboard AccessTrade..."}
                  className="w-full h-10 px-3.5 pr-10 text-xs bg-stone-50/50 border border-stone-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#6C896F]/30 focus:border-[#6C896F] text-stone-800"
                />
                <button
                  type="button"
                  onClick={() => setShowApiKey(!showApiKey)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-700 cursor-pointer"
                  title={showApiKey ? "Ẩn khóa" : "Hiện khóa"}
                >
                  {showApiKey ? <EyeOff size={15} /> : <Eye size={15} />}
                </button>
              </div>
              <p className="mt-1 text-[11px] text-stone-500 leading-tight">
                🔒 Đang bảo mật bởi Zero-Log Policy. Khóa thô không bao giờ hiển thị trên trình duyệt.
              </p>
            </div>

            {/* 2. Publisher ID */}
            <div>
              <label className="font-semibold text-stone-800 block mb-1.5">
                Publisher ID (Mã đối tác tiếp thị)
              </label>
              <input
                type="text"
                value={publisherId}
                onChange={(e) => setPublisherId(e.target.value)}
                placeholder="Ví dụ: pub_memoha_official_vn"
                className="w-full h-10 px-3.5 text-xs bg-stone-50/50 border border-stone-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#6C896F]/30 focus:border-[#6C896F] text-stone-800"
              />
              <p className="mt-1 text-[11px] text-stone-500">
                Dùng để đối soát doanh thu hoa hồng trên bảng điều khiển AccessTrade.
              </p>
            </div>

            {/* 3. UTM Parameters */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <div>
                <label className="font-semibold text-stone-800 block mb-1">
                  UTM Source
                </label>
                <input
                  type="text"
                  value={utmSource}
                  onChange={(e) => setUtmSource(e.target.value)}
                  className="w-full h-9 px-3 text-xs bg-stone-50/50 border border-stone-200 rounded-xl"
                />
              </div>
              <div>
                <label className="font-semibold text-stone-800 block mb-1">
                  UTM Medium
                </label>
                <input
                  type="text"
                  value={utmMedium}
                  onChange={(e) => setUtmMedium(e.target.value)}
                  className="w-full h-9 px-3 text-xs bg-stone-50/50 border border-stone-200 rounded-xl"
                />
              </div>
              <div>
                <label className="font-semibold text-stone-800 block mb-1">
                  UTM Campaign
                </label>
                <input
                  type="text"
                  value={utmCampaign}
                  onChange={(e) => setUtmCampaign(e.target.value)}
                  className="w-full h-9 px-3 text-xs bg-stone-50/50 border border-stone-200 rounded-xl"
                />
              </div>
            </div>

            {/* 4. Active Toggle & Verification */}
            <div className="p-3.5 bg-stone-50 rounded-2xl border border-stone-200/80 space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <span className="font-bold text-stone-800 text-xs block">
                    Kích hoạt tiếp thị liên kết (Affiliate Active)
                  </span>
                  <span className="text-[11px] text-stone-500">
                    Bật để tự động sinh link affiliate khi người dùng bấm vào xem nơi bán.
                  </span>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={isActive}
                  onClick={() => setIsActive(!isActive)}
                  className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                    isActive ? "bg-[#6C896F]" : "bg-stone-300"
                  }`}
                >
                  <span
                    className={`pointer-events-none inline-block size-5 transform rounded-full bg-white shadow-sm ring-0 transition duration-200 ease-in-out ${
                      isActive ? "translate-x-5" : "translate-x-0"
                    }`}
                  />
                </button>
              </div>

              <div className="pt-2 border-t border-stone-200 flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={handleVerify}
                  disabled={verifying}
                  className="px-3.5 py-1.5 rounded-xl border border-stone-300 bg-white hover:bg-stone-100 text-stone-800 text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
                >
                  {verifying ? (
                    <>
                      <Loader2 size={13} className="animate-spin text-[#6C896F]" />
                      <span>Đang kiểm tra...</span>
                    </>
                  ) : (
                    <>
                      <RefreshCw size={13} />
                      <span>Kiểm tra kết nối & Đồng bộ Campaigns</span>
                    </>
                  )}
                </button>

                <span className="text-[11px] text-stone-500">
                  {settings?.lastVerifiedAt
                    ? `Kiểm tra lần cuối: ${new Date(settings.lastVerifiedAt).toLocaleString("vi-VN")}`
                    : "Chưa kiểm tra"}
                </span>
              </div>

              {/* Verified campaigns pills */}
              {settings?.campaigns && settings.campaigns.length > 0 && (
                <div className="mt-2 pt-2 border-t border-stone-200">
                  <span className="text-[11px] font-semibold text-stone-700 block mb-1.5">
                    Chiến dịch sàn TMĐT sẵn sàng ({settings.campaigns.length}):
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {settings.campaigns.slice(0, 10).map((c) => (
                      <span
                        key={c.id}
                        className="px-2 py-0.5 rounded-md bg-white border border-stone-200 text-[10px] text-stone-700 inline-flex items-center gap-1 shadow-2xs"
                      >
                        <span className="size-1.5 rounded-full bg-emerald-500" />
                        <strong className="font-semibold">{c.merchant || c.name}</strong>
                      </span>
                    ))}
                    {settings.campaigns.length > 10 && (
                      <span className="px-2 py-0.5 rounded-md bg-stone-100 text-[10px] text-stone-600">
                        +{settings.campaigns.length - 10} khác
                      </span>
                    )}
                  </div>
                </div>
              )}
            </div>
          </form>
        )}

        {/* Footer */}
        <div className="pt-3 border-t border-stone-200/80 flex items-center justify-end gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            className="px-4 py-2 rounded-xl text-xs font-medium text-stone-600 hover:bg-stone-100 border border-stone-200 transition-colors cursor-pointer"
          >
            Hủy bỏ (Esc)
          </button>
          <button
            type="submit"
            form="accesstrade-config-form"
            disabled={saving || loading}
            className="px-5 py-2 rounded-xl text-xs font-bold bg-[#6C896F] hover:bg-[#5B755E] text-white shadow-xs transition-all flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            {saving ? (
              <>
                <Loader2 size={13} className="animate-spin" />
                <span>Đang lưu...</span>
              </>
            ) : (
              <>
                <Check size={14} />
                <span>Lưu cấu hình</span>
              </>
            )}
          </button>
        </div>
      </motion.div>
    </div>
  );
}
