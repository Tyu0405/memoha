import { withUserContext } from "../../server/db/tenant.ts";
import {
  recordInteraction,
  listInteractions,
} from "./repository.ts";
import type { InteractionNote, RecordInteractionInput } from "./types.ts";

export async function recordInteractionService(
  userId: string,
  input: RecordInteractionInput
): Promise<InteractionNote> {
  return withUserContext(userId, tx => recordInteraction(tx, userId, input));
}

export async function listInteractionsService(
  userId: string,
  relativeId?: string
): Promise<InteractionNote[]> {
  return withUserContext(userId, tx => listInteractions(tx, userId, relativeId));
}
