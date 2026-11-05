import { withUserContext } from "../../server/db/tenant.ts";
import {
  createRelative,
  getRelative,
  listRelatives,
  updateRelative,
  deleteRelative,
} from "./repository.ts";
import {
  listGroups,
  createGroup,
  updateGroup,
  deleteGroup,
} from "./groups-repository.ts";
import type { Relative, RelativeInput, RelationshipGroupItem } from "./types.ts";

export async function listGroupsService(userId: string): Promise<RelationshipGroupItem[]> {
  return withUserContext(userId, tx => listGroups(tx, userId));
}

export async function createGroupService(userId: string, name: string): Promise<RelationshipGroupItem> {
  return withUserContext(userId, tx => createGroup(tx, userId, name));
}

export async function updateGroupService(userId: string, groupId: string, name: string): Promise<RelationshipGroupItem | null> {
  return withUserContext(userId, tx => updateGroup(tx, userId, groupId, name));
}

export async function deleteGroupService(userId: string, groupId: string): Promise<void> {
  return withUserContext(userId, tx => deleteGroup(tx, userId, groupId));
}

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
  options?: { group?: string; groupId?: string }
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
): Promise<"HIDDEN" | "DELETED" | null> {
  return withUserContext(userId, tx => deleteRelative(tx, userId, relativeId));
}
