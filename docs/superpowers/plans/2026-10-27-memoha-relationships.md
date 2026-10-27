# Memoha Relationships Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Người dùng ACTIVE quản lý hồ sơ, thẻ và ghi chú riêng, ghi Quick Note rồi thấy dashboard/timeline của chính mình.

**Architecture:** Mỗi thao tác lấy actor từ `requireUser()` rồi dùng `withUserContext()` của plan 1. Repository nhận transaction và actor ID do server cấp; Route Handler chỉ kiểm input và chuyển tới module nghiệp vụ. UI mobile ưu tiên ghi chú nhanh; danh sách phân trang.

**Tech Stack:** Next.js 16 App Router, TypeScript strict, Tailwind CSS, `mssql`, SQL Server 2022, Vitest, Playwright.

**Spec:** [SRS v3.6](../../MEMOHA-SRS-V3.6.md) FR-05–07, FR-09–10, NFR-01/04/06; [TDD v1.1](../../MEMOHA-TDD-V1.1.md) §§2.2, 4.3–5, 6.

## Global Constraints

- Dữ liệu riêng theo tài khoản; client không được quyết định `user_id`; mọi truy vấn có owner predicate và RLS. Admin catalog không đọc dữ liệu này.
- Bốn nhóm cố định: Gia đình, Người thương, Bạn thân, Bạn bè; thẻ chỉ LIKE/TABOO; TABOO không xuất hiện trong log/email.
- Quick Note tối đa **3 thao tác chạm chính** và mục tiêu **15 giây** trong bài kiểm tra với người dùng; không tính nhập văn bản.
- Gợi ý hỏi thăm chỉ cho **Bạn thân** khi quá **30 ngày** từ tương tác đã ghi nhận; sự kiện tương lai không làm mới bộ đếm.
- Responsive từ **360 px** đến desktop; thao tác chính dùng bàn phím, trạng thái không chỉ bằng màu; tương phản chữ thường **≥4.5:1**, chữ lớn/UI **≥3:1**. Cặp tham chiếu SRS: charcoal `#2C3531`/vanilla `#FAF8F5`, deep sage `#3A4F40`/sage light `#EBF2ED`, deep terracotta `#8A4635`/peach light `#FDF1EE`.

## Review Focus

- ID hồ sơ của B trong URL/PATCH/DELETE của A: trả 404/403 và không đổi hàng của B (Task 1).
- Thẻ TABOO chứa chữ tiếng Việt hoặc dị ứng: lưu/đọc Unicode, không log giá trị (Task 2).
- Ghi chú có `occurredAt` cũ hơn `last_contact_at`: không đẩy ngày tương tác lùi (Task 3).
- Ghi chú và cập nhật `last_contact_at` lỗi giữa chừng: cùng rollback, không có trạng thái nửa chừng (Task 3).
- Timeline có nhiều trang và bộ lọc relative của B: trang kế tiếp không lặp hàng và không lộ dữ liệu B (Task 4).

---

## File map

- `migrations/V003__relationships.sql`: Relatives, RelativeTags, InteractionNotes, composite FK/index/RLS; khi thêm event ở plan 3, migration riêng thêm FK event tùy chọn.
- `src/features/relationships/types.ts`, `src/features/relationships/repository.ts`, `src/features/relationships/service.ts`, `src/features/relationships/tags.ts`: hồ sơ/thẻ và quyền owner.
- `src/app/api/relatives/route.ts`, `src/app/api/relatives/[id]/route.ts`, `src/app/api/relatives/[id]/tags/route.ts`: API hồ sơ/thẻ.
- `src/features/interactions/repository.ts`, `src/features/interactions/service.ts`, `src/app/api/interactions/route.ts`: ghi chú và transaction cập nhật lần gặp.
- `src/features/dashboard/warmth.ts`, `src/app/api/dashboard/route.ts`, `src/app/(app)/page.tsx`: gợi ý 30 ngày và Quick Note.
- `src/features/timeline/query.ts`, `src/app/api/timeline/route.ts`, `src/app/(app)/timeline/page.tsx`, `src/app/(app)/relationships/page.tsx`, `src/app/(app)/relationships/[id]/page.tsx`: danh sách và chi tiết responsive.
- `tests/db/relationships.test.ts`, `tests/db/interactions.test.ts`, `tests/unit/warmth.test.ts`, `tests/e2e/relationships.spec.ts`: test DB/unit/UI.

### Task 1: Hồ sơ quan hệ

**Files:** Tạo `V003__relationships.sql`, `src/features/relationships/{types,repository,service}.ts`, relatives routes và `tests/db/relationships.test.ts`; tạo trang danh sách/chi tiết tối thiểu.

**Interfaces:** Consumes `requireUser(headers)` và `withUserContext(userId, work)` (plan 1). Produces `createRelative(tx, userId: string, input: RelativeInput): Promise<Relative>`; `getRelative(tx, userId: string, relativeId: string): Promise<Relative | null>`; `updateRelative(...)` và `deleteRelative(...)`; `RelativeInput` gồm tên, biệt danh/ghi chú/người giới thiệu tùy chọn, nhóm enum và ngày sinh dương/âm tùy chọn.

