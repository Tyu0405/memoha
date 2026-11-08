import type {
  GreetingContextChip,
  GreetingSuggestion,
  GreetingTone,
} from "./types.ts";

export interface PronounInferenceInput {
  fullName: string;
  nickname?: string | null;
  relationshipGroup?: string | null;
  senderPronoun?: string | null;
  receiverPronoun?: string | null;
  customPronouns?: {
    senderPronoun?: string;
    receiverPronoun?: string;
  } | null;
}

export interface PronounInferenceResult {
  senderPronoun: string;
  receiverPronoun: string;
  defaultTone: GreetingTone;
}

const VALID_TONES = new Set<GreetingTone>(["WARM", "FORMAL", "HUMOROUS"]);

export function isValidGreetingTone(value: unknown): value is GreetingTone {
  return typeof value === "string" && VALID_TONES.has(value as GreetingTone);
}

function hasWord(haystack: string, words: string[]): boolean {
  const norm = haystack.toLowerCase().normalize("NFC");
  return words.some((w) => {
    const target = w.toLowerCase().normalize("NFC");
    const regex = new RegExp(`(^|[\\s,./()\\-_])${target}($|[\\s,./()\\-_])`, "i");
    return regex.test(norm) || norm === target;
  });
}

/**
 * Bảng Suy luận Đại từ Xưng hô Tự động (Pronoun Inference Matrix — EC-1.1)
 */
export function inferPronouns(input: PronounInferenceInput): PronounInferenceResult {
  const customSender = input.customPronouns?.senderPronoun?.trim();
  const customReceiver = input.customPronouns?.receiverPronoun?.trim();
  const dbSender = input.senderPronoun?.trim();
  const dbReceiver = input.receiverPronoun?.trim();

  const combined = [input.fullName, input.nickname, input.relationshipGroup]
    .filter(Boolean)
    .join(" ")
    .normalize("NFC");

  let inferredSender = "Mình";
  let inferredReceiver = "Bạn";
  let defaultTone: GreetingTone = "WARM";

  if (hasWord(combined, ["mẹ", "má", "u", "bầm", "mẫu thân"])) {
    inferredSender = "Con";
    inferredReceiver = "Mẹ";
    defaultTone = "WARM";
  } else if (hasWord(combined, ["bố", "ba", "cha", "tía", "phụ thân"])) {
    inferredSender = "Con";
    inferredReceiver = hasWord(combined, ["ba"]) && !hasWord(combined, ["bố"]) ? "Ba" : "Bố";
    defaultTone = "WARM";
  } else if (hasWord(combined, ["bà nội", "bà ngoại", "bà"])) {
    inferredSender = "Cháu";
    inferredReceiver = "Bà";
    defaultTone = "FORMAL";
  } else if (hasWord(combined, ["ông nội", "ông ngoại", "ông"])) {
    inferredSender = "Cháu";
    inferredReceiver = "Ông";
    defaultTone = "FORMAL";
  } else if (
    hasWord(combined, ["người thương", "vợ", "bạn gái", "người yêu", "bồ", "em yêu"])
  ) {
    inferredSender = "Anh";
    inferredReceiver = "Em";
    defaultTone = "WARM";
  } else if (hasWord(combined, ["chồng", "bạn trai", "anh yêu"])) {
    inferredSender = "Em";
    inferredReceiver = "Anh";
    defaultTone = "WARM";
  } else if (
    hasWord(combined, ["sếp", "cấp trên", "đối tác", "khách hàng", "giám đốc", "trưởng phòng"])
  ) {
    inferredSender = hasWord(combined, ["đối tác", "khách hàng"]) ? "Tôi" : "Em";
    inferredReceiver = hasWord(combined, ["đối tác", "khách hàng"]) ? "Quý đối tác" : "Anh/Chị";
    defaultTone = "FORMAL";
  } else if (hasWord(combined, ["thầy", "cô", "giáo viên", "mentor", "giảng viên"])) {
    inferredSender = "Em";
    inferredReceiver = hasWord(combined, ["cô"]) && !hasWord(combined, ["thầy"])
      ? "Cô"
      : hasWord(combined, ["thầy"]) && !hasWord(combined, ["cô"])
      ? "Thầy"
      : "Thầy/Cô";
    defaultTone = "FORMAL";
  } else if (hasWord(combined, ["bạn thân", "bạn bè", "đồng nghiệp", "tri kỷ"])) {
    inferredSender = "Mình";
    inferredReceiver = "Bạn";
    defaultTone = hasWord(combined, ["bạn thân"]) ? "HUMOROUS" : "WARM";
  } else if (hasWord(combined, ["anh trai", "chị gái", "em gái", "em trai", "gia đình"])) {
    if (hasWord(combined, ["chị"])) {
      inferredSender = "Em";
      inferredReceiver = "Chị";
    } else if (hasWord(combined, ["anh"])) {
      inferredSender = "Em";
      inferredReceiver = "Anh";
    } else if (hasWord(combined, ["em"])) {
      inferredSender = "Anh/Chị";
      inferredReceiver = "Em";
    } else {
      inferredSender = "Con";
      inferredReceiver = "Gia đình";
    }
    defaultTone = "WARM";
  }

  return {
    senderPronoun: customSender || dbSender || inferredSender,
    receiverPronoun: customReceiver || dbReceiver || inferredReceiver,
    defaultTone,
  };
}

