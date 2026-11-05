# ARCH-GIFT-V015-DDL: Hợp đồng DDL chi tiết cho Migration V015 (Gift Lifecycle)

- **Mã tài liệu:** `ARCH-GIFT-V015-DDL.md`
- **Tài liệu nguồn:** `docs/arch/ARCH-GIFT-LIFECYCLE.md`, `docs/specs/SPEC-GIFT-LIFECYCLE.md` v1.3 (26 ACs), `TASK-GIFT-LIFECYCLE.md`
- **Ticket liên quan:** Linear `NHA-13` (SA Contract V015), `NHA-14` (Developer Implementation V015), `NHA-16` (PO Decisions)
- **Mục tiêu:** Cung cấp toàn bộ mã SQL DDL tường minh, chuẩn cú pháp Microsoft SQL Server cho migration `migrations/V015__gift_lifecycle.sql`. Developer chỉ việc áp dụng trực tiếp mà không cần tự suy luận kiểu dữ liệu hay ràng buộc.

---

## 1. BẢNG TỔNG HỢP CÁC ĐỐI TƯỢNG CSDL TRONG MIGRATION V015

| STT | Đối tượng (Object Name) | Loại đối tượng | Mục đích kiến trúc |
|---|---|---|---|
| 1 | `dbo.CatalogGifts` | ALTER TABLE | Thêm 2 cột audit actor `created_by`, `updated_by` theo NHA-21 Security Disposition (F-1). |
| 1a | `dbo.Relatives` | ALTER TABLE | Thêm `is_hidden`, `deleted_at` để giữ FK khi người thân còn gift record. |
| 2 | `dbo.GiftItems` | CREATE TABLE | Lưu trữ ý tưởng món quà độc lập, thuộc tính snapshot, cờ lưu trữ `is_archived`. |
| 3 | `dbo.GiftDeliveries` | CREATE TABLE | Lưu trữ từng lần trao tặng theo người nhận, trạng thái `IDEA..GIFTED`, phản ứng `LOVED/NEUTRAL/UNUSED`. |
| 4 | `dbo.GiftDeliveryEvents` | CREATE TABLE | Liên kết N-N giữa lần trao tặng và sự kiện, kiểm soát người nhận tham gia sự kiện. |
| 5 | `dbo.GiftFollowups` | CREATE TABLE | Khóa duy nhất kiểm soát soft prompt nhắc quà sau sự kiện, cơ chế snooze 48h. |
| 6 | `dbo.TenantPolicy` | ALTER POLICY | Áp đặt RLS Predicates (`dbo.TenantAccess`) cho 4 bảng mới. |
| 7 | `Backfill Script` | DATA MIGRATION | Chuyển đổi dữ liệu 1:1 từ `dbo.UserGifts` sang `GiftItems`, `GiftDeliveries`, `GiftDeliveryEvents`. |
| 8 | `dbo.DeleteRelative` | CREATE OR ALTER PROC | Có gift record thì ẩn Relative; không còn gift record nào thì xóa cứng child-first. |
| 9 | `dbo.RequestAndDeleteAccount` | CREATE OR ALTER PROC | Xóa tài khoản tự phục vụ, dọn dẹp child-first sạch sẽ toàn bộ 4 bảng quà mới. |
| 10 | `dbo.AdminDeleteAccount` | CREATE OR ALTER PROC | Xóa tài khoản qua Quản trị viên, dọn dẹp 4 bảng quà mới trước khi purge user. |
| 11 | `dbo.DeleteEvent` | CREATE OR ALTER PROC | Xóa sự kiện child-first: gỡ `GiftDeliveryEvents` và `GiftFollowups`, bảo toàn `GiftDeliveries` và `GiftItems`. |

---

## 2. NỘI DUNG DDL CHUẨN MỰC CHO `migrations/V015__gift_lifecycle.sql`

