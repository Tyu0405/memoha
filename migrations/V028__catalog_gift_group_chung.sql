IF EXISTS (
  SELECT 1
  FROM sys.check_constraints
  WHERE name = 'CK_CatalogGiftGroups_group'
    AND parent_object_id = OBJECT_ID('dbo.CatalogGiftGroups')
)
BEGIN
  ALTER TABLE dbo.CatalogGiftGroups DROP CONSTRAINT CK_CatalogGiftGroups_group;
END;

ALTER TABLE dbo.CatalogGiftGroups ADD CONSTRAINT CK_CatalogGiftGroups_group CHECK (
  relationship_group IN (
    N'Chung',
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