export function formatClosenessLabel(score: number): string {
  const bounded = Math.max(1, Math.min(5, Math.round(score || 3)));
  if (bounded >= 5) return "Rất thân thiết (5/5)";
  if (bounded === 4) return "Thân thiết (4/5)";
  if (bounded === 3) return "Gắn kết (3/5)";
  if (bounded === 2) return "Xã giao (2/5)";
  return "Mới quen (1/5)";
}

/**
 * Loại bỏ hoàn toàn mọi placeholder sót lại như [Tên], {Dịp}, {{...}} và đảm bảo độ dài 50..600 ký tự (BR-1.3)
 */
export function sanitizeGreetingContent(
  rawText: string,
  fallbackReceiver: string,
  fallbackOccasion: string
): string {
  let cleaned = rawText
    .replace(/\{\{[^}]*\}\}/g, fallbackReceiver)
    .replace(/\{[^}]*\}/g, fallbackOccasion)
    .replace(/\[[^\]]*\]/g, fallbackReceiver)
    .replace(/\s+/g, " ")
    .trim();

  // If too short (< 50 chars), expand naturally
  if (cleaned.length < 50) {
    cleaned = `${cleaned} Kính chúc ${fallbackReceiver} luôn ngập tràn niềm vui, sức khỏe dồi dào và bình an trong cuộc sống!`;
  }

  // If too long (> 600 chars), truncate cleanly at sentence boundary
  if (cleaned.length > 600) {
    const cut = cleaned.slice(0, 595);
    const lastPunct = Math.max(cut.lastIndexOf("."), cut.lastIndexOf("!"), cut.lastIndexOf("?"));
    cleaned = (lastPunct > 100 ? cut.slice(0, lastPunct + 1) : cut).trim() + " Chúc mừng!";
  }

  return cleaned;
}

