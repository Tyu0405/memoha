const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;

export function shouldSuggestWarmth(
  groupOrCode: string,
  lastContactAt: Date | null,
  now = new Date()
): boolean {
  if (groupOrCode !== "CLOSE_FRIEND" && groupOrCode !== "Bạn thân") {
    return false;
  }

  if (!lastContactAt) {
    return true;
  }

  const contactTime = new Date(lastContactAt).getTime();
  const currentTime = now.getTime();
  const diff = currentTime - contactTime;

  if (diff < 0) {
    return false;
  }

  return diff > THIRTY_DAYS_MS;
}
