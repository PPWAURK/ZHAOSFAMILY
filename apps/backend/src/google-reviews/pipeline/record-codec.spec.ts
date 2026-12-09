import { BadRequestException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import {
  conditionsToWhere,
  decodeRow,
  encodeFields,
  parisMidnightMs,
} from './record-codec';
import { PIPELINE_TABLES } from './table-registry';

const reviews = PIPELINE_TABLES.review_records;
const daily = PIPELINE_TABLES.review_daily;

describe('record codec', () => {
  it('encodes Lark fields into Prisma columns', () => {
    expect(
      encodeFields(reviews, {
        review_key: 'ZHAO-001:abc',
        rating: '2',
        created_at: 1767225600000,
        has_reply: true,
        classification: ['SERVICE', 'SERVICE'],
        reviewer_categories: null,
        review_text: [{ type: 'text', text: 'bad' }].map((s) => s.text),
      }),
    ).toEqual({
      reviewKey: 'ZHAO-001:abc',
      rating: 2,
      reviewCreatedAt: new Date(1767225600000),
      hasReply: true,
      classification: ['SERVICE'],
      reviewerCategories: Prisma.DbNull,
      reviewText: 'bad',
    });
  });

  it('stores Lark date fields as the Paris calendar day', () => {
    const ms = parisMidnightMs('2026-03-29');
    expect(encodeFields(daily, { review_date: ms })).toEqual({
      reviewDate: new Date('2026-03-29T00:00:00Z'),
    });
    expect(
      decodeRow(
        daily,
        { id: 7, reviewDate: new Date('2026-03-29T00:00:00Z') },
        ['review_date'],
      ),
    ).toEqual({ record_id: '7', fields: { review_date: ms } });
  });

  it('rejects unknown fields and non-numeric numbers', () => {
    expect(() => encodeFields(reviews, { nope: 1 })).toThrow(
      BadRequestException,
    );
    expect(() => encodeFields(reviews, { rating: 'x' })).toThrow(
      BadRequestException,
    );
  });

  it('decodes rows, omitting nulls and empty multi-selects', () => {
    expect(
      decodeRow(reviews, {
        id: 3,
        reviewKey: 'k',
        rating: 1,
        reviewText: null,
        classification: [],
        reviewCreatedAt: new Date(1000),
      }),
    ).toEqual({
      record_id: '3',
      fields: { review_key: 'k', rating: 1, created_at: 1000 },
    });
  });

  it('translates the Lark operators n8n uses', () => {
    expect(
      conditionsToWhere(reviews, [
        { field_name: 'store_id', operator: 'is', value: ['ZHAO-001'] },
        {
          field_name: 'review_key',
          operator: 'contains',
          value: ['ZHAO-001:'],
        },
        {
          field_name: 'created_at',
          operator: 'isGreaterEqual',
          value: ['ExactDate', '1000'],
        },
        {
          field_name: 'created_at',
          operator: 'isLess',
          value: ['ExactDate', '2000'],
        },
      ]),
    ).toEqual({
      AND: [
        { storeId: 'ZHAO-001' },
        { reviewKey: { contains: 'ZHAO-001:' } },
        { reviewCreatedAt: { gte: new Date(1000) } },
        { reviewCreatedAt: { lt: new Date(2000) } },
      ],
    });
    expect(
      conditionsToWhere(PIPELINE_TABLES.stores, [
        { field_name: 'is_active', operator: 'is', value: ['true'] },
      ]),
    ).toEqual({ AND: [{ isActive: true }] });
    expect(conditionsToWhere(reviews, [])).toEqual({});
  });

  it('treats an empty multi-select as empty', () => {
    expect(
      conditionsToWhere(reviews, [
        {
          field_name: 'reviewer_categories',
          operator: 'isNotEmpty',
          value: [],
        },
      ]),
    ).toEqual({
      AND: [
        {
          AND: [
            { reviewerCategories: { not: Prisma.AnyNull } },
            { NOT: { reviewerCategories: { equals: [] } } },
          ],
        },
      ],
    });
  });

  it('rejects unsupported operators', () => {
    expect(() =>
      conditionsToWhere(reviews, [
        { field_name: 'rating', operator: 'like', value: [] },
      ]),
    ).toThrow(BadRequestException);
  });
});

describe('record codec edge cases', () => {
  const dailyTable = PIPELINE_TABLES.review_daily;

  it('compares DATE columns by Paris calendar day', () => {
    const day = parisMidnightMs('2026-11-25');
    expect(
      conditionsToWhere(dailyTable, [
        {
          field_name: 'review_date',
          operator: 'isGreater',
          value: ['ExactDate', String(day)],
        },
        {
          field_name: 'review_date',
          operator: 'isLessEqual',
          value: ['ExactDate', String(day)],
        },
      ]),
    ).toEqual({
      AND: [
        { reviewDate: { gt: new Date('2026-11-25T00:00:00Z') } },
        { reviewDate: { lte: new Date('2026-11-25T00:00:00Z') } },
      ],
    });
  });

  it('rejects inherited names, impossible instants and mismatched operators', () => {
    expect(() => encodeFields(dailyTable, { constructor: 1 })).toThrow(
      BadRequestException,
    );
    expect(() => encodeFields(dailyTable, { review_date: 9e18 })).toThrow(
      BadRequestException,
    );
    expect(() =>
      conditionsToWhere(dailyTable, [
        { field_name: 'total_count', operator: 'contains', value: ['1'] },
      ]),
    ).toThrow(BadRequestException);
    expect(() =>
      conditionsToWhere(dailyTable, [
        { field_name: 'store_id', operator: 'isLess', value: ['1'] },
      ]),
    ).toThrow(BadRequestException);
  });
});