export function buildContextChips(input: {
  senderPronoun: string;
  receiverPronoun: string;
  closenessScore: number;
  latestInteraction?: { interactionId?: string; note: string } | null;
  latestInteractionNote?: string | null;
  latestInteractionId?: string | null;
  hobbies: string[];
  customContext?: string | null;
  disabledChipTypes?: Array<"PRONOUN" | "CLOSENESS" | "INTERACTION" | "HOBBY">;
  disabledTypes?: Array<"PRONOUN" | "CLOSENESS" | "INTERACTION" | "HOBBY">;
}): GreetingContextChip[] {
  const disabled = new Set([...(input.disabledChipTypes ?? []), ...(input.disabledTypes ?? [])]);
  const chips: GreetingContextChip[] = [
    {
      id: "chip-pronoun",
      type: "PRONOUN",
      label: "Xưng hô",
      value: `${input.senderPronoun} - ${input.receiverPronoun}`,
      active: !disabled.has("PRONOUN"),
    },
    {
      id: "chip-closeness",
      type: "CLOSENESS",
      label: "Mức độ",
      value: formatClosenessLabel(input.closenessScore),
      active: !disabled.has("CLOSENESS"),
    },
  ];

  const note = input.latestInteraction?.note?.trim() || input.latestInteractionNote?.trim();
  const interId = input.latestInteraction?.interactionId || input.latestInteractionId;
  if (note && note.length > 0) {
    chips.push({
      id: "chip-interaction",
      type: "INTERACTION",
      label: "Kỷ niệm",
      value: note.slice(0, 80),
      sourceInteractionId: interId || undefined,
      active: !disabled.has("INTERACTION"),
    });
  }

  if (input.hobbies.length > 0) {
    chips.push({
      id: "chip-hobby",
      type: "HOBBY",
      label: "Sở thích",
      value: input.hobbies.slice(0, 4).join(", "),
      active: !disabled.has("HOBBY"),
    });
  }

  if (input.customContext && input.customContext.trim().length > 0) {
    chips.push({
      id: "chip-custom",
      type: "CUSTOM",
      label: "Ghi chú riêng",
      value: input.customContext.trim().slice(0, 80),
      active: true,
    });
  }

  return chips;
}

export interface DeterministicGreetingInput {
  fullName: string;
  nickname?: string | null;
  relationshipGroup?: string | null;
  senderPronoun: string;
  receiverPronoun: string;
  closenessScore: number;
  occasion: string;
  tone: GreetingTone;
  customContext?: string | null;
  latestInteractionNote?: string | null;
  hobbies: string[];
  disabledChipTypes?: Array<"PRONOUN" | "CLOSENESS" | "INTERACTION" | "HOBBY">;
}

/**
 * Deterministic Curated Greeting Engine (EC-1.2)
 * Tạo 3 biến thể lời chúc sắc nét, bảo đảm 0% placeholder và độ dài 50..600 ký tự
 */
