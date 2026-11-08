import assert from "node:assert/strict";
import { test } from "node:test";
import {
  inferPronouns,
  sanitizeGreetingContent,
  buildContextChips,
  generateDeterministicGreetings,
  buildQuickGreetingSnippet,
  isValidGreetingTone,
} from "./generator.ts";

test("isValidGreetingTone validates WARM, FORMAL, HUMOROUS", () => {
  assert.equal(isValidGreetingTone("WARM"), true);
  assert.equal(isValidGreetingTone("FORMAL"), true);
  assert.equal(isValidGreetingTone("HUMOROUS"), true);
  assert.equal(isValidGreetingTone("COLD"), false);
  assert.equal(isValidGreetingTone(null), false);
});

test("inferPronouns - Pronoun Inference Matrix EC-1.1", () => {
  // Mother
  const mom = inferPronouns({ fullName: "Nguyễn Thị Mai", relationshipGroup: "Mẹ" });
  assert.equal(mom.senderPronoun, "Con");
  assert.equal(mom.receiverPronoun, "Mẹ");
  assert.equal(mom.defaultTone, "WARM");

  // Father
  const dad = inferPronouns({ fullName: "Lê Văn Hùng", nickname: "Bố yêu" });
  assert.equal(dad.senderPronoun, "Con");
  assert.equal(dad.receiverPronoun, "Bố");
  assert.equal(dad.defaultTone, "WARM");

  // Grandparents
  const grand = inferPronouns({ fullName: "Trần Thị Cúc", nickname: "Bà ngoại" });
  assert.equal(grand.senderPronoun, "Cháu");
  assert.equal(grand.receiverPronoun, "Bà");
  assert.equal(grand.defaultTone, "FORMAL");

  // Lover / Spouse
  const lover = inferPronouns({ fullName: "Phạm Thảo", relationshipGroup: "Người thương" });
  assert.equal(lover.senderPronoun, "Anh");
  assert.equal(lover.receiverPronoun, "Em");
  assert.equal(lover.defaultTone, "WARM");

  // Boss / Partner
  const boss = inferPronouns({ fullName: "Vũ Long", relationshipGroup: "Sếp / Cấp trên" });
  assert.equal(boss.senderPronoun, "Em");
  assert.equal(boss.receiverPronoun, "Anh/Chị");
  assert.equal(boss.defaultTone, "FORMAL");

  // Mentor / Teacher
  const mentor = inferPronouns({ fullName: "Thầy Hưng", relationshipGroup: "Thầy cô / Mentor" });
  assert.equal(mentor.senderPronoun, "Em");
  assert.equal(mentor.receiverPronoun, "Thầy/Cô");
  assert.equal(mentor.defaultTone, "FORMAL");

  // Close friend
  const bff = inferPronouns({ fullName: "Tuấn Anh", relationshipGroup: "Bạn thân" });
  assert.equal(bff.senderPronoun, "Mình");
  assert.equal(bff.receiverPronoun, "Bạn");
  assert.equal(bff.defaultTone, "HUMOROUS");
});

test("sanitizeGreetingContent guarantees 0% placeholder and bounded length", () => {
  const template = "Mừng ngày [Tên] nhân dịp {Dịp}! Kính chúc {{Người nhận}} luôn mạnh khỏe!";
  const cleaned = sanitizeGreetingContent(template, "Mẹ", "Sinh nhật");

  assert.equal(cleaned.includes("[Tên]"), false);
  assert.equal(cleaned.includes("{Dịp}"), false);
  assert.equal(cleaned.includes("{{"), false);
  assert.ok(cleaned.length >= 50, "At least 50 characters");
  assert.ok(cleaned.length <= 600, "At most 600 characters");
});

test("buildContextChips creates chips with proper labels and active states", () => {
  const chips = buildContextChips({
    senderPronoun: "Con",
    receiverPronoun: "Mẹ",
    closenessScore: 5,
    latestInteractionNote: "Ăn cơm tối sum họp",
    latestInteractionId: "note-123",
    hobbies: ["Trà sen", "Đọc sách"],
    disabledTypes: ["INTERACTION"],
  });

  assert.equal(chips.length, 4);
  const pronounChip = chips.find((c) => c.type === "PRONOUN");
  assert.ok(pronounChip);
  assert.equal(pronounChip?.value, "Con - Mẹ");
  assert.equal(pronounChip?.active, true);

  const interChip = chips.find((c) => c.type === "INTERACTION");
  assert.ok(interChip);
  assert.equal(interChip?.active, false, "Disabled via disabledTypes");
});

test("generateDeterministicGreetings generates 3 distinct stylized variants", () => {
  const variants = generateDeterministicGreetings({
    fullName: "Nguyễn Lan Hương",
    nickname: "Em yêu",
    relationshipGroup: "Người thương",
    senderPronoun: "Anh",
    receiverPronoun: "Em",
    closenessScore: 5,
    occasion: "Sinh nhật",
    tone: "WARM",
    latestInteractionNote: "Đi dạo hồ Gươm",
    hobbies: ["Nến thơm", "Cà phê"],
  });

  assert.equal(variants.length, 3);
  assert.equal(variants[0].styleLabel, "Sâu lắng & Kỷ niệm");
  assert.equal(variants[1].styleLabel, "Ngắn gọn & Tinh tế");
  assert.equal(variants[2].styleLabel, "Trẻ trung & Gần gũi");

  for (const v of variants) {
    assert.equal(v.tone, "WARM");
    assert.ok(v.content.length >= 50 && v.content.length <= 600);
    assert.ok(v.matchScore >= 90);
    assert.ok(!v.content.includes("["));
    assert.ok(!v.content.includes("{"));
  }
});

test("buildQuickGreetingSnippet formats instant snippet for 1-day milestone", () => {
  const snippet = buildQuickGreetingSnippet({
    fullName: "Nguyễn Thị Lan",
    nickname: "Mẹ yêu",
    relationshipGroup: "Mẹ",
    occasion: "Ngày Phụ nữ Việt Nam 20/10",
  });

  assert.ok(snippet.includes("20/10"));
  assert.ok(snippet.includes("Mẹ"));
  assert.ok(snippet.length >= 50);
});
