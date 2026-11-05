-- V018: mark special persons (main characters) of an event.
-- A special person is a participant with is_special = 1; regular
-- "Người liên quan" participants keep is_special = 0.
ALTER TABLE dbo.EventParticipants
  ADD is_special bit NOT NULL
  CONSTRAINT DF_EventParticipants_is_special DEFAULT 0;
