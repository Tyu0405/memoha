import type { GiftStatus, UserGift } from "../gifts/types.ts";

// BR-AVATAR-01: Quy tắc sinh Avatar ký tự viết tắt (v1.5: 1 từ lấy 1 chữ đầu, >=2 từ lấy chữ đầu từ đầu và cuối)
export function getInitials(fullName: string): string {
  if (!fullName) return "";
  const words = fullName.trim().split(/\s+/).filter(Boolean);
  if (words.length >= 2) {
    const firstWord = words[0];
    const lastWord = words[words.length - 1];
    return (firstWord.charAt(0) + lastWord.charAt(0)).toUpperCase();
  }
  if (words.length === 1) {
    return words[0].charAt(0).toUpperCase();
  }
  return "";
}

// BR-TIME-01 & BR-NAME-01: Lời chào và tên người dùng
export function getGreeting(date: Date, name?: string | null): { timeGreeting: string; name: string | null } {
  const vnHourStr = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Ho_Chi_Minh",
    hour: "numeric",
    hourCycle: "h23",
  }).format(date);
  const hours = parseInt(vnHourStr, 10);
  let timeGreeting = "Chào buổi tối";
  if (hours >= 4 && hours < 11) {
    timeGreeting = "Chào buổi sáng";
  } else if (hours >= 11 && hours < 14) {
    timeGreeting = "Chào buổi trưa";
  } else if (hours >= 14 && hours < 18) {
    timeGreeting = "Chào buổi chiều";
  } else {
    timeGreeting = "Chào buổi tối";
  }
  const trimmedName = name?.trim() || null;
  return { timeGreeting, name: trimmedName };
}

// Format full date in Vietnamese: e.g. "Chủ Nhật, 1 tháng 11, 2026"
export function formatVietnameseDate(date: Date): string {
  const dayNames = ["Chủ Nhật", "Thứ Hai", "Thứ Ba", "Thứ Tư", "Thứ Năm", "Thứ Sáu", "Thứ Bảy"];
  const dayName = dayNames[date.getDay()];
  const day = date.getDate();
  const month = date.getMonth() + 1;
  const year = date.getFullYear();
  return `${dayName}, ${day} tháng ${month}, ${year}`;
}

// BR-EVENT-01: Tính khoảng cách ngày lịch theo Asia/Ho_Chi_Minh
export function computeDaysLeft(occurrenceDateStr: string, now: Date): number {
  const [yOcc, mOcc, dOcc] = occurrenceDateStr.split("-").map(Number);
  const nowVnStr = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Ho_Chi_Minh" }).format(now);
  const [yNow, mNow, dNow] = nowVnStr.split("-").map(Number);
  return Math.max(0, Math.round((Date.UTC(yOcc, mOcc - 1, dOcc) - Date.UTC(yNow, mNow - 1, dNow)) / 86400000));
}

// BR-GIFT-LINK-01: Thứ tự ưu tiên GIVEN > READY > ORDERED > IDEA
export function getGiftBadgeForEvent(eventId: string, gifts: (UserGift & { eventId?: string | null })[]) {
  const linked = gifts.filter(g => g.eventId?.toLowerCase() === eventId.toLowerCase() || g.eventIds?.some(id => id.toLowerCase() === eventId.toLowerCase()));
  if (linked.length === 0) {
    return {
      label: "Chưa liên kết quà",
      className: "bg-white text-stone-700 border-transparent",
      status: undefined,
    };
  }
  if (linked.some(g => g.status === "GIVEN")) {
    return {
      label: "Đã tặng quà",
      className: "bg-white text-orange-800 border-orange-200",
      status: "GIVEN" as GiftStatus,
    };
  }
  if (linked.some(g => g.status === "READY")) {
    return {
      label: "Quà đã sẵn sàng",
      className: "bg-white text-orange-700 border-orange-200",
      status: "READY" as GiftStatus,
    };
  }
  if (linked.some(g => g.status === "ORDERED")) {
    return {
      label: "Đã đặt quà",
      className: "bg-white text-stone-700 border-stone-200",
      status: "ORDERED" as GiftStatus,
    };
  }
  if (linked.some(g => g.status === "IDEA")) {
    return {
      label: "Có ý tưởng quà",
      className: "bg-white text-amber-800 border-amber-200",
      status: "IDEA" as GiftStatus,
    };
  }
  return {
    label: "Chưa liên kết quà",
    className: "bg-white text-stone-700 border-transparent",
    status: undefined,
  };
}
