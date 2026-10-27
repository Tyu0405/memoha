import { withUserContext } from "../../server/db/tenant.ts";
import {
  createRelative,
  getRelative,
  listRelatives,
  updateRelative,
  deleteRelative,
} from "./repository.ts";
import type { Relative, RelativeInput } from "./types.ts";

export async function createRelativeService(
  userId: string,
  input: RelativeInput
): Promise<Relative> {
  return withUserContext(userId, tx => createRelative(tx, userId, input));
}

export async function getRelativeService(
  userId: string,
  relativeId: string
): Promise<Relative | null> {
  return withUserContext(userId, tx => getRelative(tx, userId, relativeId));
}

export async function listRelativesService(
  userId: string,
  options?: { group?: string }
): Promise<Relative[]> {
  return withUserContext(userId, tx => listRelatives(tx, userId, options));
}

export async function updateRelativeService(
  userId: string,
  relativeId: string,
  input: Partial<RelativeInput>
): Promise<Relative | null> {
  return withUserContext(userId, tx => updateRelative(tx, userId, relativeId, input));
}

export async function deleteRelativeService(
  userId: string,
  relativeId: string
): Promise<boolean> {
  return withUserContext(userId, tx => deleteRelative(tx, userId, relativeId));
}
