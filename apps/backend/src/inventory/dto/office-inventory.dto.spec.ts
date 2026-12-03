import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { CreateMovementDto } from './create-movement.dto';
import { SaveWithdrawalsDto } from './office-inventory.dto';

function messages<T extends object>(cls: new () => T, plain: object): string[] {
  return validateSync(plainToInstance(cls, plain)).flatMap((error) => [
    ...Object.values(error.constraints ?? {}),
    ...(error.children ?? []).flatMap((child) =>
      (child.children ?? []).flatMap((c) => Object.values(c.constraints ?? {})),
    ),
  ]);
}

describe('inventory DTOs', () => {
  it('rejects a client-forged movement source', () => {
    expect(
      messages(CreateMovementDto, { productId: 1, delta: -3, source: 'order' }),
    ).toContain('SOURCE_INVALID');
    expect(
      messages(CreateMovementDto, {
        productId: 1,
        delta: -3,
        source: 'manual',
      }),
    ).toEqual([]);
  });

  it('limits withdrawal saves to managed suppliers and valid cells', () => {
    const cell = { productId: 1, restaurantId: 3, month: '2026-04', extra: 2 };
    expect(
      messages(SaveWithdrawalsDto, { supplierId: 8, cells: [cell] }),
    ).toEqual([]);
    expect(
      messages(SaveWithdrawalsDto, { supplierId: 1, cells: [cell] }),
    ).toContain('SUPPLIER_NOT_MANAGED');
    expect(
      messages(SaveWithdrawalsDto, {
        supplierId: 8,
        cells: [{ ...cell, extra: 1.5 }],
      }),
    ).toContain('QUANTITY_INVALID');
    expect(
      messages(SaveWithdrawalsDto, {
        supplierId: 8,
        cells: Array.from({ length: 101 }, () => cell),
      }),
    ).toContain('TOO_MANY_CELLS');
  });
});
