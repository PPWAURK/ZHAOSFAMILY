// Audit metadata is written to the database and read back by admins, so it must
// never carry credentials and must stay small.

const REDACTED = '[redacted]';
const SENSITIVE_KEY =
  /password|passwd|token|secret|authorization|api[-_]?key|hash|cookie|verification|^code$/i;
const MAX_STRING_LENGTH = 500;
const MAX_DEPTH = 6;
const MAX_SERIALIZED_LENGTH = 8192;

type Json = Record<string, unknown>;

function sanitizeValue(
  value: unknown,
  depth: number,
  seen: WeakSet<object>,
): unknown {
  if (value === null || value === undefined) {
    return value;
  }
  if (typeof value === 'bigint') {
    return value.toString();
  }
  if (typeof value === 'string') {
    return value.length > MAX_STRING_LENGTH
      ? `${value.slice(0, MAX_STRING_LENGTH)}…[truncated]`
      : value;
  }
  if (typeof value !== 'object') {
    return value;
  }
  if (value instanceof Date) {
    return value.toISOString();
  }
  if (seen.has(value)) {
    return '[circular]';
  }
  if (depth >= MAX_DEPTH) {
    return '[max depth]';
  }

  seen.add(value);

  if (Array.isArray(value)) {
    return value.map((item) => sanitizeValue(item, depth + 1, seen));
  }

  return Object.fromEntries(
    Object.entries(value).map(([key, child]) => [
      key,
      SENSITIVE_KEY.test(key)
        ? REDACTED
        : sanitizeValue(child, depth + 1, seen),
    ]),
  );
}

/** Returns a JSON-safe copy with credentials redacted; never mutates `input`. */
export function sanitizeAuditMetadata(input: Json): Json {
  const sanitized = sanitizeValue(input, 0, new WeakSet()) as Json;

  return JSON.stringify(sanitized).length > MAX_SERIALIZED_LENGTH
    ? { truncated: true }
    : sanitized;
}
