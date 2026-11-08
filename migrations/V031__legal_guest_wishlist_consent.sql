-- =============================================================================
-- Migration V031: Lưu vết đồng ý của khách trên Public Wishlist (Legal Consent Gate)
-- Luật 91/2025/QH15 & NĐ 356/2025/NĐ-CP: Bắt buộc ghi nhận thời điểm và phiên bản đồng ý
-- =============================================================================

ALTER TABLE dbo.RelativeWishlistLinks
  ADD guest_consent_at datetime2(3) NULL,
      guest_consent_policy_version varchar(32) NULL;

EXEC(N'CREATE OR ALTER PROCEDURE dbo.SubmitPublicWishlistSelection
  @share_token varchar(64),
  @selected_item_ids_json nvarchar(max),
  @guest_note nvarchar(500) = NULL,
  @guest_consent_accepted bit = 0,
  @guest_consent_policy_version varchar(32) = ''2026-11-v1''
WITH EXECUTE AS OWNER
AS
BEGIN
  SET NOCOUNT ON;

  -- 1. Chặn ngay tại mức Database nếu khách chưa đồng ý xử lý dữ liệu
  IF @guest_consent_accepted <> 1
    THROW 50400, N''Vui lòng đồng ý cho phép xử lý lựa chọn quà và lời nhắn trước khi gửi.'', 1;

  DECLARE @clean_token varchar(64) = LTRIM(RTRIM(ISNULL(@share_token, '''')));
  IF LEN(@clean_token) < 24
    THROW 51071, N''Wishlist token is invalid.'', 1;
  IF @selected_item_ids_json IS NULL OR ISJSON(@selected_item_ids_json) <> 1 OR LEFT(LTRIM(@selected_item_ids_json), 1) <> N''[''
    THROW 51072, N''Selected items must be a JSON array.'', 1;

  DECLARE @prev_user_id nvarchar(4000) = TRY_CONVERT(nvarchar(4000), SESSION_CONTEXT(N''user_id''));
  DECLARE @owner_user_id varchar(36) = NULL;

  -- Tra cứu O(1) qua bảng ánh xạ mỏng không gắn RLS
  SELECT TOP (1) @owner_user_id = user_id
  FROM dbo.WishlistTokenOwners
  WHERE share_token = @clean_token;

  IF @owner_user_id IS NULL
  BEGIN
    EXEC sys.sp_set_session_context @key = N''user_id'', @value = @prev_user_id;
    THROW 51073, N''Wishlist link not found.'', 1;
  END;

  DECLARE @owns_tx bit = 0;
  IF @@TRANCOUNT = 0 BEGIN BEGIN TRANSACTION; SET @owns_tx = 1; END
  ELSE SAVE TRANSACTION SubmitWishlistSave;

  BEGIN TRY
    EXEC sys.sp_set_session_context @key = N''user_id'', @value = @owner_user_id;

    DECLARE @wishlist_id uniqueidentifier,
            @relative_id uniqueidentifier,
            @recipient_name nvarchar(255),
            @occasion_label nvarchar(120),
            @candidates_json nvarchar(max),
            @status varchar(16),
            @expires_at datetime2(3);

    SELECT
      @wishlist_id = w.wishlist_id,
      @relative_id = w.relative_id,
      @recipient_name = r.full_name,
      @occasion_label = w.occasion_label,
      @candidates_json = w.candidate_item_ids_json,
      @status = w.status,
      @expires_at = w.expires_at
    FROM dbo.RelativeWishlistLinks w WITH (UPDLOCK, HOLDLOCK)
    JOIN dbo.Relatives r ON r.user_id = w.user_id AND r.relative_id = w.relative_id
    WHERE w.share_token = @clean_token;

    IF @wishlist_id IS NULL
      THROW 51073, N''Wishlist link not found.'', 1;
    IF @status = ''REVOKED'' OR @expires_at <= SYSUTCDATETIME()
      THROW 51074, N''Wishlist link has expired.'', 1;

    DECLARE @selected TABLE (catalog_item_id uniqueidentifier PRIMARY KEY);
    INSERT INTO @selected(catalog_item_id)
    SELECT DISTINCT TRY_CONVERT(uniqueidentifier, s.[value])
    FROM OPENJSON(@selected_item_ids_json) s
    JOIN OPENJSON(@candidates_json) c ON TRY_CONVERT(uniqueidentifier, c.[value]) = TRY_CONVERT(uniqueidentifier, s.[value])
    WHERE TRY_CONVERT(uniqueidentifier, s.[value]) IS NOT NULL;

    DECLARE @sel_count int = (SELECT COUNT(*) FROM @selected);
    IF @sel_count NOT BETWEEN 1 AND 5
      THROW 51075, N''Please select between 1 and 5 valid gifts from the wishlist.'', 1;

    -- Chuẩn hóa thành mảng chuỗi JSON phẳng từ danh sách đã qua lọc giao tập
    DECLARE @clean_selected_json nvarchar(max);
    SET @clean_selected_json = N''['' + ISNULL((
      SELECT STRING_AGG(N''"'' + LOWER(CONVERT(nvarchar(36), catalog_item_id)) + N''"'', N'','')
      FROM @selected
    ), N'''') + N'']'';

    UPDATE dbo.RelativeWishlistLinks
    SET selected_item_ids_json = @clean_selected_json,
        guest_note = NULLIF(LTRIM(RTRIM(@guest_note)), N''''),
        status = ''SUBMITTED'',
        responded_at = SYSUTCDATETIME(),
        guest_consent_at = SYSUTCDATETIME(),
        guest_consent_policy_version = ISNULL(@guest_consent_policy_version, ''2026-11-v1''),
        updated_at = SYSUTCDATETIME()
    WHERE wishlist_id = @wishlist_id;

    -- Xóa các ý tưởng cũ được tạo tự động từ chính Wishlist này (nếu người thân gửi lại lần 2)
    DELETE d
    FROM dbo.GiftDeliveries d
    JOIN dbo.GiftItems i ON i.user_id = d.user_id AND i.gift_id = d.gift_id
    WHERE d.user_id = @owner_user_id
      AND d.relative_id = @relative_id
      AND d.status = ''IDEA''
      AND i.notes LIKE N''%[WISHLIST_SELECTED]%'';

    DELETE i
    FROM dbo.GiftItems i
    WHERE i.user_id = @owner_user_id
      AND i.notes LIKE N''%[WISHLIST_SELECTED]%''
      AND NOT EXISTS (SELECT 1 FROM dbo.GiftDeliveries d WHERE d.user_id = i.user_id AND d.gift_id = i.gift_id);

    -- Đồng bộ từng món quà được người thân chọn vào GiftItems + GiftDeliveries (trạng thái IDEA)
    DECLARE @item_id uniqueidentifier,
            @gift_title nvarchar(255),
            @gift_url nvarchar(2048),
            @gift_img nvarchar(2048),
            @new_gift_id uniqueidentifier,
            @note_text nvarchar(1000);

    SET @note_text = N''[WISHLIST_SELECTED] Người thân đã chọn qua Wishlist'' +
      CASE WHEN NULLIF(LTRIM(RTRIM(@guest_note)), N'''') IS NOT NULL
           THEN N'': '' + LTRIM(RTRIM(@guest_note))
           ELSE N'''' END;

    DECLARE sel_cur CURSOR LOCAL FAST_FORWARD FOR
      SELECT s.catalog_item_id, g.title, g.affiliate_url, g.image_url
      FROM @selected s
      JOIN dbo.CatalogGifts g ON g.catalog_item_id = s.catalog_item_id;
    OPEN sel_cur;
    FETCH NEXT FROM sel_cur INTO @item_id, @gift_title, @gift_url, @gift_img;
    WHILE @@FETCH_STATUS = 0
    BEGIN
      SET @new_gift_id = NEWID();
      INSERT INTO dbo.GiftItems (
        gift_id, user_id, catalog_item_id, gift_name_snapshot, direct_product_url,
        target_occasion, notes, image_url
      )
      VALUES (
        @new_gift_id, @owner_user_id, @item_id, @gift_title, @gift_url,
        @occasion_label, LEFT(@note_text, 1000), @gift_img
      );

      INSERT INTO dbo.GiftDeliveries (
        delivery_id, user_id, gift_id, relative_id, recipient_name_snapshot, status
      )
      VALUES (
        NEWID(), @owner_user_id, @new_gift_id, @relative_id, @recipient_name, ''IDEA''
      );

      FETCH NEXT FROM sel_cur INTO @item_id, @gift_title, @gift_url, @gift_img;
    END;

    CLOSE sel_cur;
    DEALLOCATE sel_cur;

    IF @owns_tx = 1 COMMIT TRANSACTION;
    EXEC sys.sp_set_session_context @key = N''user_id'', @value = @prev_user_id;

    SELECT
      @wishlist_id AS wishlist_id,
      @sel_count AS selected_count,
      SYSUTCDATETIME() AS responded_at;
  END TRY
  BEGIN CATCH
    IF @owns_tx = 1 AND XACT_STATE() <> 0 ROLLBACK TRANSACTION;
    ELSE IF @owns_tx = 0 AND XACT_STATE() = 1 ROLLBACK TRANSACTION SubmitWishlistSave;
    EXEC sys.sp_set_session_context @key = N''user_id'', @value = @prev_user_id;
    THROW;
  END CATCH;
END');

GRANT EXECUTE ON dbo.SubmitPublicWishlistSelection TO memoha_runtime;
