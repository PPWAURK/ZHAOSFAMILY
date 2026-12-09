import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import {
  conditionsToWhere,
  decodeRow,
  encodeFields,
  type LarkCondition,
  type LarkFields,
  type LarkRecord,
} from './record-codec';
import { getTableDef, type TableDef } from './table-registry';

const DEFAULT_PAGE_SIZE = 500;
const MAX_PAGE_SIZE = 500;
const MAX_BATCH = 500;

type Row = Record<string, unknown> & { id: number };
type Delegate = {
  findMany(args: unknown): Promise<Row[]>;
  findUnique(args: unknown): Promise<Row | null>;
  count(args: unknown): Promise<number>;
  upsert(args: unknown): Promise<Row>;
  update(args: unknown): Promise<Row>;
};

export type SearchRequest = {
  conditions?: LarkCondition[];
  fieldNames?: string[];
  pageSize?: number;
  pageToken?: string;
};

export type SearchPage = {
  items: LarkRecord[];
  has_more: boolean;
  page_token?: string;
  total: number;
};

@Injectable()
export class PipelineRecordsService {
  constructor(private readonly prismaService: PrismaService) {}

  async search(tableName: string, request: SearchRequest): Promise<SearchPage> {
    const table = this.table(tableName);
    const where = conditionsToWhere(table, request.conditions);
    const pageSize = Math.min(
      Math.max(
        Number.isInteger(request.pageSize)
          ? (request.pageSize as number)
          : DEFAULT_PAGE_SIZE,
        1,
      ),
      MAX_PAGE_SIZE,
    );
    const afterId = request.pageToken ? Number(request.pageToken) : 0;
    if (!Number.isInteger(afterId) || afterId < 0) {
      throw new BadRequestException('PAGE_TOKEN_INVALID');
    }

    const delegate = this.delegate(table);
    const [rows, total] = await this.guarded(() =>
      Promise.all([
        delegate.findMany({
          where: afterId ? { AND: [where, { id: { gt: afterId } }] } : where,
          orderBy: { id: 'asc' },
          take: pageSize + 1,
        }),
        afterId ? Promise.resolve(-1) : delegate.count({ where }),
      ]),
    );
    const page = rows.slice(0, pageSize);
    const hasMore = rows.length > pageSize;

    return {
      items: page.map((row) => decodeRow(table, row, request.fieldNames)),
      has_more: hasMore,
      ...(hasMore ? { page_token: String(page[page.length - 1].id) } : {}),
      total,
    };
  }

  /** Creates records; a record whose business key already exists is updated instead. */
  async batchCreate(
    tableName: string,
    records: { fields: LarkFields }[],
  ): Promise<LarkRecord[]> {
    const table = this.table(tableName);
    this.assertBatch(records);
    const delegate = this.delegate(table);
    const keyColumn = table.fields[table.keyField].column;
    const out: LarkRecord[] = [];

    for (const record of records) {
      const data = encodeFields(table, record.fields ?? {});
      const key = data[keyColumn];
      if (typeof key !== 'string' || key.length === 0) {
        throw new BadRequestException(`KEY_REQUIRED:${table.keyField}`);
      }
      const row = await this.guarded(() =>
        delegate.upsert({
          where: { [keyColumn]: key },
          create: data,
          update: data,
        }),
      );
      out.push(decodeRow(table, row));
    }
    return out;
  }

  async batchUpdate(
    tableName: string,
    records: { record_id: string; fields: LarkFields }[],
  ): Promise<LarkRecord[]> {
    const table = this.table(tableName);
    this.assertBatch(records);
    const delegate = this.delegate(table);
    const out: LarkRecord[] = [];

    for (const record of records) {
      const id = Number(record.record_id);
      if (!Number.isInteger(id) || id <= 0) {
        throw new BadRequestException('RECORD_ID_INVALID');
      }
      const existing = await delegate.findUnique({ where: { id } });
      if (!existing)
        throw new NotFoundException(`RECORD_NOT_FOUND:${record.record_id}`);
      const row = await this.guarded(() =>
        delegate.update({
          where: { id },
          data: encodeFields(table, record.fields ?? {}),
        }),
      );
      out.push(decodeRow(table, row));
    }
    return out;
  }

  /** Rows Prisma refuses (missing required column, bad filter) are the caller's error. */
  private async guarded<T>(work: () => Promise<T>): Promise<T> {
    try {
      return await work();
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientValidationError ||
        error instanceof Prisma.PrismaClientKnownRequestError
      ) {
        throw new BadRequestException('RECORD_REJECTED');
      }
      throw error;
    }
  }

  private table(name: string): TableDef {
    const table = getTableDef(name);
    if (!table) throw new NotFoundException(`TABLE_NOT_FOUND:${name}`);
    return table;
  }

  private delegate(table: TableDef): Delegate {
    const delegate: unknown = this.prismaService[table.model];
    return delegate as Delegate;
  }

  private assertBatch(records: unknown[]): void {
    if (!Array.isArray(records) || records.length === 0) {
      throw new BadRequestException('RECORDS_REQUIRED');
    }
    if (records.length > MAX_BATCH) {
      throw new BadRequestException('BATCH_TOO_LARGE');
    }
  }
}