export function generateDeterministicGreetings(
  input: DeterministicGreetingInput
): GreetingSuggestion[] {
  const disabled = new Set(input.disabledChipTypes ?? []);
  const sender = input.senderPronoun;
  const receiver = input.receiverPronoun;
  const senderLower = sender.toLowerCase();
  const displayName = input.nickname?.trim() || input.fullName.trim() || receiver;
  const occasion = input.occasion?.trim() || "dịp đặc biệt";

  const useInteraction = !disabled.has("INTERACTION") && Boolean(input.latestInteractionNote?.trim());
  const useHobby = !disabled.has("HOBBY") && input.hobbies.length > 0;
  const memorySnippet = useInteraction ? input.latestInteractionNote!.trim().replace(/[.!?]+$/, "") : "";
  const hobbyText = useHobby ? input.hobbies.slice(0, 2).join(" và ") : "";
  const customSnippet = input.customContext?.trim() ? input.customContext.trim().replace(/[.!?]+$/, "") : "";

  let v1 = "";
  let v2 = "";
  let v3 = "";
  let r1 = `Xưng hô ${sender} - ${receiver} chuẩn mực`;
  let r2 = `Xưng hô ${sender} - ${receiver} & Văn phong ${
    input.tone === "FORMAL" ? "trang trọng" : input.tone === "HUMOROUS" ? "dí dỏm" : "ấm áp"
  }`;
  let r3 = `Cá nhân hóa cho ${displayName} nhân dịp ${occasion}`;

  if (input.tone === "FORMAL") {
    const memoryClause = memorySnippet
      ? ` Nhớ lại dịp ${memorySnippet}, ${senderLower} rất trân trọng sự đồng hành và chia sẻ quý báu từ ${receiver}.`
      : ` ${sender} luôn trân trọng những giá trị tốt đẹp và sự đồng hành quý báu của ${receiver} trong suốt thời gian qua.`;
    const hobbyClause = hobbyText
      ? ` Chúc ${receiver} luôn có những phút giây thư thái bên niềm vui ${hobbyText} và gặt hái thêm nhiều thành tựu mới.`
      : ` Chúc ${receiver} luôn dồi dào sức khỏe, vạn sự hanh thông và gặt hái nhiều thành công rực rỡ.`;
    const customClause = customSnippet ? ` Đặc biệt, xin chúc mừng ${receiver} nhân dịp ${customSnippet}.` : "";

    v1 = `Nhân dịp ${occasion}, ${senderLower} xin gửi tới ${receiver} (${displayName}) lời chúc sức khỏe, bình an và thịnh vượng.${memoryClause}${customClause}${hobbyClause}`;
    v2 = `Kính chúc ${receiver} ${displayName} một dịp ${occasion} thật nhiều niềm vui, sức khỏe dồi dào và luôn giữ vững nguồn năng lượng tích cực. ${sender} rất trân quý mối quan hệ tốt đẹp cùng ${receiver}!`;
    v3 = `Mừng dịp ${occasion}, ${senderLower} kính chúc ${receiver} mọi điều thuận lợi, công việc hanh thông và gia đình luôn ngập tràn hạnh phúc.${
      hobbyText ? ` Mong ${receiver} luôn dành được thời gian tận hưởng đam mê ${hobbyText} mỗi tuần!` : ""
    }`;
  } else if (input.tone === "HUMOROUS") {
    const memoryClause = memorySnippet
      ? ` Nhớ vụ "${memorySnippet}" mà ${senderLower} vẫn còn vui mãi, hẹn sớm làm tập tiếp theo hoành tráng hơn nhé!`
      : ` Cảm ơn ${receiver} vì lúc nào cũng mang lại tiếng cười và năng lượng siêu tích cực cho ${senderLower}!`;
    const hobbyClause = hobbyText
      ? ` Chúc ${receiver} tha hồ tận hưởng đam mê ${hobbyText} mà ví tiền vẫn luôn rủng rỉnh!`
      : ` Chúc ${receiver} tiền vào như nước, deadline tự động tránh xa và ngày nào cũng tươi hết nấc!`;
    const customClause = customSnippet ? ` Chúc mừng luôn cột mốc "${customSnippet}" quá đỉnh nha!` : "";

    v1 = `Chúc mừng ${occasion} nhé ${displayName} ơi!${memoryClause}${customClause}${hobbyClause}`;
    v2 = `Nhân dịp ${occasion}, ${senderLower} chúc ${receiver} trẻ mãi không già, ăn ngon mặc đẹp, mọi kế hoạch đều suôn sẻ và luôn là người đồng hành tuyệt vời nhất của ${senderLower}!`;
    v3 = `Happy ${occasion} ${receiver} ${displayName}! Chúc ${receiver} bước sang chặng mới rực rỡ gấp bội,${
      hobbyText ? ` có thật nhiều thời gian cho ${hobbyText},` : ""
    } bớt lo âu và sớm lên lịch hẹn hò ăn mừng cùng ${senderLower} nhé!`;
  } else {
    // WARM (Default)
    const memoryClause = memorySnippet
      ? ` Nhớ lại kỷ niệm "${memorySnippet}" cùng ${receiver}, ${senderLower} luôn trân quý những khoảnh khắc ấm áp và bình yên bên nhau.`
      : ` ${sender} luôn biết ơn và trân trọng từng khoảnh khắc gắn kết ấm áp bên ${receiver}.`;
    const hobbyClause = hobbyText
      ? ` Chúc ${receiver} mỗi ngày đều thảnh thơi tận hưởng niềm vui với ${hobbyText} mà ${receiver} yêu thích!`
      : ` Chúc ${receiver} mỗi ngày đều ngập tràn tiếng cười, bình an và trọn vẹn yêu thương!`;
    const customClause = customSnippet ? ` ${sender} cũng thật vui khi nhớ tới ${customSnippet}.` : "";

    v1 = `Nhân dịp ${occasion}, ${senderLower} chúc ${receiver} luôn dồi dào sức khỏe, bình an và rạng rỡ niềm vui.${memoryClause}${customClause}${hobbyClause}`;
    v2 = `Chúc mừng ${occasion} ${displayName} thương quý! ${sender} chúc ${receiver} thật nhiều sức khỏe, nụ cười luôn nở trên môi và lúc nào cũng ngập tràn hạnh phúc. ${sender} luôn yêu quý và trân trọng ${receiver} thật nhiều!`;
    v3 = `Mừng ${occasion}, ${senderLower} gửi ngàn lời chúc tốt đẹp nhất tới ${receiver} ${displayName}.${
      hobbyText
        ? ` Mong ${receiver} lúc nào cũng tràn đầy cảm hứng bên ${hobbyText} và`
        : " Mong mỗi ngày của " + receiver + " đều"
    } thật bình yên, ấm áp. Hẹn sớm gặp ${receiver} nhé!`;
  }

  if (useInteraction && useHobby) {
    r1 = `Kết nối kỷ niệm ${memorySnippet.slice(0, 36)} & Sở thích ${hobbyText}`;
  } else if (useInteraction) {
    r1 = `Gợi nhắc kỷ niệm ${memorySnippet.slice(0, 42)}`;
  } else if (useHobby) {
    r1 = `Kết nối sở thích ${hobbyText}`;
  }

  if (useHobby) {
    r3 = `Nhắc khéo sở thích ${hobbyText}`;
  }

  const styleLabels: Record<GreetingTone, [string, string, string]> = {
    WARM: ["Sâu lắng & Kỷ niệm", "Ngắn gọn & Tinh tế", "Trẻ trung & Gần gũi"],
    FORMAL: ["Trang trọng & Chuẩn mực", "Ngắn gọn & Lịch thiệp", "Chân thành & Tinh tế"],
    HUMOROUS: ["Dí dỏm & Kỷ niệm", "Ngắn gọn & Vui tươi", "Trẻ trung & Bắt nhịp"],
  };

  return [
    {
      id: "var-1",
      tone: input.tone,
      styleLabel: styleLabels[input.tone][0],
      content: sanitizeGreetingContent(v1, receiver, occasion),
      matchScore: 98,
      highlightReason: r1,
    },
    {
      id: "var-2",
      tone: input.tone,
      styleLabel: styleLabels[input.tone][1],
      content: sanitizeGreetingContent(v2, receiver, occasion),
      matchScore: 94,
      highlightReason: r2,
    },
    {
      id: "var-3",
      tone: input.tone,
      styleLabel: styleLabels[input.tone][2],
      content: sanitizeGreetingContent(v3, receiver, occasion),
      matchScore: 91,
      highlightReason: r3,
    },
  ];
}

/**
 * Sinh nhanh 1 câu chúc mẫu ngắn gọn cho STAGE_1D trên GiftEscalationBanner
 */
export function buildQuickGreetingSnippet(input: {
  fullName: string;
  nickname?: string | null;
  relationshipGroup?: string | null;
  senderPronoun?: string | null;
  receiverPronoun?: string | null;
  occasion: string;
}): string {
  const pronouns = inferPronouns({
    fullName: input.fullName,
    nickname: input.nickname,
    relationshipGroup: input.relationshipGroup,
    senderPronoun: input.senderPronoun,
    receiverPronoun: input.receiverPronoun,
  });
  const senderLower = pronouns.senderPronoun.toLowerCase();
  const receiver = pronouns.receiverPronoun;
  const displayName = input.nickname?.trim() || input.fullName.trim() || receiver;
  const occasion = input.occasion?.trim() || "ngày kỷ niệm";

  return sanitizeGreetingContent(
    `Nhân dịp ${occasion}, ${senderLower} chúc ${receiver} (${displayName}) luôn dồi dào sức khỏe, rạng rỡ niềm vui và ngập tràn hạnh phúc bên những người thân yêu!`,
    receiver,
    occasion
  );
}
