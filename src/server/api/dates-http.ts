import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import type { ZodType } from "zod";
import { requireActiveActor } from "../auth/require-user.ts";
import { DatesError, validationError } from "../../features/dates/errors.ts";

type ActiveActor = Awaited<ReturnType<typeof requireActiveActor>>;
type RouteWork = (actor: ActiveActor) => Promise<Response>;

export async function withDatesActor(request: Request, work: RouteWork): Promise<Response> {
  const requestId = randomUUID();
  try {
    const actor = await requireActiveActor(request.headers);
    if (actor.role !== "USER") throw new DatesError("FORBIDDEN", 403, "A user account is required.");
    return await work(actor);
  } catch (error) {
    if (error instanceof DatesError) {
      return NextResponse.json({
        error: { code: error.code, message: error.message, ...(error.fieldErrors ? { fieldErrors: error.fieldErrors } : {}), requestId },
      }, { status: error.status });
    }
    const statusCode = error && typeof error === "object" && "statusCode" in error ? Number(error.statusCode) : 500;
    if (statusCode === 401 || statusCode === 403) {
      return NextResponse.json({
        error: { code: statusCode === 401 ? "UNAUTHENTICATED" : "FORBIDDEN", message: statusCode === 401 ? "Sign in is required." : "This account cannot access dates.", requestId },
      }, { status: statusCode });
    }
    console.error("DATES_REQUEST_FAILED", requestId, error instanceof Error ? error.name : "UnknownError");
    return NextResponse.json({ error: { code: "INTERNAL_ERROR", message: "The request could not be completed.", requestId } }, { status: 500 });
  }
}

export async function parseJson<T>(request: Request, schema: ZodType<T>): Promise<T> {
  let value: unknown;
  try { value = await request.json(); }
  catch { throw new DatesError("INVALID_REQUEST", 400, "A JSON request body is required."); }
  const result = schema.safeParse(value);
  if (!result.success) {
    throw validationError(result.error.issues.map((issue: { path: PropertyKey[]; message: string }) => ({ path: issue.path, message: issue.message })));
  }
  return result.data as T;
}

export function parsePath<T>(schema: { safeParse(value: unknown): any }, value: unknown): T {
  const result = schema.safeParse(value);
  if (!result.success) throw new DatesError("INVALID_REQUEST", 400, "The route identifier is invalid.");
  return result.data as T;
}

export function jsonWithEtag(body: unknown, etag: string, status = 200) {
  return NextResponse.json(body, { status, headers: { ETag: etag, "Cache-Control": "private, no-store" } });
}

export function noContent(etag?: string) {
  return new Response(null, { status: 204, headers: { ...(etag ? { ETag: etag } : {}), "Cache-Control": "private, no-store" } });
}