```sql
-- ============================================================================
-- Migration: V015__gift_lifecycle.sql
-- Description: Additive schema for Gift Lifecycle (GIFT-01)
-- Canonical tables: GiftItems, GiftDeliveries, GiftDeliveryEvents, GiftFollowups
-- Audit additions: CatalogGifts.created_by, CatalogGifts.updated_by
-- Deletion Procs: DeleteRelative, RequestAndDeleteAccount, AdminDeleteAccount, DeleteEvent
-- Author: Solution Architect (SA)
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. BỔ SUNG CỘT AUDIT CHO BẢNG CATALOG GỢI Ý (NHA-21 Security Disposition F-1)
-- ----------------------------------------------------------------------------
ALTER TABLE dbo.CatalogGifts ADD
  created_by varchar(36) NULL,
  updated_by varchar(36) NULL;

-- ----------------------------------------------------------------------------
-- 1a. Trạng thái ẩn người thân: idempotent với V015 chạy một lần.
ALTER TABLE dbo.Relatives ADD
  is_hidden bit NOT NULL CONSTRAINT DF_Relatives_is_hidden DEFAULT 0,
  deleted_at datetime2(3) NULL;
ALTER TABLE dbo.Relatives ADD CONSTRAINT CK_Relatives_hidden_deleted_at CHECK
  ((is_hidden = 0 AND deleted_at IS NULL) OR (is_hidden = 1 AND deleted_at IS NOT NULL));
CREATE INDEX IX_Relatives_user_hidden_group ON dbo.Relatives(user_id, is_hidden, group_id);

-- 2. TẠO BẢNG THỰC THỂ Ý TƯỞNG QUÀ (GiftItems)
-- ----------------------------------------------------------------------------
CREATE TABLE dbo.GiftItems (
  gift_id uniqueidentifier NOT NULL CONSTRAINT DF_GiftItems_gift_id DEFAULT NEWID(),
  user_id varchar(36) NOT NULL,
  catalog_item_id uniqueidentifier NULL,
  gift_name_snapshot nvarchar(255) NOT NULL,
  direct_product_url nvarchar(2048) NULL,
  target_occasion nvarchar(255) NULL,
  notes nvarchar(1000) NULL,
  category_snapshot nvarchar(128) NULL,
  is_archived bit NOT NULL CONSTRAINT DF_GiftItems_is_archived DEFAULT 0,
  archived_at datetime2(3) NULL,
  created_at datetime2(3) NOT NULL CONSTRAINT DF_GiftItems_created_at DEFAULT SYSUTCDATETIME(),
  updated_at datetime2(3) NOT NULL CONSTRAINT DF_GiftItems_updated_at DEFAULT SYSUTCDATETIME(),
  CONSTRAINT PK_GiftItems PRIMARY KEY (gift_id),
  CONSTRAINT UQ_GiftItems_User_Gift UNIQUE (user_id, gift_id),
  CONSTRAINT FK_GiftItems_User FOREIGN KEY (user_id) REFERENCES dbo.[user](id),
  CONSTRAINT FK_GiftItems_CatalogGifts FOREIGN KEY (catalog_item_id) REFERENCES dbo.CatalogGifts(catalog_item_id) ON DELETE SET NULL,
  CONSTRAINT CK_GiftItems_name_not_empty CHECK (LEN(TRIM(gift_name_snapshot)) > 0),
  CONSTRAINT CK_GiftItems_archived_consistency CHECK (
    (is_archived = 0 AND archived_at IS NULL) OR
    (is_archived = 1 AND archived_at IS NOT NULL)
  )
);

CREATE INDEX IX_GiftItems_user_archived_updated
  ON dbo.GiftItems(user_id, is_archived, updated_at DESC, gift_id DESC);

CREATE INDEX IX_GiftItems_user_catalog
  ON dbo.GiftItems(user_id, catalog_item_id) WHERE catalog_item_id IS NOT NULL;

-- ----------------------------------------------------------------------------
-- 3. TẠO BẢNG LẦN TRAO TẶNG THEO NGƯỜI NHẬN (GiftDeliveries)
-- ----------------------------------------------------------------------------
CREATE TABLE dbo.GiftDeliveries (
  delivery_id uniqueidentifier NOT NULL CONSTRAINT DF_GiftDeliveries_delivery_id DEFAULT NEWID(),
  user_id varchar(36) NOT NULL,
  gift_id uniqueidentifier NOT NULL,
  relative_id uniqueidentifier NOT NULL,
  recipient_name_snapshot nvarchar(255) NOT NULL,
  status varchar(16) NOT NULL CONSTRAINT DF_GiftDeliveries_status DEFAULT 'IDEA',
  given_at date NULL,
  reaction varchar(16) NULL,
  reaction_note nvarchar(1000) NULL,
  legacy_import bit NOT NULL CONSTRAINT DF_GiftDeliveries_legacy_import DEFAULT 0,
  is_archived bit NOT NULL CONSTRAINT DF_GiftDeliveries_is_archived DEFAULT 0,
  archived_at datetime2(3) NULL,
  created_at datetime2(3) NOT NULL CONSTRAINT DF_GiftDeliveries_created_at DEFAULT SYSUTCDATETIME(),
  updated_at datetime2(3) NOT NULL CONSTRAINT DF_GiftDeliveries_updated_at DEFAULT SYSUTCDATETIME(),
  CONSTRAINT PK_GiftDeliveries PRIMARY KEY (delivery_id),
  CONSTRAINT UQ_GiftDeliveries_User_Delivery UNIQUE (user_id, delivery_id),
  CONSTRAINT UQ_GiftDeliveries_User_Delivery_Relative UNIQUE (user_id, delivery_id, relative_id),
  CONSTRAINT FK_GiftDeliveries_GiftItems FOREIGN KEY (user_id, gift_id) REFERENCES dbo.GiftItems(user_id, gift_id),
  CONSTRAINT FK_GiftDeliveries_Relatives FOREIGN KEY (user_id, relative_id) REFERENCES dbo.Relatives(user_id, relative_id),
  CONSTRAINT CK_GiftDeliveries_status CHECK (status IN ('IDEA','PREPARING','ORDERED','GIFTED','CANCELLED')),
  CONSTRAINT CK_GiftDeliveries_recipient_name CHECK (LEN(TRIM(recipient_name_snapshot)) > 0),
  CONSTRAINT CK_GiftDeliveries_reaction CHECK (reaction IS NULL OR reaction IN ('LOVED','NEUTRAL','UNUSED')),
  CONSTRAINT CK_GiftDeliveries_archived_consistency CHECK (
    (is_archived = 0 AND archived_at IS NULL) OR
    (is_archived = 1 AND archived_at IS NOT NULL)
  ),
  CONSTRAINT CK_GiftDeliveries_gifted_invariant CHECK (
    (status = 'GIFTED' AND legacy_import = 0 AND given_at IS NOT NULL AND reaction IS NOT NULL)
    OR (status = 'GIFTED' AND legacy_import = 1)
    OR (status <> 'GIFTED' AND reaction IS NULL)
  )
);

CREATE INDEX IX_GiftDeliveries_user_relative_status
  ON dbo.GiftDeliveries(user_id, relative_id, is_archived, status, created_at DESC, delivery_id DESC)
  INCLUDE (gift_id, given_at, reaction);

CREATE INDEX IX_GiftDeliveries_user_gift_relative
  ON dbo.GiftDeliveries(user_id, gift_id, relative_id);

-- ----------------------------------------------------------------------------
-- 4. TẠO BẢNG LIÊN KẾT LẦN TẶNG & SỰ KIỆN (GiftDeliveryEvents)
-- ----------------------------------------------------------------------------
CREATE TABLE dbo.GiftDeliveryEvents (
  user_id varchar(36) NOT NULL,
  delivery_id uniqueidentifier NOT NULL,
  relative_id uniqueidentifier NOT NULL,
  event_id uniqueidentifier NOT NULL,
  created_at datetime2(3) NOT NULL CONSTRAINT DF_GiftDeliveryEvents_created_at DEFAULT SYSUTCDATETIME(),
  CONSTRAINT PK_GiftDeliveryEvents PRIMARY KEY (user_id, delivery_id, event_id),
  CONSTRAINT UQ_GiftDeliveryEvents_composite UNIQUE (user_id, delivery_id, relative_id, event_id),
  CONSTRAINT FK_GiftDeliveryEvents_GiftDeliveries FOREIGN KEY (user_id, delivery_id, relative_id)
    REFERENCES dbo.GiftDeliveries(user_id, delivery_id, relative_id),
  CONSTRAINT FK_GiftDeliveryEvents_EventParticipants FOREIGN KEY (user_id, event_id, relative_id)
    REFERENCES dbo.EventParticipants(user_id, event_id, relative_id)
);

CREATE INDEX IX_GiftDeliveryEvents_user_event
  ON dbo.GiftDeliveryEvents(user_id, event_id, delivery_id);

CREATE INDEX IX_GiftDeliveryEvents_user_delivery
  ON dbo.GiftDeliveryEvents(user_id, delivery_id, event_id);

-- ----------------------------------------------------------------------------
-- 5. TẠO BẢNG NHẮC NHỞ & SOFT PROMPT (GiftFollowups)
-- ----------------------------------------------------------------------------
CREATE TABLE dbo.GiftFollowups (
  followup_id uniqueidentifier NOT NULL CONSTRAINT DF_GiftFollowups_followup_id DEFAULT NEWID(),
  user_id varchar(36) NOT NULL,
  delivery_id uniqueidentifier NOT NULL,
  event_id uniqueidentifier NOT NULL,
  occurrence_date date NOT NULL,
  snooze_until datetime2(3) NULL,
  resolved_at datetime2(3) NULL,
  created_at datetime2(3) NOT NULL CONSTRAINT DF_GiftFollowups_created_at DEFAULT SYSUTCDATETIME(),
  updated_at datetime2(3) NOT NULL CONSTRAINT DF_GiftFollowups_updated_at DEFAULT SYSUTCDATETIME(),
  CONSTRAINT PK_GiftFollowups PRIMARY KEY (followup_id),
  CONSTRAINT UQ_GiftFollowups_prompt_key UNIQUE (user_id, delivery_id, event_id, occurrence_date),
  CONSTRAINT FK_GiftFollowups_GiftDeliveryEvents FOREIGN KEY (user_id, delivery_id, event_id)
    REFERENCES dbo.GiftDeliveryEvents(user_id, delivery_id, event_id) ON DELETE CASCADE
);

CREATE INDEX IX_GiftFollowups_user_due
  ON dbo.GiftFollowups(user_id, resolved_at, snooze_until, occurrence_date);

-- ----------------------------------------------------------------------------
-- 6. GẮN CHÍNH SÁCH BẢO MẬT RLS (dbo.TenantPolicy) & PHÂN QUYỀN CSDL
-- ----------------------------------------------------------------------------
EXEC(N'ALTER SECURITY POLICY dbo.TenantPolicy
  ADD FILTER PREDICATE dbo.TenantAccess(user_id) ON dbo.GiftItems,
  ADD BLOCK PREDICATE dbo.TenantAccess(user_id) ON dbo.GiftItems AFTER INSERT,
  ADD BLOCK PREDICATE dbo.TenantAccess(user_id) ON dbo.GiftItems AFTER UPDATE,
  ADD FILTER PREDICATE dbo.TenantAccess(user_id) ON dbo.GiftDeliveries,
  ADD BLOCK PREDICATE dbo.TenantAccess(user_id) ON dbo.GiftDeliveries AFTER INSERT,
  ADD BLOCK PREDICATE dbo.TenantAccess(user_id) ON dbo.GiftDeliveries AFTER UPDATE,
  ADD FILTER PREDICATE dbo.TenantAccess(user_id) ON dbo.GiftDeliveryEvents,
  ADD BLOCK PREDICATE dbo.TenantAccess(user_id) ON dbo.GiftDeliveryEvents AFTER INSERT,
  ADD BLOCK PREDICATE dbo.TenantAccess(user_id) ON dbo.GiftDeliveryEvents AFTER UPDATE,
  ADD FILTER PREDICATE dbo.TenantAccess(user_id) ON dbo.GiftFollowups,
  ADD BLOCK PREDICATE dbo.TenantAccess(user_id) ON dbo.GiftFollowups AFTER INSERT,
  ADD BLOCK PREDICATE dbo.TenantAccess(user_id) ON dbo.GiftFollowups AFTER UPDATE;');

GRANT SELECT, INSERT, UPDATE, DELETE ON dbo.GiftItems TO memoha_runtime;
GRANT SELECT, INSERT, UPDATE, DELETE ON dbo.GiftDeliveries TO memoha_runtime;
GRANT SELECT, INSERT, UPDATE, DELETE ON dbo.GiftDeliveryEvents TO memoha_runtime;
GRANT SELECT, INSERT, UPDATE, DELETE ON dbo.GiftFollowups TO memoha_runtime;

DENY SELECT, INSERT, UPDATE, DELETE ON dbo.GiftItems TO memoha_auth;
DENY SELECT, INSERT, UPDATE, DELETE ON dbo.GiftDeliveries TO memoha_auth;
DENY SELECT, INSERT, UPDATE, DELETE ON dbo.GiftDeliveryEvents TO memoha_auth;
DENY SELECT, INSERT, UPDATE, DELETE ON dbo.GiftFollowups TO memoha_auth;

-- Chuyển bảng UserGifts cũ sang chế độ Read-only Snapshot cho memoha_runtime
REVOKE INSERT, UPDATE, DELETE ON dbo.UserGifts FROM memoha_runtime;
GRANT SELECT ON dbo.UserGifts TO memoha_runtime;
DENY INSERT, UPDATE, DELETE ON dbo.UserGifts TO memoha_runtime;

-- ----------------------------------------------------------------------------
-- 7. CHUYỂN ĐỔI DỮ LIỆU CŨ (BACKFILL TỪ dbo.UserGifts SANG SHAPE MỚI)
-- ----------------------------------------------------------------------------
-- Tạm thời ngắt TenantPolicy trong phiên migration để backfill toàn bộ tenants (chuẩn V011)
EXEC(N'ALTER SECURITY POLICY dbo.TenantPolicy WITH (STATE = OFF);');

-- Kiểm tra tính toàn vẹn: nếu có event_id không tồn tại trong EventParticipants, abort ngay lập tức
IF EXISTS (
  SELECT 1 FROM dbo.UserGifts ug
  WHERE ug.event_id IS NOT NULL
    AND NOT EXISTS (
      SELECT 1 FROM dbo.EventParticipants ep
      WHERE ep.user_id = ug.user_id AND ep.event_id = ug.event_id AND ep.relative_id = ug.relative_id
    )
)
BEGIN
  EXEC(N'ALTER SECURITY POLICY dbo.TenantPolicy WITH (STATE = ON);');
  THROW 51501, N'Migration V015 aborted: UserGifts contains event links without matching EventParticipants records.', 1;
END;

-- Bước 7.1: Nạp GiftItems (giữ nguyên gift_id cũ làm PK)
INSERT INTO dbo.GiftItems (
  gift_id, user_id, catalog_item_id, gift_name_snapshot,
  direct_product_url, target_occasion, notes, category_snapshot,
  is_archived, archived_at, created_at, updated_at
)
SELECT
  ug.gift_id,
  ug.user_id,
  ug.catalog_item_id,
  ug.gift_name_snapshot,
  ug.direct_product_url,
  ug.target_occasion,
  ug.reaction_note,
  NULL AS category_snapshot,
  0 AS is_archived,
  NULL AS archived_at,
  ug.created_at,
  ug.updated_at
FROM dbo.UserGifts ug
WHERE NOT EXISTS (
  SELECT 1 FROM dbo.GiftItems gi WHERE gi.user_id = ug.user_id AND gi.gift_id = ug.gift_id
);

-- Bước 7.2: Nạp GiftDeliveries (ánh xạ 1:1 từ UserGifts, delivery_id = ug.gift_id)
INSERT INTO dbo.GiftDeliveries (
  delivery_id, user_id, gift_id, relative_id, recipient_name_snapshot,
  status, given_at, reaction, reaction_note,
  legacy_import, is_archived, archived_at, created_at, updated_at
)
SELECT
  ug.gift_id AS delivery_id,
  ug.user_id,
  ug.gift_id,
  ug.relative_id,
  r.full_name,
  CASE ug.gift_status
    WHEN 'IDEA' THEN 'IDEA'
    WHEN 'ORDERED' THEN 'ORDERED'
    WHEN 'READY' THEN 'PREPARING'
    WHEN 'GIVEN' THEN 'GIFTED'
    ELSE 'IDEA'
  END AS status,
  ug.given_at,
  NULL AS reaction,
  ug.reaction_note,
  1 AS legacy_import,
  0 AS is_archived,
  NULL AS archived_at,
  ug.created_at,
  ug.updated_at
FROM dbo.UserGifts ug
JOIN dbo.Relatives r ON r.user_id = ug.user_id AND r.relative_id = ug.relative_id
WHERE NOT EXISTS (
  SELECT 1 FROM dbo.GiftDeliveries gd WHERE gd.user_id = ug.user_id AND gd.delivery_id = ug.gift_id
);

-- Bước 7.3: Nạp GiftDeliveryEvents (chỉ cho các bản ghi có event_id IS NOT NULL)
INSERT INTO dbo.GiftDeliveryEvents (
  user_id, delivery_id, relative_id, event_id, created_at
)
SELECT
  ug.user_id,
  ug.gift_id AS delivery_id,
  ug.relative_id,
  ug.event_id,
  ug.created_at
FROM dbo.UserGifts ug
WHERE ug.event_id IS NOT NULL
  AND NOT EXISTS (
    SELECT 1 FROM dbo.GiftDeliveryEvents gde
    WHERE gde.user_id = ug.user_id AND gde.delivery_id = ug.gift_id AND gde.event_id = ug.event_id
  );

-- Bước 7.4: Đối chiếu số lượng bản ghi (Row Count Reconciliation)
DECLARE @cnt_user_gifts int, @cnt_gift_items int, @cnt_gift_deliveries int;
SELECT @cnt_user_gifts = COUNT(1) FROM dbo.UserGifts;
SELECT @cnt_gift_items = COUNT(1) FROM dbo.GiftItems;
SELECT @cnt_gift_deliveries = COUNT(1) FROM dbo.GiftDeliveries;

IF @cnt_user_gifts <> @cnt_gift_items OR @cnt_user_gifts <> @cnt_gift_deliveries
BEGIN
  EXEC(N'ALTER SECURITY POLICY dbo.TenantPolicy WITH (STATE = ON);');
  THROW 51502, N'Migration V015 row count mismatch between UserGifts and canonical tables. Rollback triggered.', 1;
END;

-- Tái kích hoạt TenantPolicy
EXEC(N'ALTER SECURITY POLICY dbo.TenantPolicy WITH (STATE = ON);');

-- ----------------------------------------------------------------------------
-- 8. THỦ TỤC ẨN HOẶC XÓA NGƯỜI THÂN (dbo.DeleteRelative)
-- ----------------------------------------------------------------------------
EXEC(N'CREATE OR ALTER PROCEDURE dbo.DeleteRelative
  @user_id varchar(36),
  @relative_id uniqueidentifier
WITH EXECUTE AS OWNER
AS
BEGIN
  SET NOCOUNT ON;
  DECLARE @context_user varchar(36) = CONVERT(varchar(36), SESSION_CONTEXT(N''user_id''));
  IF @context_user IS NULL OR LOWER(@context_user) <> LOWER(@user_id)
    THROW 51010, ''Relative owner does not match session context'', 1;

  DECLARE @owns_transaction bit = 0;
  IF @@TRANCOUNT = 0 BEGIN BEGIN TRANSACTION; SET @owns_transaction = 1; END
  ELSE SAVE TRANSACTION DeleteRelativeSave;
  BEGIN TRY
    -- Khóa parent trước khi kiểm tra để serialize với thao tác tạo delivery qua FK.
    IF NOT EXISTS (SELECT 1 FROM dbo.Relatives WITH (UPDLOCK, HOLDLOCK)
                   WHERE user_id = @user_id AND relative_id = @relative_id)
      THROW 51013, ''Relative not found'', 1;
    -- Đếm cả active/archived và mọi status; legacy còn giữ trong thời gian cutover.
    IF EXISTS (SELECT 1 FROM dbo.GiftDeliveries WITH (UPDLOCK, HOLDLOCK)
               WHERE user_id = @user_id AND relative_id = @relative_id)
       OR EXISTS (SELECT 1 FROM dbo.UserGifts WITH (UPDLOCK, HOLDLOCK)
                  WHERE user_id = @user_id AND relative_id = @relative_id)
    BEGIN
      UPDATE dbo.Relatives
      SET is_hidden = 1, deleted_at = COALESCE(deleted_at, SYSUTCDATETIME()),
          updated_at = SYSUTCDATETIME()
      WHERE user_id = @user_id AND relative_id = @relative_id AND is_hidden = 0;
      IF @owns_transaction = 1 COMMIT TRANSACTION;
      SELECT CAST(''HIDDEN'' AS varchar(16)) AS status;
      RETURN;
    END;

    -- Nhánh này chỉ chạy khi không có GiftDeliveries/UserGifts nào tham chiếu.
    -- GiftItems độc lập không bị xóa khi xóa Relative.
    DELETE dbo.InteractionNotes WHERE user_id=@user_id AND relative_id=@relative_id;
    DELETE dbo.EventParticipants WHERE user_id=@user_id AND relative_id=@relative_id;
    DELETE dbo.RelativeTags WHERE user_id=@user_id AND relative_id=@relative_id;
    DELETE dbo.Relatives WHERE user_id=@user_id AND relative_id=@relative_id;

    IF @owns_transaction = 1 COMMIT TRANSACTION;
    SELECT CAST(''DELETED'' AS varchar(16)) AS status;
  END TRY
  BEGIN CATCH
    IF @owns_transaction = 1 AND XACT_STATE() <> 0 ROLLBACK TRANSACTION;
    ELSE IF @owns_transaction = 0 AND XACT_STATE() = 1 ROLLBACK TRANSACTION DeleteRelativeSave;
    THROW;
  END CATCH;
END');
GRANT EXECUTE ON dbo.DeleteRelative TO memoha_runtime;

-- ----------------------------------------------------------------------------
-- 9. THỦ TỤC TỰ XÓA TÀI KHOẢN (dbo.RequestAndDeleteAccount)
-- ----------------------------------------------------------------------------
EXEC(N'CREATE OR ALTER PROCEDURE dbo.RequestAndDeleteAccount
  @user_id varchar(36)
WITH EXECUTE AS OWNER
AS
BEGIN
  SET NOCOUNT ON;
  DECLARE @context_user varchar(36) = CONVERT(varchar(36), SESSION_CONTEXT(N''user_id''));
  IF @context_user IS NULL OR LOWER(@context_user) <> LOWER(@user_id)
    THROW 51011, ''Account owner does not match session context'', 1;
  IF @@TRANCOUNT <> 0
    THROW 51012, ''Account deletion requires an autocommit request'', 1;

  UPDATE dbo.[user] SET account_status=''DELETION_PENDING''
  WHERE id=@user_id AND account_status<>''DELETION_PENDING'';
  IF NOT EXISTS (SELECT 1 FROM dbo.[user] WHERE id=@user_id)
  BEGIN SELECT CAST(''DELETED'' AS varchar(16)) AS status; RETURN; END;

  BEGIN TRY
    BEGIN TRANSACTION;
    -- Xóa child-first các bảng Gift Lifecycle V015
    DELETE dbo.GiftFollowups WHERE user_id=@user_id;
    DELETE dbo.GiftDeliveryEvents WHERE user_id=@user_id;
    DELETE dbo.GiftDeliveries WHERE user_id=@user_id;
    DELETE dbo.GiftItems WHERE user_id=@user_id;

    -- Xóa legacy UserGifts
    DELETE dbo.UserGifts WHERE user_id=@user_id;

    -- Xóa tương tác, sự kiện và nhắc lịch
    DELETE dbo.InteractionNotes WHERE user_id=@user_id;
    DELETE dbo.EventParticipants WHERE user_id=@user_id;
    DELETE dbo.EventCompletions WHERE user_id=@user_id;
    DELETE dbo.ReminderDeliveries WHERE user_id=@user_id;
    DELETE dbo.SchedulesEvents WHERE user_id=@user_id;
    DELETE dbo.UserEventTypes WHERE user_id=@user_id;
    DELETE dbo.UserEventTypeSeedState WHERE user_id=@user_id;
    DELETE dbo.UserReminderOffsets WHERE user_id=@user_id;

    -- Xóa người thân và nhóm
    DELETE dbo.RelativeTags WHERE user_id=@user_id;
    DELETE dbo.Relatives WHERE user_id=@user_id;
    DELETE dbo.RelationshipGroups WHERE user_id=@user_id;

    -- Xóa cấu hình, consent và thông tin tài khoản Better-Auth
    DELETE dbo.ConsentRecords WHERE user_id=@user_id;
    DELETE dbo.UserSettings WHERE user_id=@user_id;
    DELETE dbo.account WHERE userId=@user_id;
    DELETE dbo.verification WHERE value=@user_id;
    DELETE dbo.[session] WHERE userId=@user_id;
    DELETE dbo.[user] WHERE id=@user_id;
    COMMIT TRANSACTION;
    SELECT CAST(''DELETED'' AS varchar(16)) AS status;
  END TRY
  BEGIN CATCH
    IF XACT_STATE() <> 0 ROLLBACK TRANSACTION;
    SELECT CAST(''PENDING'' AS varchar(16)) AS status;
  END CATCH;
END');
GRANT EXECUTE ON dbo.RequestAndDeleteAccount TO memoha_runtime;

-- ----------------------------------------------------------------------------
-- 10. THỦ TỤC ADMIN XÓA TÀI KHOẢN (dbo.AdminDeleteAccount)
-- ----------------------------------------------------------------------------
EXEC(N'CREATE OR ALTER PROCEDURE dbo.AdminDeleteAccount
  @admin_user_id varchar(36),
  @target_user_id varchar(36),
  @reason nvarchar(500) = NULL
WITH EXECUTE AS OWNER
AS
BEGIN
  SET NOCOUNT ON;

  -- 1. Self-protection check
  IF LOWER(@admin_user_id) = LOWER(@target_user_id)
    THROW 51020, N''Không thể tự xóa tài khoản của chính mình.'', 1;

  BEGIN TRANSACTION;
  BEGIN TRY

  -- 2. Concurrency-Safe Last-Admin Guard
  DECLARE @target_role varchar(16);
  SELECT @target_role = app_role FROM dbo.[user] WITH (UPDLOCK, HOLDLOCK) WHERE id = @target_user_id;

  IF @target_role = ''CATALOG_ADMIN''
  BEGIN
    DECLARE @active_admins int;
    SELECT @active_admins = COUNT(1)
    FROM dbo.[user] WITH (UPDLOCK, HOLDLOCK)
    WHERE app_role = ''CATALOG_ADMIN'' AND account_status = ''ACTIVE'' AND id <> @target_user_id;

    IF @active_admins < 1
      THROW 51021, N''Hệ thống phải có ít nhất một Quản trị viên đang hoạt động. Không thể xóa Quản trị viên cuối cùng.'', 1;
  END;

  -- Pha 1: Đánh dấu DELETION_PENDING và thu hồi phiên
  UPDATE dbo.[user]
  SET account_status = ''DELETION_PENDING'', updatedAt = SYSUTCDATETIME()
  WHERE id = @target_user_id;

  DELETE FROM dbo.[session] WHERE userId = @target_user_id;

  COMMIT TRANSACTION;
  END TRY
  BEGIN CATCH
    IF XACT_STATE() <> 0 ROLLBACK TRANSACTION;
    THROW;
  END CATCH;

  -- Pha 2: Dọn dẹp dữ liệu con (Child-first Purge)
  BEGIN TRY
    BEGIN TRANSACTION;

    -- Xóa các bảng liên quan đến quà tặng V015 và legacy
    DELETE FROM dbo.GiftFollowups WHERE user_id = @target_user_id;
    DELETE FROM dbo.GiftDeliveryEvents WHERE user_id = @target_user_id;
    DELETE FROM dbo.GiftDeliveries WHERE user_id = @target_user_id;
    DELETE FROM dbo.GiftItems WHERE user_id = @target_user_id;
    DELETE FROM dbo.UserGifts WHERE user_id = @target_user_id;

    -- Xóa tương tác, sự kiện và nhắc lịch
    DELETE FROM dbo.InteractionNotes WHERE user_id = @target_user_id;
    DELETE FROM dbo.EventParticipants WHERE user_id = @target_user_id;
    DELETE FROM dbo.EventCompletions WHERE user_id = @target_user_id;
    DELETE FROM dbo.ReminderDeliveries WHERE user_id = @target_user_id;
    DELETE FROM dbo.SchedulesEvents WHERE user_id = @target_user_id;
    DELETE FROM dbo.UserEventTypes WHERE user_id = @target_user_id;
    DELETE FROM dbo.UserEventTypeSeedState WHERE user_id = @target_user_id;
    DELETE FROM dbo.UserReminderOffsets WHERE user_id = @target_user_id;

    -- Xóa người thân và nhóm
    DELETE FROM dbo.RelativeTags WHERE user_id = @target_user_id;
    DELETE FROM dbo.RelationshipGroups WHERE user_id = @target_user_id;
    DELETE FROM dbo.Relatives WHERE user_id = @target_user_id;

    -- Xóa cấu hình và sự đồng thuận
    DELETE FROM dbo.ConsentRecords WHERE user_id = @target_user_id;
    DELETE FROM dbo.UserSettings WHERE user_id = @target_user_id;

    -- Ghi nhật ký kiểm toán trước khi xóa user cha
    IF OBJECT_ID(''dbo.AdminAuditLog'', ''U'') IS NOT NULL
      INSERT INTO dbo.AdminAuditLog (admin_id, target_id, action, reason)
      VALUES (@admin_user_id, @target_user_id, ''DELETE_ACCOUNT'', @reason);

    -- Xóa bản ghi định danh Better-Auth
    DELETE FROM dbo.account WHERE userId = @target_user_id;
    DELETE FROM dbo.verification WHERE value = @target_user_id;
    DELETE FROM dbo.[session] WHERE userId = @target_user_id;
    DELETE FROM dbo.[user] WHERE id = @target_user_id;

    COMMIT TRANSACTION;
    SELECT CAST(''DELETED'' AS varchar(16)) AS status;
  END TRY
  BEGIN CATCH
    IF XACT_STATE() <> 0 ROLLBACK TRANSACTION;
    SELECT CAST(''PENDING'' AS varchar(16)) AS status;
  END CATCH;
END');
GRANT EXECUTE ON dbo.AdminDeleteAccount TO memoha_auth;

-- ----------------------------------------------------------------------------
-- 11. THỦ TỤC XÓA SỰ KIỆN CHILD-FIRST (dbo.DeleteEvent)
-- ----------------------------------------------------------------------------
EXEC(N'CREATE OR ALTER PROCEDURE dbo.DeleteEvent
  @user_id varchar(36),
  @event_id uniqueidentifier
WITH EXECUTE AS OWNER
AS
BEGIN
  SET NOCOUNT ON;
  DECLARE @context_user varchar(36) = CONVERT(varchar(36), SESSION_CONTEXT(N''user_id''));
  IF @context_user IS NULL OR LOWER(@context_user) <> LOWER(@user_id)
    THROW 51200, ''Event owner does not match session context'', 1;

  DECLARE @owns_transaction bit = 0;
  IF @@TRANCOUNT = 0 BEGIN BEGIN TRANSACTION; SET @owns_transaction = 1; END
  ELSE SAVE TRANSACTION DeleteEventSave;
  BEGIN TRY
    -- 1. Xóa followups gắn với event này
    DELETE FROM dbo.GiftFollowups WHERE user_id = @user_id AND event_id = @event_id;

    -- 2. Gỡ liên kết sự kiện khỏi GiftDeliveryEvents (BẢO TOÀN GiftDeliveries và GiftItems)
    DELETE FROM dbo.GiftDeliveryEvents WHERE user_id = @user_id AND event_id = @event_id;

    -- 3. Cập nhật legacy UserGifts nếu có tham chiếu
    UPDATE dbo.UserGifts SET event_id = NULL, updated_at = SYSUTCDATETIME()
    WHERE user_id = @user_id AND event_id = @event_id;

    -- 4. Xóa reminders, completions, participants và sự kiện
    DELETE FROM dbo.ReminderDeliveries WHERE user_id = @user_id AND event_id = @event_id;
    DELETE FROM dbo.EventCompletions WHERE user_id = @user_id AND event_id = @event_id;
    DELETE FROM dbo.EventParticipants WHERE user_id = @user_id AND event_id = @event_id;
    DELETE FROM dbo.SchedulesEvents WHERE user_id = @user_id AND event_id = @event_id;

    IF @owns_transaction = 1 COMMIT TRANSACTION;
  END TRY
  BEGIN CATCH
    IF @owns_transaction = 1 AND XACT_STATE() <> 0 ROLLBACK TRANSACTION;
    ELSE IF @owns_transaction = 0 AND XACT_STATE() = 1 ROLLBACK TRANSACTION DeleteEventSave;
    THROW;
  END CATCH;
END');
GRANT EXECUTE ON dbo.DeleteEvent TO memoha_runtime;
```

