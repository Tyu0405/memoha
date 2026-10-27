import type { RelationshipGroup } from "../relationships/types.ts";

const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;

export function shouldSuggestWarmth(
  group: RelationshipGroup,
  lastContactAt: Date | null,
  now = new Date()
): boolean {
  if (group !== "Bạn thân") {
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
