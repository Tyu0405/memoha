IF EXISTS (
  SELECT 1
  FROM sys.check_constraints
  WHERE name = 'CK_CatalogGiftGroups_group'
    AND parent_object_id = OBJECT_ID('dbo.CatalogGiftGroups')
)
BEGIN
  ALTER TABLE dbo.CatalogGiftGroups DROP CONSTRAINT CK_CatalogGiftGroups_group;
END;

IF EXISTS (
  SELECT 1
  FROM sys.key_constraints
  WHERE name = 'PK_CatalogGiftGroups'
    AND parent_object_id = OBJECT_ID('dbo.CatalogGiftGroups')
)
BEGIN
  ALTER TABLE dbo.CatalogGiftGroups DROP CONSTRAINT PK_CatalogGiftGroups;
END;

ALTER TABLE dbo.CatalogGiftGroups ALTER COLUMN relationship_group nvarchar(64) NOT NULL;

ALTER TABLE dbo.CatalogGiftGroups ADD CONSTRAINT PK_CatalogGiftGroups PRIMARY KEY (catalog_item_id, relationship_group);

ALTER TABLE dbo.CatalogGiftGroups ADD CONSTRAINT CK_CatalogGiftGroups_group CHECK (
  relationship_group IN (
    N'Gia đình',
    N'Người thương',
    N'Bạn thân',
    N'Bạn bè',
    N'Đồng nghiệp',
    N'Sếp / Cấp trên',
    N'Đối tác / Khách hàng',
    N'Cấp dưới',
    N'Thầy cô / Mentor',
    N'Người lớn tuổi',
    N'Trẻ em',
    N'Bản thân'
  )
);
