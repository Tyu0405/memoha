REVOKE SELECT, INSERT, UPDATE, DELETE ON dbo.ReminderDeliveries FROM memoha_runtime;
EXEC(N'CREATE PROCEDURE dbo.ManageReminderDeliveries
  @action varchar(8),
  @user_id varchar(36),
  @event_id uniqueidentifier = NULL,
  @occurrence_date date = NULL,
  @due_at_14 datetime2(3) = NULL,
  @due_at_7 datetime2(3) = NULL,
  @due_at_1 datetime2(3) = NULL
WITH EXECUTE AS OWNER
AS
BEGIN
  SET NOCOUNT ON;
  DECLARE @context_user varchar(36) = CONVERT(varchar(36), SESSION_CONTEXT(N''user_id''));
  IF @context_user IS NULL OR LOWER(@context_user) <> LOWER(@user_id)
    THROW 51000, ''Reminder owner does not match session context'', 1;

  IF @action = ''GET''
  BEGIN
    SELECT reminder_id, event_id,
      CONVERT(varchar(10), occurrence_date, 23) AS occurrence_date,
      offset_days, status, due_at_utc, sent_at_utc
    FROM dbo.ReminderDeliveries
    WHERE user_id = @user_id AND event_id = @event_id
    ORDER BY due_at_utc ASC, offset_days DESC;
    RETURN;
  END;

  IF @action = ''CANCEL''
  BEGIN
    UPDATE dbo.ReminderDeliveries
      SET status = ''SKIPPED'', updated_at = SYSUTCDATETIME()
    WHERE user_id = @user_id AND status = ''PENDING''
      AND (@event_id IS NULL OR event_id = @event_id);
    RETURN;
  END;

  IF @action = ''SYNC''
  BEGIN
    IF @event_id IS NULL
      THROW 51001, ''Event is required'', 1;
    IF NOT EXISTS (SELECT 1 FROM dbo.SchedulesEvents WHERE event_id = @event_id AND user_id = @user_id)
      THROW 51002, ''Event owner mismatch'', 1;

    DELETE dbo.ReminderDeliveries
    WHERE user_id = @user_id AND event_id = @event_id
      AND status = ''PENDING'' AND (@occurrence_date IS NULL OR occurrence_date <> @occurrence_date);

    IF @occurrence_date IS NOT NULL AND @due_at_14 IS NOT NULL AND NOT EXISTS (SELECT 1 FROM dbo.ReminderDeliveries WHERE event_id=@event_id AND occurrence_date=@occurrence_date AND offset_days=14)
      INSERT dbo.ReminderDeliveries(user_id,event_id,occurrence_date,offset_days,status,due_at_utc)
      VALUES(@user_id,@event_id,@occurrence_date,14,''PENDING'',@due_at_14);
    IF @occurrence_date IS NOT NULL AND @due_at_7 IS NOT NULL AND NOT EXISTS (SELECT 1 FROM dbo.ReminderDeliveries WHERE event_id=@event_id AND occurrence_date=@occurrence_date AND offset_days=7)
      INSERT dbo.ReminderDeliveries(user_id,event_id,occurrence_date,offset_days,status,due_at_utc)
      VALUES(@user_id,@event_id,@occurrence_date,7,''PENDING'',@due_at_7);
    IF @occurrence_date IS NOT NULL AND @due_at_1 IS NOT NULL AND NOT EXISTS (SELECT 1 FROM dbo.ReminderDeliveries WHERE event_id=@event_id AND occurrence_date=@occurrence_date AND offset_days=1)
      INSERT dbo.ReminderDeliveries(user_id,event_id,occurrence_date,offset_days,status,due_at_utc)
      VALUES(@user_id,@event_id,@occurrence_date,1,''PENDING'',@due_at_1);
    RETURN;
  END;

  THROW 51003, ''Unsupported reminder operation'', 1;
END');
GRANT EXECUTE ON dbo.ManageReminderDeliveries TO memoha_runtime;
