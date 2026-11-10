import { withUserContext } from "../../server/db/tenant.ts";
import {
  createInteractionType,
  deleteInteraction,
  deleteInteractionType,
  getInteractionById,
  listInteractions,
  listInteractionTypes,
  recordInteraction,
  recordInteractionWithReplay,
  updateInteraction,
  updateInteractionType,
  type RecordInteractionOptions,
  type RecordInteractionResult,
} from "./repository.ts";
import type {
  InteractionNote,
  InteractionType,
  ListInteractionsQuery,
  ListInteractionsResult,
  RecordInteractionInput,
} from "./types.ts";

export async function listInteractionTypesService(userId: string): Promise<InteractionType[]> {
  return withUserContext(userId, (tx) => listInteractionTypes(tx, userId));
}

export async function createInteractionTypeService(
  userId: string,
  data: { name: string; icon: string }
): Promise<InteractionType> {
  return withUserContext(userId, (tx) => createInteractionType(tx, userId, data));
}

export async function updateInteractionTypeService(
  userId: string,
  typeId: string,
  data: { name?: string; icon?: string; isActive?: boolean; sortOrder?: number }
): Promise<InteractionType> {
  return withUserContext(userId, (tx) => updateInteractionType(tx, userId, typeId, data));
}

export async function deleteInteractionTypeService(
  userId: string,
  typeId: string
): Promise<{ success: true }> {
  return withUserContext(userId, (tx) => deleteInteractionType(tx, userId, typeId));
}

export async function recordInteractionService(
  userId: string,
  input: RecordInteractionInput,
  options?: RecordInteractionOptions
): Promise<RecordInteractionResult> {
  return withUserContext(userId, (tx) => recordInteractionWithReplay(tx, userId, input, options));
}

export async function listInteractionsService(
  userId: string,
  query?: ListInteractionsQuery | string
): Promise<ListInteractionsResult | InteractionNote[]> {
  if (typeof query === "string") {
    const result = await withUserContext(userId, (tx) => listInteractions(tx, userId, { relativeId: query, pageSize: 50 }));
    return result.items;
  }
  return withUserContext(userId, (tx) => listInteractions(tx, userId, query || {}));
}

export async function getInteractionByIdService(
  userId: string,
  interactionId: string
): Promise<InteractionNote> {
  return withUserContext(userId, (tx) => getInteractionById(tx, userId, interactionId));
}

export async function updateInteractionService(
  userId: string,
  interactionId: string,
  input: RecordInteractionInput
): Promise<InteractionNote> {
  return withUserContext(userId, (tx) => updateInteraction(tx, userId, interactionId, input));
}

export async function deleteInteractionService(
  userId: string,
  interactionId: string
): Promise<{ success: true }> {
  return withUserContext(userId, (tx) => deleteInteraction(tx, userId, interactionId));
}
