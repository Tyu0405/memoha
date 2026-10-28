const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SYNTHETIC_EMAIL = /^memoha-perf-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}@example\.test$/i;

export function assertSyntheticAccounts(sessions, users) {
  const sessionIds = sessions.map(({ userId }) => userId.toLowerCase());
  const userIds = users.map(({ id }) => id.toLowerCase());
  if (sessions.length !== 20 || users.length !== 20 || sessionIds.some(id => !UUID.test(id)) || new Set(sessionIds).size !== 20 ||
      userIds.some(id => !UUID.test(id)) || new Set(userIds).size !== 20 || sessionIds.some(id => !userIds.includes(id)) ||
      users.some(({ email }) => !SYNTHETIC_EMAIL.test(email))) {
    throw new Error("Invalid synthetic account set; refusing to delete data");
  }
  return true;
}
