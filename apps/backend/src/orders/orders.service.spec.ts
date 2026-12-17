import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { OrdersDocumentService } from './orders-document.service';
import { OrderQuantityConversionService } from './order-quantity-conversion.service';
import { OrdersService } from './orders.service';
import type { SuppliersService } from '../suppliers/suppliers.service';
import type { UniformQuotaService } from '../uniform-quota/uniform-quota.service';

type ProductFixture = {
  id: bigint;
  supplierId: number;
  isInStock: boolean;
  isActive: boolean;
  category: string;
  nameCn: string;
  designationFr: string;
  specification: string;
  specification2: null;
  specification3: null;
  unit: string;
  unit2: null;
  unit3: null;
  unitPriceHt: number;
  unitPriceHt2: null;
  unitPriceHt3: null;
  caseSize: number | null;
  caseSize2: number | null;
  caseSize3: number | null;
};

type AsyncMock = jest.MockedFunction<(...args: unknown[]) => Promise<unknown>>;

type TransactionClientMock = {
  purchaseOrder: {
    create: AsyncMock;
    delete: AsyncMock;
    update: AsyncMock;
  };
  purchaseOrderItem: {
    createMany: AsyncMock;
    deleteMany: AsyncMock;
    findMany?: AsyncMock;
  };
  inventoryMovement: {
    createMany: AsyncMock;
  };
};

type OrdersPrismaServiceMock = {
  product: {
    findMany: AsyncMock;
  };
  supplier: {
    findUnique: AsyncMock;
    findMany: AsyncMock;
  };
  restaurant: {
    findUnique: AsyncMock;
    findMany: AsyncMock;
  };
  inventoryMovement: {
    groupBy: AsyncMock;
  };
  purchaseOrder: {
    count: AsyncMock;
    findMany: AsyncMock;
    findUnique: AsyncMock;
    update: AsyncMock;
  };
  purchaseOrderItem: {
    groupBy: AsyncMock;
    findMany: AsyncMock;
  };
  purchaseReturn: {
    create: AsyncMock;
    delete: AsyncMock;
    findMany: AsyncMock;
    findUnique: AsyncMock;
  };
  purchaseReturnItem: {
    findMany: AsyncMock;
  };
  legacyUserManagedRestaurant: {
    findMany: AsyncMock;
  };
  $transaction: jest.MockedFunction<
    (
      callback: (tx: TransactionClientMock) => Promise<unknown>,
    ) => Promise<unknown>
  >;
};

function createAsyncMock(): AsyncMock {
  return jest.fn<Promise<unknown>, unknown[]>();
}

function createProduct(
  overrides: Partial<ProductFixture> = {},
): ProductFixture {
  return {
    id: BigInt(11),
    supplierId: 1,
    isInStock: true,
    isActive: true,
    category: 'dry',
    nameCn: '面条',
    designationFr: 'Nouilles',
    specification: '1kg',
    specification2: null,
    specification3: null,
    unit: 'sac',
    unit2: null,
    unit3: null,
    unitPriceHt: 2.5,
    unitPriceHt2: null,
    unitPriceHt3: null,
    caseSize: null,
    caseSize2: null,
    caseSize3: null,
    ...overrides,
  };
}

const ORDER_ACTOR = {
  id: 7,
  restaurantId: 3,
  jobRole: 'KITCHEN_ASSISTANT',
};

