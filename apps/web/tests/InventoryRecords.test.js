import { INVENTORY_RECORDS_COPY } from "@/features/inventory/constants/inventory-records-copy";
import {
  buildInventoryCsvFileName,
  buildInventoryRecordsCsv,
  getParisMonth,
  getParisToday,
  toParisDate,
} from "@/features/inventory/utils/inventoryRecords";

const SUPPLIER_NAMES = { 8: "ZHAO Bureau", 6: "Emballage" };

function record(overrides) {
  return {
    id: "mv-1",
    type: "in",
    source: "manual",
    date: "2026-11-02T12:00:00.000Z",
    supplierId: 8,
    productId: "5",
    productReference: "B-01",
    productNameCn: "纸袋",
    productDesignationFr: "Sac papier",
    specification: "50 pcs",
    unit: "carton",
    quantity: 20,
    restaurantId: null,
    restaurantName: null,
    orderNumber: null,
    deliveryDate: null,
    unitPriceHt: null,
    lineTotal: null,
    handlerName: "Bureau Admin",
    note: "Livraison fournisseur",
    ...overrides,
  };
}

const STORE_ORDER = record({
  id: "po-7",
  type: "store_order",
  source: "order",
  date: "2026-10-31T23:30:00.000Z",
  quantity: 6,
  restaurantId: 3,
  restaurantName: "ZHAO Opéra",
  orderNumber: "PO-2026-0001",
  deliveryDate: "2026-11-03",
  unitPriceHt: "1.50",
  lineTotal: "9.00",
  handlerName: "Chef",
  note: null,
});

describe("inventory record utils", () => {
  test("builds an Excel-safe CSV with a type column and every record kind", () => {
    const csv = buildInventoryRecordsCsv(
      [record(), record({ id: "mv-2", type: "out", quantity: 4 }), STORE_ORDER],
      INVENTORY_RECORDS_COPY.zh,
      SUPPLIER_NAMES,
    );

    expect(csv.startsWith("﻿")).toBe(true);
    const lines = csv.trim().split("\r\n");
    expect(lines).toHaveLength(4);
    expect(lines[0]).toContain('"记录类型","来源","日期","供应商","门店"');
    expect(lines[1]).toContain('"入库","手动","2026-11-02","ZHAO Bureau"');
    expect(lines[2]).toContain('"出库"');
    // 23:30 UTC on Oct 31 is already Nov 1 in Paris.
    expect(lines[3]).toContain('"门店订购","门店订单","2026-11-01","ZHAO Bureau","ZHAO Opéra"');
    expect(lines[3]).toContain('"PO-2026-0001","2026-11-03"');
  });

  test("labels purchases with their unit price and total", () => {
    const csv = buildInventoryRecordsCsv(
      [record({ source: "purchase", unitPriceHt: "2.50", lineTotal: "100.00" })],
      INVENTORY_RECORDS_COPY.fr,
      SUPPLIER_NAMES,
    );
    const line = csv.trim().split("\r\n")[1];
    expect(line).toContain('"Entrée","Achat"');
    expect(line).toContain('"2.50","100.00"');
  });

  test("builds safe file names", () => {
    expect(buildInventoryCsvFileName("2026-11")).toBe("zhao-bureau-records-2026-11.csv");
    expect(buildInventoryCsvFileName("2026-11", "ZHAO / Opéra")).toBe(
      "zhao-bureau-records-2026-11-ZHAO_Opéra.csv",
    );
  });

  test("resolves dates in Paris time", () => {
    const lateUtc = new Date("2026-11-30T23:30:00.000Z");
    expect(getParisToday(lateUtc)).toBe("2026-12-01");
    expect(getParisMonth(lateUtc)).toBe("2026-12");
    expect(toParisDate("not-a-date")).toBe("not-a-date");
  });
});