---

## 3. Quyết định xóa người thân có lịch sử tặng quà

**PO đã chốt: còn quà gắn với người thân thì ẩn người thân; hết quà thì xóa cứng.** "Còn quà" nghĩa là tồn tại **bất kỳ** `GiftDeliveries` của `(user_id,relative_id)` ở mọi status, kể cả `is_archived=1`, hoặc còn `UserGifts` legacy cho cặp đó. Không đếm `GiftItems` độc lập chưa gắn recipient. Chỉ xóa cứng khi **không còn bản ghi nào** ở cả hai bảng; archive không làm thỏa điều kiện này. Câu "không còn quà chưa archive" trong cách hiểu ban đầu của PM không đúng với FK và yêu cầu giữ lịch sử. FK `(user_id,relative_id)` giữ `NO ACTION`; không dùng `SET NULL` vì chỉ xóa cứng khi không còn tham chiếu. Snapshot `recipient_name_snapshot` lưu tại mỗi delivery để lịch sử không phụ thuộc tên hiện tại của hồ sơ đã ẩn; vẫn là dữ liệu cá nhân và phải xóa cùng account.

- `DeleteRelative`: trong một transaction khóa dòng `Relatives` bằng `UPDLOCK,HOLDLOCK`. Nếu có delivery hoặc legacy gift, chỉ đặt `is_hidden=1, deleted_at=UTC` và trả `HIDDEN`; lặp lại trả `HIDDEN` mà không đổi mốc. Nếu không có gift record, dọn notes/participants/tags → Relative và trả `DELETED`. Không có lệnh DELETE trên `GiftDeliveries`/`UserGifts` trong proc này. Không xóa `GiftItems` độc lập hoặc gift history của recipient khác. API `DELETE /api/relatives/{id}` trả 200 `{status:"HIDDEN"|"DELETED"}`; GET/list thường trả 404/không chứa Relative đã ẩn. Bản ghi đã ẩn không được tạo gift/event/note mới; service kiểm tra `is_hidden=0` dưới khóa cùng parent trước write. Khóa parent và FK giúp tránh race tạo gift lúc xóa.
- Read model: `listRelatives`, search, relationship-group count, Home/dashboard, recommendation và reminder candidate đều thêm `r.is_hidden=0`. Sự kiện có nhiều participant chỉ bỏ recipient đã ẩn khỏi kết quả/nhắc lịch, không xóa cả event. Gift history cùng tenant vẫn hiển thị `recipient_name_snapshot`; account export gồm cả relative đã ẩn. RLS tiếp tục lọc theo `user_id`, không dùng `is_hidden` làm security predicate.
- Rollback code: phiên bản ứng dụng cũ chưa biết `is_hidden`, sẽ làm lộ hồ sơ đã ẩn trong danh sách. Sau khi có relative ẩn, không rollback thẳng sang code cũ; phải roll-forward hoặc thêm compatibility filter được kiểm thử. Không drop hai cột ẩn/snapshot khi dữ liệu đã được ghi.
- `RequestAndDeleteAccount` (V010/V011/V014): xóa **toàn bộ tài khoản theo yêu cầu chủ tài khoản**, kể cả gift history, theo thứ tự child-first trong tài liệu này; không gọi `DeleteRelative` và không áp nhánh soft-hide. Luồng purge không được giữ dữ liệu quà có PII sau khi user bị xóa.
- `AdminDeleteAccount` (V016): vẫn giữ hai pha `DELETION_PENDING`/purge và xóa gift history trong pha purge; không gọi `DeleteRelative`, không áp nhánh soft-hide. Lỗi purge để trạng thái pending/retry theo contract NHA-28.
- `DeleteEvent`: gỡ followup và liên kết sự kiện, giữ delivery/item `GIFTED`; `relative_id` còn nguyên nên FK hợp lệ. Các thủ tục cũ chỉ được thay bằng `CREATE OR ALTER` trong V015 cộng dồn; không sửa V010/V011/V014/V016 đã áp.
- RLS/backfill: `Relatives` đã có `dbo.TenantAccess(user_id)`; hai cột ẩn kế thừa policy đó. Bốn bảng gift mới giữ cùng predicate. Backfill `recipient_name_snapshot` từ `Relatives.full_name`, giữ `relative_id` thật và không bỏ qua `GIVEN→GIFTED`; thiếu recipient làm migration abort. `UserGifts` vẫn là snapshot read-only, được tính vào điều kiện ẩn và phải xóa khi purge account. API gift history có thể đọc recipient đã ẩn trong cùng tenant nhưng không trả hồ sơ private_note/tags; xuất dữ liệu tài khoản phải bao gồm cả hồ sơ đã ẩn và snapshot tên. Sau cutover, mọi đường xóa relative phải gọi proc mới.
- Quyền xóa dữ liệu: `docs/privacy-policy.vi.md` phải nói rõ thao tác xóa riêng người thân có gift record chỉ ẩn khỏi màn thông thường; hồ sơ, delivery, recipient snapshot, sự kiện/ghi chú liên quan vẫn lưu trong tài khoản và được đưa vào export/xóa cùng tài khoản. Chỉ khi không còn gift record mới xóa cứng người thân. Không gọi thao tác ẩn là xóa dữ liệu cá nhân. Backup retention vẫn `[CẦN CHỐT]`; chính sách là dự thảo cần privacy/legal review trước công bố.

## 4. RÀNG BUỘC VỀ TAG SỞ THÍCH (TAG POLICY NHA-16)

- **Quyết định PO (NHA-16 / SPEC v1.3 AC-02.1):**
  - Tuyệt đối **KHÔNG** tạo thêm cột, bảng hay lưu trữ các giá trị riêng lẻ cho Size áo quần, Size giày dép, Nhãn hiệu yêu thích (Brand) hay Đồ uống (Drink).
  - Sử dụng tag chung duy nhất mang tên **`Khác`** trong bảng `dbo.RelativeTags` hiện hữu:
    - `tag_type`: `'LIKE'`
    - `tag_text`: `N'Khác'`
    - `normalized_tag`: `N'khac'`
  - Tag này chỉ dùng để hiển thị mức độ nhận biết trên bảng sở thích (Preference panel) ở giao diện người dùng, không tham gia vào thuật toán tính điểm gợi ý quà tặng (`Gift Recommendations`).
