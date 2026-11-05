ALTER TABLE dbo.EventParticipants
  ADD CONSTRAINT UQ_EventParticipants_User_Event_Relative
  UNIQUE (user_id, event_id, relative_id);

ALTER TABLE dbo.UserGifts ADD event_id uniqueidentifier NULL;

ALTER TABLE dbo.UserGifts
  ADD CONSTRAINT FK_UserGifts_EventParticipant
  FOREIGN KEY (user_id, event_id, relative_id)
  REFERENCES dbo.EventParticipants (user_id, event_id, relative_id);

CREATE INDEX IX_UserGifts_user_event_created
  ON dbo.UserGifts (user_id, event_id, created_at DESC, gift_id DESC)
  INCLUDE (relative_id, catalog_item_id, gift_name_snapshot, gift_status, target_occasion, given_at);
