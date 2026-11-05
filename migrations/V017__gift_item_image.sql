-- ============================================================================
-- Migration: V017__gift_item_image.sql
-- Description: Add optional thumbnail image URL to gift ideas (GIFT-01 UX)
--              so manual gifts can carry a small preview image like catalog gifts.
-- ============================================================================

-- Idempotent: only add the column when it does not exist yet.
IF NOT EXISTS (
  SELECT 1 FROM sys.columns
  WHERE object_id = OBJECT_ID('dbo.GiftItems')
    AND name = 'image_url'
)
BEGIN
  ALTER TABLE dbo.GiftItems ADD image_url nvarchar(2048) NULL;
END;
