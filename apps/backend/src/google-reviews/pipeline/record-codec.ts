// Converts between Lark-style records ({ record_id, fields }) and Prisma rows,
// and Lark search conditions into Prisma where clauses.
import { BadRequestException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { FieldDef, TableDef } from './table-registry';

export type LarkFields = Record<string, unknown>;
export type LarkRecord = { record_id: string; fields: LarkFields };
export type LarkCondition = {
  field_name: string;
  operator: string;
  value?: unknown[];
};
type Row = Record<string, unknown> & { id: number };

const PARIS_TZ = 'Europe/Paris';
const MULTI_MAX_ITEMS = 20;

/** Calendar date (YYYY-MM-DD) of an instant in Paris. */
export function parisDateString(ms: number): string {
  return new Date(ms).toLocaleDateString('sv-SE', { timeZone: PARIS_TZ });
}

/** Epoch ms of 00:00 Paris time on the given calendar date. */
export function parisMidnightMs(date: string): number {
  const utcMidnight = Date.parse(`${date}T00:00:00Z`);
  const parisAtUtcMidnight = Date.parse(
    new Date(utcMidnight)
      .toLocaleString('sv-SE', { timeZone: PARIS_TZ })
      .replace(' ', 'T') + 'Z',
  );
  return utcMidnight - (parisAtUtcMidnight - utcMidnight);
}

function toNumber(name: string, value: unknown): number {
  const n = typeof value === 'string' ? Number(value.trim()) : value;
  if (typeof n !== 'number' || !Number.isFinite(n)) {
    throw new BadRequestException(`FIELD_NOT_NUMERIC:${name}`);
  }
  return n;
}

function fieldDef(table: TableDef, name: string): FieldDef | undefined {
  return Object.prototype.hasOwnProperty.call(table.fields, name)
    ? table.fields[name]
    : undefined;
}

function toInstant(name: string, value: unknown): Date {
  const date = new Date(toNumber(name, value));
  if (Number.isNaN(date.getTime())) {
    throw new BadRequestException(`FIELD_NOT_A_DATE:${name}`);
  }
  return date;
}

/** Lark sends a day as an instant; a DATE column holds the Paris calendar day. */
function toParisDay(name: string, value: unknown): Date {
  return new Date(
    `${parisDateString(toInstant(name, value).getTime())}T00:00:00Z`,
  );
}

function asText(value: unknown): string {
  if (typeof value === 'string') return value;
  if (typeof value === 'number' || typeof value === 'boolean') {
    return String(value);
  }
  return JSON.stringify(value) ?? '';
}

function encodeValue(name: string, def: FieldDef, value: unknown): unknown {
  if (value === null || value === undefined || value === '') return null;
  switch (def.type) {
    case 'text':
      if (Array.isArray(value)) return value.map(asText).join('');
      return asText(value);
    case 'int':
      return Math.round(toNumber(name, value));
    case 'float':
      return toNumber(name, value);
    case 'bool':
      return value === true || value === 'true' || value === 1;
    case 'datetime':
      return toInstant(name, value);
    case 'date':
      return toParisDay(name, value);
    case 'multi': {
      const list = Array.isArray(value) ? value : [value];
      return [...new Set(list.map(String).filter(Boolean))].slice(
        0,
        MULTI_MAX_ITEMS,
      );
    }
  }
}

function decodeValue(def: FieldDef, value: unknown): unknown {
  if (value === null || value === undefined) return null;
  switch (def.type) {
    case 'datetime':
      return (value as Date).getTime();
    case 'date':
      return parisMidnightMs((value as Date).toISOString().slice(0, 10));
    case 'multi':
      return Array.isArray(value) && value.length > 0 ? value : null;
    default:
      return value;
  }
}

/** Lark fields → Prisma data. Unknown field names are rejected, not ignored. */
export function encodeFields(
  table: TableDef,
  fields: LarkFields,
): Record<string, unknown> {
  const data: Record<string, unknown> = {};
  for (const [name, value] of Object.entries(fields ?? {})) {
    const def = fieldDef(table, name);
    if (!def) throw new BadRequestException(`UNKNOWN_FIELD:${name}`);
    const encoded = encodeValue(name, def, value);
    data[def.column] =
      def.type === 'multi' && encoded === null ? Prisma.DbNull : encoded;
  }
  return data;
}

/** Prisma row → Lark record. Null values are omitted, as Lark does. */
export function decodeRow(
  table: TableDef,
  row: Row,
  fieldNames?: string[],
): LarkRecord {
  const names = fieldNames?.length ? fieldNames : Object.keys(table.fields);
  const fields: LarkFields = {};
  for (const name of names) {
    const def = fieldDef(table, name);
    if (!def) continue;
    const value = decodeValue(def, row[def.column]);
    if (value !== null) fields[name] = value;
  }
  return { record_id: String(row.id), fields };
}

function conditionValue(condition: LarkCondition): unknown {
  const values = condition.value ?? [];
  // Date comparisons arrive as ["ExactDate", "<ms>"].
  return values[0] === 'ExactDate' ? values[1] : values[0];
}

function conditionToWhere(
  table: TableDef,
  condition: LarkCondition,
): Record<string, unknown> {
  const def = fieldDef(table, condition.field_name);
  if (!def) {
    throw new BadRequestException(`UNKNOWN_FIELD:${condition.field_name}`);
  }
  const column = def.column;
  switch (condition.operator) {
    case 'isNotEmpty':
      return def.type === 'multi'
        ? {
            AND: [
              { [column]: { not: Prisma.AnyNull } },
              { NOT: { [column]: { equals: [] } } },
            ],
          }
        : { [column]: { not: null } };
    case 'isEmpty':
      return def.type === 'multi'
        ? {
            OR: [
              { [column]: { equals: Prisma.AnyNull } },
              { [column]: { equals: [] } },
            ],
          }
        : { [column]: null };
    case 'is':
      return {
        [column]: encodeValue(
          condition.field_name,
          def,
          conditionValue(condition),
        ),
      };
    case 'contains':
      if (def.type !== 'text') {
        throw new BadRequestException(
          `OPERATOR_NOT_FOR_FIELD:${condition.field_name}`,
        );
      }
      return {
        [column]: { contains: asText(conditionValue(condition) ?? '') },
      };
    case 'isGreaterEqual':
    case 'isGreater':
    case 'isLess':
    case 'isLessEqual': {
      const op = {
        isGreaterEqual: 'gte',
        isGreater: 'gt',
        isLess: 'lt',
        isLessEqual: 'lte',
      }[condition.operator];
      const raw = conditionValue(condition);
      if (
        def.type !== 'datetime' &&
        def.type !== 'date' &&
        def.type !== 'int' &&
        def.type !== 'float'
      ) {
        throw new BadRequestException(
          `OPERATOR_NOT_FOR_FIELD:${condition.field_name}`,
        );
      }
      const value =
        def.type === 'datetime'
          ? toInstant(condition.field_name, raw)
          : def.type === 'date'
            ? toParisDay(condition.field_name, raw)
            : toNumber(condition.field_name, raw);
      return { [column]: { [op]: value } };
    }
    default:
      throw new BadRequestException(
        `UNSUPPORTED_OPERATOR:${condition.operator}`,
      );
  }
}

/** Lark "and" conditions → Prisma where. */
export function conditionsToWhere(
  table: TableDef,
  conditions: LarkCondition[] = [],
): Record<string, unknown> {
  if (conditions.length === 0) return {};
  return { AND: conditions.map((c) => conditionToWhere(table, c)) };
}
