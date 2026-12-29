
import { CustomerOrdersService } from './customer-orders.service';
import { CustomerOrderStatus } from './entities/customer-order.enums';
import { OperationalOrderType, OperationalOrderStatus } from './entities/operational-order.enums';

describe('CustomerOrdersService operation approval rules', () => {
  function makeService() {
    const item = {
      id: 'item-1',
      customerOrder: { id: 'order-1', status: CustomerOrderStatus.ACTIVO },
      designStatus: 'ESPERA_APROBACION' as 'ESPERA_APROBACION' | 'APROBADO' | 'DERIVADO',
      embroideryApprovalStatus: 'NO_APLICA' as 'PENDIENTE' | 'APROBADO' | 'NO_APLICA',
      printingApprovalStatus: 'NO_APLICA' as 'PENDIENTE' | 'APROBADO' | 'NO_APLICA',
      operations: [],
      article: { id: 'article-1' },
    };
    const itemsRepository = {
      findOne: jest.fn().mockResolvedValue(item),
      save: jest.fn().mockResolvedValue(item),
      update: jest.fn().mockResolvedValue({ affected: 1 }),
    };
    const operationsRepository = {
      create: jest.fn((input: object) => ({ id: 'operation-1', ...input })),
      save: jest.fn().mockResolvedValue({ id: 'operation-1' }),
      findOne: jest.fn().mockResolvedValue({ id: 'operation-1' }),
      update: jest.fn().mockResolvedValue({ affected: 1 }),
      manager: { getRepository: jest.fn().mockReturnValue({ findOne: jest.fn().mockResolvedValue({ id: 'workshop-1', name: 'Taller Demo', isActive: true, specialties: ['CONFECCION'] }) }) },
      createQueryBuilder: jest.fn(() => ({ where: jest.fn().mockReturnThis(), orderBy: jest.fn().mockReturnThis(), getOne: jest.fn().mockResolvedValue(null) })),
    };
    const usersRepository = { findOneBy: jest.fn().mockResolvedValue({ id: 'user-1', role: 'ADMIN' }) };
    const service = new CustomerOrdersService(
      { findOne: jest.fn().mockResolvedValue({ id: 'order-1', items: [item] }), manager: { getRepository: jest.fn().mockReturnValue({ findOne: jest.fn().mockResolvedValue({ id: 'workshop-1', name: 'Taller Demo', isActive: true, specialties: ['CONFECCION'] }) }) }, createQueryBuilder: jest.fn() } as never,
      itemsRepository as never,
      {} as never,
      {} as never,
      usersRepository as never,
      {} as never,
      operationsRepository as never,
      {} as never,
      { create: jest.fn((input: object) => input), save: jest.fn().mockResolvedValue({}) } as never,
      { create: jest.fn((input: object) => input), save: jest.fn().mockResolvedValue({}) } as never,
      { findOne: jest.fn() } as never,
    );
    return { service, item, operationsRepository };
  }

  it('assigns an eligible workshop only after all required sectors are complete', async () => {
    const { service, operationsRepository } = makeService();
    const operation = {
      id: 'operation-1',
      operationType: OperationalOrderType.CORTE,
      requestedQuantity: 10,
      details: { embroidery: { enabled: true } },
      loads: [{ sectorCode: 'CORTE', quantity: 10 }, { sectorCode: 'BORDADO', quantity: 10 }],
    };
    operationsRepository.findOne.mockResolvedValue(operation);

    await service.assignConfectionWorkshop('operation-1', 'workshop-1', { role: 'USER', permissions: [{ sectorCode: null, action: 'FINALIZAR_ETAPA', isAllowed: true }] } as never);

    expect(operationsRepository.update).toHaveBeenCalledWith('operation-1', expect.objectContaining({ details: expect.objectContaining({ confectionWorkshopId: 'workshop-1', confectionWorkshopName: 'Taller Demo' }) }));
  });

  it('allows personalization before approval and preserves pending approval', async () => {
    const { service, item, operationsRepository } = makeService();

    await service.createOperation('item-1', {
      operationType: OperationalOrderType.PROCESO,
      requestedQuantity: 4,
    }, 'user-1');

    expect(operationsRepository.create).toHaveBeenCalledWith(expect.objectContaining({
      operationType: OperationalOrderType.PROCESO,
      status: OperationalOrderStatus.PENDIENTE,
    }));
    expect(item.designStatus).toBe('ESPERA_APROBACION');
  });

  it('allows Production to generate a cut order before Design approval', async () => {
    const { service, item, operationsRepository } = makeService();
    await service.createOperation('item-1', { operationType: OperationalOrderType.CORTE, requestedQuantity: 4, details: { embroidery: { enabled: false }, printing: { enabled: false } } }, 'user-1');
    expect(operationsRepository.create).toHaveBeenCalledWith(expect.objectContaining({ operationType: OperationalOrderType.CORTE, status: OperationalOrderStatus.PENDIENTE }));
    expect(item.designStatus).toBe('ESPERA_APROBACION');
  });

  it('approves legacy items stored with FALTA_APROBACION', async () => {
    const { service, item } = makeService();
    item.designStatus = 'FALTA_APROBACION' as never;

    await service.approveItem('item-1', { role: 'USER', isDesign: true } as never, 'PRODUCTO');

    expect(item.designStatus).toBe('APROBADO');
  });

  it('marks a cut order as tizada for a design user', async () => {
    const operation = {
      id: 'operation-1',
      operationType: OperationalOrderType.CORTE,
      status: OperationalOrderStatus.PENDIENTE,
      tizadaAt: null,
      customerOrderItem: { id: 'item-1' },
    };
    const { service, operationsRepository } = makeService();
    operationsRepository.findOne.mockResolvedValueOnce(operation).mockResolvedValueOnce(operation);
    const user = { id: 'design-1', role: 'USER', isDesign: true } as never;

    await service.markTizada('operation-1', user);

    expect(operation.tizadaAt).toBeInstanceOf(Date);
    expect(operationsRepository.save).toHaveBeenCalledWith(operation);
  });

  it('selects the next decorated sector after the cut is complete', () => {
    const { service } = makeService();
    const operation = {
      operationType: OperationalOrderType.CORTE,
      requestedQuantity: 44,
      details: { embroidery: { enabled: true } },
      loads: [{ sectorCode: 'CORTE', quantity: 44 }],
    };
    const user = {
      role: 'USER',
      isProduction: true,
      permissions: [{ sectorCode: null, action: 'FINALIZAR_ETAPA', isAllowed: true }],
    } as never;

    expect((service as never as { loadSectorForUser: (value: unknown, actor: unknown) => string | null }).loadSectorForUser(operation, user)).toBe('BORDADO');
  });

  it('does not hide completed design work from production order visibility', async () => {
    const { service } = makeService();
    const andWhere = jest.fn().mockReturnThis();
    const queryBuilder = {
      leftJoinAndSelect: jest.fn().mockReturnThis(),
      orderBy: jest.fn().mockReturnThis(),
      skip: jest.fn().mockReturnThis(),
      take: jest.fn().mockReturnThis(),
      where: jest.fn().mockReturnThis(),
      andWhere,
      getManyAndCount: jest.fn().mockResolvedValue([[], 0]),
    };
    Object.assign(service, {
      ordersRepository: { createQueryBuilder: jest.fn().mockReturnValue(queryBuilder) },
    });

    await service.findAll({}, { role: 'USER', isProduction: true } as never);

    expect(andWhere).toHaveBeenCalledWith(expect.stringContaining('tracking_status'), expect.objectContaining({ dispatched: 'DESPACHADO' }));
  });


  it("blocks tizada until every enabled decoration is approved", async () => {
    const { service, item, operationsRepository } = makeService();
    item.designStatus = "APROBADO";
    item.embroideryApprovalStatus = "PENDIENTE";
    item.printingApprovalStatus = "NO_APLICA";
    operationsRepository.findOne.mockResolvedValue({
      id: "operation-1",
      operationType: OperationalOrderType.CORTE,
      status: OperationalOrderStatus.ESPERANDO_TIZADA,
      tizadaAt: null,
      details: { embroidery: { enabled: true }, printing: { enabled: false } },
      customerOrderItem: item,
    });

    await expect(service.markTizada("operation-1", { role: "USER", isDesign: true } as never)).rejects.toThrow("Falta aprobar Bordado");
  });
});
