CREATE ROLE memoha_worker AUTHORIZATION dbo;
GRANT SELECT (id, name, email) ON dbo.[user] TO memoha_worker;
GRANT SELECT ON dbo.UserSettings TO memoha_worker;
GRANT SELECT ON dbo.SchedulesEvents TO memoha_worker;
GRANT SELECT, UPDATE ON dbo.ReminderDeliveries TO memoha_worker;
