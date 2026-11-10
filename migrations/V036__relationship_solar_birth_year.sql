-- Legacy month/day-only and lunar birthdays remain unchanged; new API writes require a full solar date.
IF COL_LENGTH(N'dbo.Relatives', N'solar_year') IS NULL
  ALTER TABLE dbo.Relatives ADD solar_year smallint NULL;

IF NOT EXISTS (
  SELECT 1 FROM sys.check_constraints
  WHERE name = N'CK_Relatives_solar_year' AND parent_object_id = OBJECT_ID(N'dbo.Relatives')
)
  EXEC(N'ALTER TABLE dbo.Relatives WITH CHECK ADD CONSTRAINT CK_Relatives_solar_year CHECK (
    solar_year IS NULL OR (
      birthday_calendar IS NOT NULL AND birthday_calendar = ''SOLAR''
      AND solar_year BETWEEN 1 AND 9999
      AND solar_month IS NOT NULL AND solar_day IS NOT NULL
      AND TRY_CONVERT(date,
        RIGHT(''0000'' + CONVERT(varchar(4), solar_year), 4)
        + RIGHT(''00'' + CONVERT(varchar(2), solar_month), 2)
        + RIGHT(''00'' + CONVERT(varchar(2), solar_day), 2), 112) IS NOT NULL
    )
  )');