describe('OrdersService', () => {
  let prismaService: OrdersPrismaServiceMock;
  let ordersDocumentService: jest.Mocked<
    Pick<
      OrdersDocumentService,
      | 'buildOrderFilePath'
      | 'buildOrderUrl'
      | 'deleteFileIfExists'
      | 'generateCommandePdf'
      | 'makeFrLabel'
      | 'resolveExistingOrderFile'
      | 'sanitizeLabel'
    >
  >;
  let suppliersService: jest.Mocked<
    Pick<
      SuppliersService,
      | 'assertSupplierOrderable'
      | 'isSupplierOrderable'
      | 'listOrderableSupplierIds'
    >
  >;
  let uniformQuotaService: { priceOrderLines: jest.Mock };
  let service: OrdersService;

  beforeEach(() => {
    prismaService = {
      product: {
        findMany: createAsyncMock(),
      },
      supplier: {
        findUnique: createAsyncMock(),
        findMany: createAsyncMock(),
      },
      restaurant: {
        findUnique: createAsyncMock(),
        findMany: createAsyncMock(),
      },
      inventoryMovement: {
        groupBy: createAsyncMock(),
      },
      purchaseOrder: {
        count: createAsyncMock(),
        findMany: createAsyncMock(),
        findUnique: createAsyncMock(),
        update: createAsyncMock(),
      },
      purchaseOrderItem: {
        groupBy: createAsyncMock(),
        findMany: createAsyncMock(),
      },
      purchaseReturn: {
        create: createAsyncMock(),
        delete: createAsyncMock(),
        findMany: createAsyncMock(),
        findUnique: createAsyncMock(),
      },
      purchaseReturnItem: {
        findMany: createAsyncMock(),
      },
      legacyUserManagedRestaurant: {
        findMany: createAsyncMock().mockResolvedValue([]),
      },
      $transaction: jest.fn((callback) =>
        callback({
          purchaseOrder: {
            create: createAsyncMock().mockResolvedValue({
              id: 42,
              createdAt: new Date('2026-04-29T10:00:00.000Z'),
            }),
            delete: createAsyncMock(),
            update: createAsyncMock(),
          },
          purchaseOrderItem: {
            createMany: createAsyncMock(),
            deleteMany: createAsyncMock(),
            findMany: createAsyncMock().mockResolvedValue([]),
          },
          inventoryMovement: {
            createMany: createAsyncMock(),
          },
        }),
      ),
    };
    ordersDocumentService = {
      buildOrderFilePath: jest.fn((fileName) => `/tmp/${fileName}`),
      buildOrderUrl: jest.fn(
        () => 'http://localhost:3002/api/orders/42/commande',
      ),
      deleteFileIfExists: jest.fn(),
      generateCommandePdf: jest.fn().mockResolvedValue(undefined),
      makeFrLabel: jest.fn((value) => value),
      resolveExistingOrderFile: jest.fn((fileName) => `/tmp/${fileName}`),
      sanitizeLabel: jest.fn((value) => value?.trim() || '-'),
    };
    uniformQuotaService = {
      // No limit configured: lines keep their price.
      priceOrderLines: jest.fn((_tx, _context, lines) =>
        Promise.resolve(lines),
      ),
    };
    suppliersService = {
      assertSupplierOrderable: jest.fn().mockResolvedValue(undefined),
      isSupplierOrderable: jest.fn().mockResolvedValue(true),
      listOrderableSupplierIds: jest.fn().mockResolvedValue(new Set([1, 2, 8])),
    };
    service = new OrdersService(
      prismaService,
      suppliersService as unknown as SuppliersService,
      ordersDocumentService as unknown as OrdersDocumentService,
      new OrderQuantityConversionService(),
      uniformQuotaService as unknown as UniformQuotaService,
    );
  });

  it('creates an order with item snapshots and a PDF', async () => {
    prismaService.product.findMany.mockResolvedValue([createProduct()]);
    prismaService.supplier.findUnique.mockResolvedValue({
      id: 1,
      name: 'Metro',
      includeAllProductsInOrder: false,
    });
    prismaService.restaurant.findUnique.mockResolvedValue({
      id: 3,
      name: 'ZHAO Opera',
      address: '1 rue test',
    });

    const result = await service.createOrder(
      ORDER_ACTOR,
      {
        deliveryDate: '2026-04-30',
        items: [{ productId: 11, quantity: 2, specificationSlot: 1 }],
      },
      { protocol: 'http', get: () => 'localhost:3002' },
    );

    expect(result).toMatchObject({
      id: 42,
      number: 'PO-20260429-0042',
      supplierId: 1,
      restaurantId: 3,
      totalItems: 2,
      totalAmount: 5,
    });
    expect(ordersDocumentService.generateCommandePdf).toHaveBeenCalledWith(
      expect.objectContaining({
        orderNumber: 'PO-20260429-0042',
        supplierName: 'Metro',
        totalItems: 2,
        totalAmount: 5,
      }),
    );
  });

  it('saves and totals the lines priced against the uniform quota', async () => {
    prismaService.product.findMany.mockResolvedValue([createProduct()]);
    prismaService.supplier.findUnique.mockResolvedValue({
      id: 1,
      name: 'Metro',
      includeAllProductsInOrder: false,
    });
    prismaService.restaurant.findUnique.mockResolvedValue({
      id: 3,
      name: 'ZHAO Opera',
      address: '1 rue test',
    });
    uniformQuotaService.priceOrderLines.mockImplementation(
      (_tx, _context, lines: Array<Record<string, unknown>>) =>
        Promise.resolve([
          { ...lines[0], quantity: 1, lineTotal: 2.5 },
          {
            ...lines[0],
            quantity: 1,
            unitPrice: 5,
            lineTotal: 5,
            overQuota: true,
          },
        ]),
    );

    const result = await service.createOrder(
      ORDER_ACTOR,
      {
        deliveryDate: '2026-04-30',
        items: [{ productId: 11, quantity: 2, specificationSlot: 1 }],
      },
      { protocol: 'http', get: () => 'localhost:3002' },
    );

    expect(result).toMatchObject({ totalItems: 2, totalAmount: 7.5 });
    expect(ordersDocumentService.generateCommandePdf).toHaveBeenCalledWith(
      expect.objectContaining({
        totalAmount: 7.5,
        items: [
          expect.objectContaining({ specification: '1kg' }),
          expect.objectContaining({ specification: '1kg 超额 Hors quota x2' }),
        ],
      }),
    );
  });

  it('rejects an unavailable supplier before creating files or records', async () => {
    prismaService.product.findMany.mockResolvedValue([createProduct()]);
    prismaService.supplier.findUnique.mockResolvedValue({
      id: 1,
      name: 'Test supplier',
      includeAllProductsInOrder: false,
    });
    prismaService.restaurant.findUnique.mockResolvedValue({
      id: 3,
      name: 'ZHAO Opera',
      address: '1 rue test',
    });
    suppliersService.assertSupplierOrderable.mockRejectedValue(
      new ForbiddenException('SUPPLIER_NOT_AVAILABLE_FOR_RESTAURANT'),
    );

    await expect(
      service.createOrder(
        ORDER_ACTOR,
        {
          deliveryDate: '2026-04-30',
          items: [{ productId: 11, quantity: 2, specificationSlot: 1 }],
        },
        { protocol: 'http', get: () => 'localhost:3002' },
      ),
    ).rejects.toEqual(
      new ForbiddenException('SUPPLIER_NOT_AVAILABLE_FOR_RESTAURANT'),
    );

    expect(prismaService.$transaction).not.toHaveBeenCalled();
    expect(ordersDocumentService.generateCommandePdf).not.toHaveBeenCalled();
  });

  it('rejects an order for an out-of-stock product', async () => {
    prismaService.product.findMany.mockResolvedValue([
      createProduct({ isInStock: false }),
    ]);

    await expect(
      service.createOrder(
        ORDER_ACTOR,
        {
          deliveryDate: '2026-04-30',
          items: [{ productId: 11, quantity: 2, specificationSlot: 1 }],
        },
        { protocol: 'http', get: () => 'localhost:3002' },
      ),
    ).rejects.toEqual(new BadRequestException('PRODUCT_OUT_OF_STOCK'));
  });

  it('renders configured case quantities with their individual remainder', async () => {
    const createMany = createAsyncMock();

    prismaService.product.findMany.mockResolvedValue([
      createProduct({ caseSize: 12 }),
    ]);
    prismaService.supplier.findUnique.mockResolvedValue({
      id: 1,
      name: 'Metro',
      includeAllProductsInOrder: false,
    });
    prismaService.restaurant.findUnique.mockResolvedValue({
      id: 3,
      name: 'ZHAO Opera',
      address: '1 rue test',
    });
    prismaService.$transaction.mockImplementation((callback) =>
      callback({
        purchaseOrder: {
          create: createAsyncMock().mockResolvedValue({
            id: 42,
            createdAt: new Date('2026-04-29T10:00:00.000Z'),
          }),
          delete: createAsyncMock(),
          update: createAsyncMock(),
        },
        purchaseOrderItem: {
          createMany,
          deleteMany: createAsyncMock(),
        },
        inventoryMovement: {
          createMany: createAsyncMock(),
        },
      }),
    );

    const result = await service.createOrder(
      ORDER_ACTOR,
      {
        deliveryDate: '2026-04-30',
        items: [{ productId: 11, quantity: 25, specificationSlot: 1 }],
      },
      { protocol: 'http', get: () => 'localhost:3002' },
    );

    expect(result).toMatchObject({
      totalItems: 25,
      totalAmount: 62.5,
    });

    expect(createMany).toHaveBeenCalledWith({
      data: [
        expect.objectContaining({
          quantity: 25,
          caseSize: 12,
        }),
      ],
    });
    expect(ordersDocumentService.generateCommandePdf).toHaveBeenCalledWith(
      expect.objectContaining({
        items: [
          expect.objectContaining({
            quantity: 25,
            pickingQuantity: '2 CTN + 1 sac',
            unitPrice: 2.5,
            lineTotal: 62.5,
          }),
        ],
      }),
    );
  });

  it('creates a unique PDF file name for each order', async () => {
    const products = [
      createProduct({ id: BigInt(11), supplierId: 1 }),
      createProduct({ id: BigInt(22), supplierId: 2 }),
    ];
    let nextOrderId = 42;

    prismaService.product.findMany.mockImplementation(({ where }) => {
      const ids = (where as { id: { in: bigint[] } }).id.in;

      return Promise.resolve(
        products.filter((product) => ids.includes(product.id)),
      );
    });
    prismaService.supplier.findUnique.mockImplementation(({ where }) =>
      Promise.resolve({
        id: (where as { id: number }).id,
        name: (where as { id: number }).id === 1 ? 'Metro' : 'Boucherie',
        includeAllProductsInOrder: false,
      }),
    );
    prismaService.restaurant.findUnique.mockResolvedValue({
      id: 3,
      name: 'ZHAO Opera',
      address: '1 rue test',
    });
    prismaService.$transaction.mockImplementation(async (callback) => {
      const draftId = nextOrderId++;

      return callback({
        purchaseOrder: {
          create: createAsyncMock().mockResolvedValue({
            id: draftId,
            createdAt: new Date('2026-04-29T10:00:00.000Z'),
          }),
          delete: createAsyncMock(),
          update: createAsyncMock(),
        },
        purchaseOrderItem: {
          createMany: createAsyncMock(),
          deleteMany: createAsyncMock(),
        },
        inventoryMovement: {
          createMany: createAsyncMock(),
        },
      });
    });

    await service.createOrder(
      ORDER_ACTOR,
      {
        deliveryDate: '2026-04-30',
        items: [{ productId: 11, quantity: 2, specificationSlot: 1 }],
      },
      { protocol: 'http', get: () => 'localhost:3002' },
    );
    await service.createOrder(
      ORDER_ACTOR,
      {
        deliveryDate: '2026-04-30',
        items: [{ productId: 22, quantity: 1, specificationSlot: 1 }],
      },
      { protocol: 'http', get: () => 'localhost:3002' },
    );

    const generatedFilePaths =
      ordersDocumentService.generateCommandePdf.mock.calls.map(
        ([input]) => (input as { filePath: string }).filePath,
      );

    expect(generatedFilePaths[0]).toContain('PO-20260429-0042');
    expect(generatedFilePaths[1]).toContain('PO-20260429-0043');
    expect(new Set(generatedFilePaths).size).toBe(2);
  });

  it('rejects stock-enforced orders when stock is insufficient', async () => {
    prismaService.product.findMany.mockResolvedValue([
      createProduct({ supplierId: 8 }),
    ]);
    prismaService.supplier.findUnique.mockResolvedValue({
      id: 8,
      name: 'Stock supplier',
      includeAllProductsInOrder: false,
    });
    prismaService.restaurant.findUnique.mockResolvedValue({
      id: 3,
      name: 'ZHAO Opera',
      address: '1 rue test',
    });
    prismaService.inventoryMovement.groupBy.mockResolvedValue([
      { productId: BigInt(11), _sum: { delta: 1 } },
    ]);

    await expect(
      service.createOrder(
        ORDER_ACTOR,
        {
          deliveryDate: '2026-04-30',
          items: [{ productId: 11, quantity: 2, specificationSlot: 1 }],
        },
        { protocol: 'http', get: () => 'localhost:3002' },
      ),
    ).rejects.toThrow(BadRequestException);
  });

  it('books Emballage orders with store and order date without blocking on stock', async () => {
    const movementCreateMany = createAsyncMock();
    prismaService.product.findMany
      // selected products, then the supplier catalog for the document
      .mockResolvedValueOnce([createProduct({ supplierId: 6 })])
      .mockResolvedValueOnce([
        createProduct({ supplierId: 6 }),
        createProduct({ id: BigInt(12), supplierId: 6, isActive: false }),
      ]);
    prismaService.supplier.findUnique.mockResolvedValue({
      id: 6,
      name: 'Emballage',
      includeAllProductsInOrder: true,
    });
    prismaService.restaurant.findUnique.mockResolvedValue({
      id: 3,
      name: 'ZHAO Opera',
      address: '1 rue test',
    });
    prismaService.inventoryMovement.groupBy.mockResolvedValue([]);
    prismaService.$transaction.mockImplementation((callback) =>
      callback({
        purchaseOrder: {
          create: createAsyncMock().mockResolvedValue({
            id: 42,
            createdAt: new Date('2026-04-29T10:00:00.000Z'),
          }),
          delete: createAsyncMock(),
          update: createAsyncMock(),
        },
        purchaseOrderItem: {
          createMany: createAsyncMock(),
          deleteMany: createAsyncMock(),
        },
        inventoryMovement: { createMany: movementCreateMany },
      }),
    );

    await service.createOrder(
      ORDER_ACTOR,
      {
        deliveryDate: '2026-04-30',
        items: [{ productId: 11, quantity: 2, specificationSlot: 1 }],
      },
      { protocol: 'http', get: () => 'localhost:3002' },
    );

    expect(movementCreateMany).toHaveBeenCalledWith({
      data: [
        expect.objectContaining({
          delta: -2,
          source: 'order',
          sourceId: '42',
          restaurantId: 3,
          occurredAt: new Date('2026-04-29T10:00:00.000Z'),
        }),
      ],
    });
    // The hidden office-only product stays out of the order document.
    const pdfArg = ordersDocumentService.generateCommandePdf.mock
      .calls[0][0] as { items: unknown[] };
    expect(pdfArg.items).toHaveLength(1);
  });

  it('rejects order creation below the assistant level', async () => {
    await expect(
      service.createOrder(
        { id: 7, restaurantId: 3, jobRole: 'FRONT_SERVER' },
        {
          deliveryDate: '2026-04-30',
          items: [{ productId: 11, quantity: 2, specificationSlot: 1 }],
        },
        { protocol: 'http', get: () => 'localhost:3002' },
      ),
    ).rejects.toEqual(new ForbiddenException('ORDER_CREATE_FORBIDDEN'));

    expect(prismaService.product.findMany).not.toHaveBeenCalled();
  });

  it('lists only current restaurant orders for store users', async () => {
    prismaService.purchaseOrder.findMany.mockResolvedValue([]);

    await service.listOrders(
      { id: 7, restaurantId: 3, jobRole: 'store-manager', permissions: [] },
      { protocol: 'http', get: () => 'localhost:3002' },
    );

    expect(prismaService.purchaseOrder.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { restaurantId: 3 },
      }),
    );
  });

  it('keeps unavailable supplier orders visible but disables editing', async () => {
    prismaService.purchaseOrder.findMany.mockResolvedValue([
      {
        id: 42,
        number: 'PO-20260601-0042',
        supplierId: 1,
        supplier: { id: 1, name: 'Test supplier' },
        restaurantId: 3,
        restaurant: { id: 3, name: 'ZHAO Opera' },
        createdByUser: null,
        deliveryDate: new Date('2026-06-02T00:00:00.000Z'),
        deliveryAddress: '1 rue test',
        totalItems: 3,
        totalAmount: 30,
        createdAt: new Date('2026-06-01T10:00:00.000Z'),
        returns: [],
      },
    ]);
    suppliersService.listOrderableSupplierIds.mockResolvedValue(new Set());

    const result = (await service.listOrders(
      { id: 7, restaurantId: 3, jobRole: 'store-manager', permissions: [] },
      { protocol: 'http', get: () => 'localhost:3002' },
    )) as Array<Record<string, unknown>>;

    expect(result).toHaveLength(1);
    expect(result[0]).toMatchObject({
      canEdit: false,
      canReturn: true,
      canDelete: true,
    });
  });

  it('rejects updating an order after its supplier is disabled', async () => {
    prismaService.product.findMany.mockResolvedValue([createProduct()]);
    prismaService.purchaseOrder.findUnique.mockResolvedValue({
      id: 42,
      number: 'PO-20260429-0042',
      supplierId: 1,
      restaurantId: 3,
      bonFileName: 'order.pdf',
      createdAt: new Date('2026-04-29T10:00:00.000Z'),
      supplier: {
        id: 1,
        name: 'Test supplier',
        includeAllProductsInOrder: false,
      },
      restaurant: { id: 3, name: 'ZHAO Opera', address: '1 rue test' },
      returns: [],
      items: [{ productId: BigInt(11), quantity: 2 }],
    });
    suppliersService.assertSupplierOrderable.mockRejectedValue(
      new ForbiddenException('SUPPLIER_NOT_AVAILABLE_FOR_RESTAURANT'),
    );

    await expect(
      service.updateOrder(
        42,
        ORDER_ACTOR,
        {
          deliveryDate: '2026-05-01',
          items: [{ productId: 11, quantity: 3, specificationSlot: 1 }],
        },
        { protocol: 'http', get: () => 'localhost:3002' },
      ),
    ).rejects.toEqual(
      new ForbiddenException('SUPPLIER_NOT_AVAILABLE_FOR_RESTAURANT'),
    );

    expect(prismaService.$transaction).not.toHaveBeenCalled();
    expect(ordersDocumentService.generateCommandePdf).not.toHaveBeenCalled();
  });

  it('lists all restaurant orders for holding viewers', async () => {
    prismaService.purchaseOrder.findMany.mockResolvedValue([
      {
        id: 42,
        number: 'PO-20260601-0042',
        supplierId: 1,
        supplier: { id: 1, name: 'Metro' },
        restaurantId: 5,
        restaurant: { id: 5, name: 'ZHAO Bastille' },
        createdByUser: {
          id: 9,
          name: 'Store User',
          email: 'store@zhao.test',
        },
        deliveryDate: new Date('2026-06-02T00:00:00.000Z'),
        deliveryAddress: '2 rue test',
        totalItems: 3,
        totalAmount: 30,
        createdAt: new Date('2026-06-01T10:00:00.000Z'),
        returns: [],
      },
      {
        id: 41,
        number: 'PO-20260601-0041',
        supplierId: 2,
        supplier: { id: 2, name: 'Boucherie' },
        restaurantId: 3,
        restaurant: { id: 3, name: 'ZHAO Opera' },
        createdByUser: {
          id: 7,
          name: 'Manager',
          email: 'manager@zhao.test',
        },
        deliveryDate: new Date('2026-06-02T00:00:00.000Z'),
        deliveryAddress: '1 rue test',
        totalItems: 2,
        totalAmount: 20,
        createdAt: new Date('2026-06-01T09:00:00.000Z'),
        returns: [],
      },
    ]);

    const result = (await service.listOrders(
      { id: 1, restaurantId: 3, jobRole: 'holding', permissions: [] },
      { protocol: 'http', get: () => 'localhost:3002' },
    )) as Array<Record<string, unknown>>;

    expect(prismaService.purchaseOrder.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {},
      }),
    );
    expect(result.map((order) => order.restaurantId)).toEqual([5, 3]);
    expect(result[0]).toMatchObject({
      canEdit: false,
      canReturn: false,
      canDelete: false,
    });
    expect(result[1]).toMatchObject({
      canEdit: true,
      canReturn: true,
      canDelete: true,
    });
  });

  it('lists all restaurant order returns for holding viewers', async () => {
    prismaService.purchaseReturn.findMany.mockResolvedValue([
      {
        id: 10,
        purchaseOrderId: 42,
        purchaseOrder: {
          id: 42,
          number: 'PO-20260601-0042',
          deliveryDate: new Date('2026-06-02T00:00:00.000Z'),
        },
        supplierId: 1,
        supplier: { id: 1, name: 'Metro' },
        restaurantId: 5,
        restaurant: { id: 5, name: 'ZHAO Bastille' },
        reason: 'Damaged',
        notes: null,
        totalItems: 1,
        createdAt: new Date('2026-06-03T10:00:00.000Z'),
        items: [],
      },
    ]);

    const result = (await service.listOrderReturns({
      id: 1,
      restaurantId: 3,
      jobRole: 'holding',
      permissions: [],
    })) as Array<Record<string, unknown>>;

    expect(prismaService.purchaseReturn.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {},
      }),
    );
    expect(result).toHaveLength(1);
    expect(result[0]).toMatchObject({
      restaurantId: 5,
      restaurantName: 'ZHAO Bastille',
    });
  });

  it('allows holding viewers to resolve cross-store order files', async () => {
    prismaService.purchaseOrder.findUnique.mockResolvedValue({
      id: 42,
      number: 'PO-20260429-0042',
      restaurantId: 5,
      bonFileName: 'ZHAO Bastille 2026-04-30 PO-20260429-0042.pdf',
      deliveryDate: new Date('2026-04-30T00:00:00.000Z'),
      deliveryAddress: '2 rue test',
      totalItems: 1,
      totalAmount: 2.5,
      supplier: { name: 'Metro' },
      restaurant: { name: 'ZHAO Bastille' },
      items: [],
    });

    await expect(
      service.resolveOrderFilePath(42, {
        id: 1,
        restaurantId: 3,
        jobRole: 'holding',
        permissions: [],
      }),
    ).resolves.toBe('/tmp/ZHAO Bastille 2026-04-30 PO-20260429-0042.pdf');
  });

  it('regenerates legacy shared PDF files before resolving an order file', async () => {
    prismaService.purchaseOrder.findUnique.mockResolvedValue({
      id: 42,
      number: 'PO-20260429-0042',
      supplierId: 1,
      restaurantId: 5,
      bonFileName: 'ZHAO Opera 2026-04-30.pdf',
      deliveryDate: new Date('2026-04-30T00:00:00.000Z'),
      deliveryAddress: '1 rue test',
      totalItems: 2,
      totalAmount: 5,
      supplier: { id: 1, name: 'Metro' },
      restaurant: { id: 5, name: 'ZHAO Opera' },
      items: [
        {
          nameZh: '面条',
          nameFr: 'Nouilles',
          specification: '1kg',
          unit: 'sac',
          quantity: 2,
          unitPriceHt: 2.5,
          lineTotal: 5,
        },
      ],
    });
    prismaService.purchaseOrder.update.mockResolvedValue({});
    prismaService.purchaseOrder.count.mockResolvedValue(1);

    await expect(
      service.resolveOrderFilePath(42, {
        id: 1,
        restaurantId: 3,
        jobRole: 'holding',
        permissions: [],
      }),
    ).resolves.toBe('/tmp/ZHAO Opera 2026-04-30 PO-20260429-0042.pdf');

    expect(ordersDocumentService.generateCommandePdf).toHaveBeenCalledWith(
      expect.objectContaining({
        filePath: '/tmp/ZHAO Opera 2026-04-30 PO-20260429-0042.pdf',
        orderNumber: 'PO-20260429-0042',
        supplierName: 'Metro',
      }),
    );
    expect(prismaService.purchaseOrder.update).toHaveBeenCalledWith({
      where: { id: 42 },
      data: { bonFileName: 'ZHAO Opera 2026-04-30 PO-20260429-0042.pdf' },
    });
  });

  it('builds a return draft with remaining quantities', async () => {
    prismaService.purchaseOrder.findUnique.mockResolvedValue({
      id: 42,
      number: 'PO-20260429-0042',
      supplierId: 1,
      restaurantId: 3,
      deliveryDate: new Date('2026-04-30T00:00:00.000Z'),
      supplier: { id: 1, name: 'Metro' },
      items: [
        {
          id: 5,
          productId: BigInt(11),
          specificationSlot: 1,
          category: 'dry',
          nameZh: '面条',
          nameFr: 'Nouilles',
          specification: '1kg',
          unit: 'sac',
          quantity: 4,
        },
      ],
    });
    prismaService.purchaseReturnItem.findMany.mockResolvedValue([
      { purchaseOrderItemId: 5, quantity: 1 },
    ]);

    await expect(
      service.getOrderReturnDraft(42, { id: 7, restaurantId: 3 }),
    ).resolves.toMatchObject({
      orderId: 42,
      items: [{ purchaseOrderItemId: 5, remainingQuantity: 3 }],
    });
  });

  it('rejects return quantities above the remaining quantity', async () => {
    prismaService.purchaseOrder.findUnique.mockResolvedValue({
      id: 42,
      number: 'PO-20260429-0042',
      supplierId: 1,
      restaurantId: 3,
      supplier: { id: 1, name: 'Metro' },
      items: [
        {
          id: 5,
          productId: BigInt(11),
          specificationSlot: 1,
          category: 'dry',
          nameZh: '面条',
          nameFr: 'Nouilles',
          specification: '1kg',
          unit: 'sac',
          quantity: 4,
        },
      ],
    });
    prismaService.purchaseReturnItem.findMany.mockResolvedValue([
      { purchaseOrderItemId: 5, quantity: 3 },
    ]);

    await expect(
      service.createOrderReturn(
        { id: 7, restaurantId: 3 },
        {
          orderId: 42,
          reason: 'Damaged',
          items: [{ purchaseOrderItemId: 5, quantity: 2 }],
        },
      ),
    ).rejects.toThrow(BadRequestException);
  });

  it('rejects deleting orders that already have returns', async () => {
    prismaService.purchaseOrder.findUnique.mockResolvedValue({
      id: 42,
      supplierId: 1,
      restaurantId: 3,
      bonFileName: 'order.pdf',
      returns: [{ id: 9 }],
      items: [],
    });

    await expect(
      service.deleteOrder(42, { id: 7, restaurantId: 3 }),
    ).rejects.toThrow(BadRequestException);
  });

  it('groups product stats by supplier, scoped to the store user own restaurant', async () => {
    prismaService.purchaseOrderItem.groupBy.mockResolvedValue([
      {
        supplierId: 1,
        productId: BigInt(10),
        _sum: { quantity: 5, lineTotal: 50 },
        _count: { _all: 2 },
      },
      {
        supplierId: 2,
        productId: BigInt(20),
        _sum: { quantity: 8, lineTotal: 120 },
        _count: { _all: 1 },
      },
    ]);
    prismaService.purchaseOrderItem.findMany.mockResolvedValue([
      {
        productId: BigInt(10),
        nameZh: '番茄',
        nameFr: 'Tomate',
        unit: 'kg',
        category: 'veg',
      },
      {
        productId: BigInt(20),
        nameZh: '牛肉',
        nameFr: 'Boeuf',
        unit: 'kg',
        category: 'meat',
      },
    ]);
    prismaService.supplier.findMany.mockResolvedValue([
      { id: 1, name: 'Metro' },
      { id: 2, name: 'Boucherie' },
    ]);

    const result = await service.getProductOrderStats(
      { id: 7, restaurantId: 3, jobRole: 'store-manager', permissions: [] },
      { from: '2026-06-01', to: '2026-06-30' },
    );

    // Suppliers sorted by spend desc.
    expect(result.suppliers.map((group) => group.supplierName)).toEqual([
      'Boucherie',
      'Metro',
    ]);
    expect(result.suppliers[0]).toMatchObject({
      supplierId: 2,
      totalAmount: 120,
      totalQuantity: 8,
    });
    expect(result.canViewAllStores).toBe(false);
    expect(result.stores).toEqual([]);
    expect(result.totalAmount).toBe(170);
    expect(result.totalQuantity).toBe(13);
    expect(result.totalProducts).toBe(2);

    // Store user is pinned to their own restaurant; whole day included for the
    // date-only upper bound.
    const where = prismaService.purchaseOrderItem.groupBy.mock.calls[0][0] as {
      where: {
        purchaseOrder: { restaurantId: number; createdAt: { lte: Date } };
      };
    };
    expect(where.where.purchaseOrder.restaurantId).toBe(3);
    expect(where.where.purchaseOrder.createdAt.lte.toISOString()).toContain(
      '2026-06-30T23:59:59',
    );
    // No store list query for a non-holding viewer.
    expect(prismaService.restaurant.findMany).not.toHaveBeenCalled();
  });

  it('lets holding target any store and lists stores', async () => {
    prismaService.purchaseOrderItem.groupBy.mockResolvedValue([]);
    prismaService.purchaseOrderItem.findMany.mockResolvedValue([]);
    prismaService.supplier.findMany.mockResolvedValue([]);
    prismaService.restaurant.findMany.mockResolvedValue([
      { id: 3, name: 'ZHAO Opera' },
      { id: 5, name: 'ZHAO Bastille' },
    ]);

    const result = await service.getProductOrderStats(
      { id: 1, restaurantId: 99, jobRole: 'holding', permissions: [] },
      { restaurantId: 5 },
    );

    expect(result.canViewAllStores).toBe(true);
    expect(result.restaurantId).toBe(5);
    expect(result.stores).toHaveLength(2);

    // Holding's own restaurantId (99) is ignored in favour of the requested store.
    const where = prismaService.purchaseOrderItem.groupBy.mock.calls[0][0] as {
      where: { purchaseOrder: { restaurantId?: number } };
    };
    expect(where.where.purchaseOrder.restaurantId).toBe(5);
  });

  it('aggregates all stores for holding when no store is specified', async () => {
    prismaService.purchaseOrderItem.groupBy.mockResolvedValue([]);
    prismaService.purchaseOrderItem.findMany.mockResolvedValue([]);
    prismaService.supplier.findMany.mockResolvedValue([]);
    prismaService.restaurant.findMany.mockResolvedValue([]);

    await service.getProductOrderStats(
      { id: 1, restaurantId: 99, jobRole: 'holding', permissions: [] },
      {},
    );

    const where = prismaService.purchaseOrderItem.groupBy.mock.calls[0][0] as {
      where: { purchaseOrder: Record<string, unknown> };
    };
    expect(where.where.purchaseOrder.restaurantId).toBeUndefined();
  });

  describe('store scope for order returns', () => {
    const scopeFor = async (jobRole: string, permissions: string[] = []) => {
      prismaService.purchaseReturn.findMany.mockResolvedValue([]);
      await service.listOrderReturns({
        id: 1,
        restaurantId: 3,
        jobRole,
        permissions,
      });
      const call = prismaService.purchaseReturn.findMany.mock.calls.at(
        -1,
      )?.[0] as {
        where: Record<string, unknown>;
      };
      return call.where;
    };

    it('gives holding among several roles, with spaces, all stores', async () => {
      expect(await scopeFor(' store-manager , holding ')).toEqual({});
    });

    it('no longer treats the permission manager as holding', async () => {
      expect(
        await scopeFor('store-manager', ['system.permission.manage']),
      ).toEqual({ restaurantId: 3 });
    });

    it('matches job roles case-insensitively: HOLDING is holding, the RM alias stays on its own store', async () => {
      expect(await scopeFor('HOLDING')).toEqual({});
      expect(await scopeFor('Store-Manager')).toEqual({ restaurantId: 3 });
      expect(await scopeFor('RM')).toEqual({ restaurantId: 3 });
    });
  });

  describe('regional manager read scope', () => {
    const regional = {
      id: 20,
      restaurantId: 3,
      jobRole: 'regional-manager',
      permissions: [],
    };

    beforeEach(() => {
      prismaService.legacyUserManagedRestaurant.findMany.mockResolvedValue([
        { restaurantId: 8 },
        { restaurantId: 9 },
      ]);
    });

    it('lists orders of the own store and every managed store', async () => {
      prismaService.purchaseOrder.findMany.mockResolvedValue([]);
      prismaService.supplier.findMany.mockResolvedValue([]);

      await service.listOrders(regional, {} as never);

      expect(
        prismaService.legacyUserManagedRestaurant.findMany,
      ).toHaveBeenCalledWith({
        where: { userId: 20 },
        select: { restaurantId: true },
      });
      expect(prismaService.purchaseOrder.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { restaurantId: { in: [3, 8, 9] } },
        }),
      );
    });

    it('lists order returns of the own store and every managed store', async () => {
      prismaService.purchaseReturn.findMany.mockResolvedValue([]);

      await service.listOrderReturns(regional);

      expect(prismaService.purchaseReturn.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { restaurantId: { in: [3, 8, 9] } },
        }),
      );
    });

    it('aggregates stats over all managed stores and offers them as choices', async () => {
      prismaService.purchaseOrderItem.groupBy.mockResolvedValue([]);
      prismaService.purchaseOrderItem.findMany.mockResolvedValue([]);
      prismaService.supplier.findMany.mockResolvedValue([]);
      prismaService.restaurant.findMany.mockResolvedValue([
        { id: 3, name: 'A' },
        { id: 8, name: 'B' },
        { id: 9, name: 'C' },
      ]);

      const result = await service.getProductOrderStats(regional, {});

      expect(result.canViewAllStores).toBe(true);
      expect(result.restaurantId).toBeNull();
      expect(result.stores).toHaveLength(3);
      expect(prismaService.restaurant.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: { id: { in: [3, 8, 9] } } }),
      );
      const call = prismaService.purchaseOrderItem.groupBy.mock.calls[0][0] as {
        where: { purchaseOrder: Record<string, unknown> };
      };
      expect(call.where.purchaseOrder.restaurantId).toEqual({
        in: [3, 8, 9],
      });
    });

    it('lets stats target one managed store but not a foreign one', async () => {
      prismaService.purchaseOrderItem.groupBy.mockResolvedValue([]);
      prismaService.purchaseOrderItem.findMany.mockResolvedValue([]);
      prismaService.supplier.findMany.mockResolvedValue([]);
      prismaService.restaurant.findMany.mockResolvedValue([]);

      const result = await service.getProductOrderStats(regional, {
        restaurantId: 8,
      });
      expect(result.restaurantId).toBe(8);

      await expect(
        service.getProductOrderStats(regional, { restaurantId: 50 }),
      ).rejects.toEqual(
        new ForbiddenException('ORDER_OUTSIDE_RESTAURANT_SCOPE'),
      );
    });

    it('reads a managed store order but rejects a foreign one', async () => {
      const orderIn = (restaurantId: number) => ({
        id: 42,
        number: 'PO-1',
        supplierId: 1,
        restaurantId,
        deliveryDate: new Date('2026-04-30T00:00:00.000Z'),
        supplier: { id: 1, name: 'Metro' },
        items: [],
      });
      prismaService.purchaseReturnItem.findMany.mockResolvedValue([]);

      prismaService.purchaseOrder.findUnique.mockResolvedValue(orderIn(8));
      await expect(
        service.getOrderReturnDraft(42, regional),
      ).resolves.toMatchObject({ orderId: 42 });

      prismaService.purchaseOrder.findUnique.mockResolvedValue(orderIn(50));
      await expect(service.getOrderReturnDraft(42, regional)).rejects.toEqual(
        new ForbiddenException('ORDER_OUTSIDE_RESTAURANT_SCOPE'),
      );
    });

    it('still blocks editing orders of managed stores', async () => {
      prismaService.purchaseOrder.findUnique.mockResolvedValue({
        id: 42,
        supplierId: 1,
        restaurantId: 8,
        bonFileName: 'order.pdf',
        returns: [],
        items: [],
      });

      await expect(service.deleteOrder(42, regional)).rejects.toEqual(
        new ForbiddenException('ORDER_OUTSIDE_RESTAURANT_SCOPE'),
      );
    });

    it('does not query managed stores for other job roles', async () => {
      prismaService.purchaseOrder.findMany.mockResolvedValue([]);
      prismaService.supplier.findMany.mockResolvedValue([]);

      await service.listOrders(
        { ...regional, jobRole: 'store-manager' },
        {} as never,
      );

      expect(
        prismaService.legacyUserManagedRestaurant.findMany,
      ).not.toHaveBeenCalled();
      expect(prismaService.purchaseOrder.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: { restaurantId: 3 } }),
      );
    });
  });
});