- [ ] **Step 1: Viết test đỏ** `relationships.test.ts`: `expect(createRelative(...).relationshipGroup).toBe('Bạn thân')`; nhóm ngoài 4 giá trị bị từ chối; `expect(getRelative(txA,idA,idB)).toBeNull()`; PATCH/DELETE của A lên B không đổi B; ngày sinh dương/âm không được khai báo đồng thời.
- [ ] **Step 2: Chạy** `npm run test:db -- tests/db/relationships.test.ts`; **expected:** FAIL.
- [ ] **Step 3: Implement** schema có `user_id varchar(36)`/Unicode `nvarchar`, composite unique/FK và RLS; repository tham số hóa, soft-free inputs không tự suy luận; routes lấy actor server.
- [ ] **Step 4: Chạy** `npm run db:migrate`, test DB trên, `npm run typecheck`, `npm run build`; **expected:** PASS.
- [ ] **Step 5: Commit** với message `feat: add private relationship profiles`.

### Task 2: Thẻ LIKE/TABOO

**Files:** Dùng schema `RelativeTags` đã tạo trong V003 ở Task 1; tạo `src/features/relationships/tags.ts`, tags route, `tests/db/tags.test.ts`; cập nhật chi tiết hồ sơ.

**Interfaces:** Produces `addTag(tx, userId: string, relativeId: string, type: 'LIKE' | 'TABOO', text: string): Promise<RelativeTag>`; `removeTag(tx, userId: string, tagId: string): Promise<void>`; `normalizeTag(text: string): string` để plan quà dùng exact normalized match.

- [ ] **Step 1: Viết test đỏ** `tags.test.ts`: thêm `Dị ứng tôm` giữ đúng Unicode; loại khác LIKE/TABOO bị từ chối; A không gắn/xóa thẻ cho hồ sơ B; tag TABOO hiển thị bằng text/icon và dữ liệu thẻ không có trong app log.
- [ ] **Step 2: Chạy** `npm run test:db -- tests/db/tags.test.ts`; **expected:** FAIL.
- [ ] **Step 3: Implement** normalize Unicode nhất quán ở một hàm, lưu `normalized_tag`, bảo vệ ownership/composite FK, Route Handler validate text có giới hạn đã thống nhất trong schema.
- [ ] **Step 4: Chạy** test DB trên và `npm run typecheck`; **expected:** PASS.
- [ ] **Step 5: Commit** với message `feat: add private interest and taboo tags`.

### Task 3: Quick Note và gợi ý hỏi thăm

**Files:** Tạo interaction module/route, `warmth.ts`, dashboard route/UI, `tests/db/interactions.test.ts`, `tests/unit/warmth.test.ts`, mở rộng e2e.

**Interfaces:** Produces `recordInteraction(tx, userId: string, input: { relativeId: string; type: string; occurredAtUtc: Date; note: string }): Promise<InteractionNote>`; `shouldSuggestWarmth(group: RelationshipGroup, lastContactAt: Date | null, now: Date): boolean`.

- [ ] **Step 1: Viết test đỏ**: `shouldSuggestWarmth('Bạn thân', 31 ngày trước, now) === true`, đúng 30 ngày/nhóm khác là false; tạo note cập nhật `last_contact_at` bằng `MAX(old,new)`; lỗi SQL giữa insert/update rollback cả hai; A không ghi lên B; event tương lai không thể đưa vào API này như một tương tác đã xảy ra.
- [ ] **Step 2: Chạy** `npm test -- tests/unit/warmth.test.ts` và `npm run test:db -- tests/db/interactions.test.ts`; **expected:** FAIL.
- [ ] **Step 3: Implement** một transaction note + last contact, UI Quick Note có chọn hồ sơ, loại tương tác, nội dung; gợi ý có nút đóng trong phiên xem hiện tại, không tạo bảng snooze khi SRS chưa đòi lưu bền.
- [ ] **Step 4: Chạy** hai test trên và `npm run test:e2e -- tests/e2e/relationships.spec.ts`; **expected:** PASS; ghi Quick Note không quá 3 chạm chính trong luồng đã định, đo 15 giây ở buổi usability riêng.
- [ ] **Step 5: Commit** với message `feat: add quick interactions and warmth dashboard`.

### Task 4: Timeline và giao diện hồ sơ hoàn chỉnh

**Files:** Tạo timeline query/route/page và trang hồ sơ trong File map; `tests/db/timeline.test.ts`, cập nhật `tests/e2e/relationships.spec.ts`.

**Interfaces:** Produces `getTimeline(tx, userId: string, input: { relativeId?: string; before?: { at: Date; id: string }; limit: number }): Promise<{ items: TimelineItem[]; nextCursor: string | null }>`; ở plan này `TimelineItem` chỉ có interaction, plan 3 thêm event đã diễn ra.

- [ ] **Step 1: Viết test đỏ**: nhiều note cùng timestamp vẫn phân trang theo `(occurred_at_utc, interaction_id)` không lặp; lọc relative B qua session A trả rỗng; trạng thái chưa có tương tác hiển thị; Tab/Enter thao tác form và Quick Note được.
- [ ] **Step 2: Chạy** `npm run test:db -- tests/db/timeline.test.ts` và e2e; **expected:** FAIL.
- [ ] **Step 3: Implement** keyset pagination, UI mobile/desktop và trạng thái rỗng; đánh dấu vùng tên/ghi chú nhạy cảm để plan 5 bật Quick Blur đồng nhất.
- [ ] **Step 4: Chạy** test DB/e2e, `npm run typecheck`, `npm run build`; **expected:** PASS.
- [ ] **Step 5: Commit** với message `feat: show private relationship timeline`.

## Self-review / handoff

FR-05–07/10 hoàn chỉnh; FR-09 có timeline ghi chú, plan 3 thêm sự kiện. Không đưa ảnh, voice note hay AI vào MVP vì SRS không yêu cầu nghiệm thu. Tiếp tục [plan sự kiện/nhắc lịch](2026-10-27-memoha-events-reminders.md).
