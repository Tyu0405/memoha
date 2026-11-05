export class DatesError extends Error {
  constructor(readonly code: string, readonly status: number, message: string, readonly fieldErrors?: Record<string, string[]>) {
    super(message);
    this.name = "DatesError";
  }
}

export function staleIfMatch(actual: Buffer, header: string | null) {
  if (!header) throw new DatesError("PRECONDITION_REQUIRED", 428, "If-Match is required for this change.");
  let expected = header.trim();
  if (expected.startsWith("W/")) expected = expected.slice(2);
  if (expected.startsWith('"') && expected.endsWith('"')) expected = expected.slice(1, -1);
  if (expected !== actual.toString("base64")) throw new DatesError("STALE_VERSION", 409, "This journey changed elsewhere. Reload it before saving.");
}

export function validationError(issues: Array<{ path: PropertyKey[]; message: string }>) {
  const fieldErrors: Record<string, string[]> = {};
  for (const issue of issues) {
    const key = issue.path.map(String).join(".") || "body";
    fieldErrors[key] = [...(fieldErrors[key] || []), issue.message];
  }
  return new DatesError("VALIDATION_FAILED", 422, "Check the journey details and try again.", fieldErrors);
}