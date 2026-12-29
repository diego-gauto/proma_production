import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { execFile } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { unlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, Repository } from 'typeorm';
import { Article } from '../articles/entities/article.entity';
import { ArticleOperationType } from '../articles/entities/article-operation-type';
import { OrderFabricUseType, SectorCode } from '../catalog/entities/catalog.enums';
import { Fabric } from '../catalog/entities/fabric.entity';
import { FabricRoll } from '../inventory/entities/fabric-roll.entity';
import { Workshop } from '../workshops/entities/workshop.entity';
import { Client } from '../clients/entities/client.entity';
import { AuthenticatedUser } from '../auth/types/authenticated-user.type';
import { User } from '../users/entities/user.entity';
import {
  AddCustomerOrderItemDto,
  CreateCustomerOrderDto,
  CustomerOrderItemInputDto,
  RegisterCustomerOrderOperationLoadDto,
  UpdateCustomerOrderItemDto,
  CustomerOrderQueryDto,
} from './dto/customer-order.dto';
import { CustomerOrderItem } from './entities/customer-order-item.entity';
import { CustomerOrderItemStatus } from './domain/customer-order-item-status';
import { CustomerOrder } from './entities/customer-order.entity';
import { CustomerOrderStatus, CustomerOrderTrackingStatus } from './entities/customer-order.enums';
import { CustomerOrderOperation } from './entities/customer-order-operation.entity';
import { CustomerOrderItemSize } from './entities/customer-order-item-size.entity';
import { CustomerOrderOperationLoad } from './entities/customer-order-operation-load.entity';
import { CustomerOrderOperationLoadSize } from './entities/customer-order-operation-load-size.entity';
import { OperationalOrderStatus, OperationalOrderType } from './entities/operational-order.enums';
import { CreateCustomerOrderOperationDto } from './dto/customer-order.dto';
import { isCustomerOrderUuid } from './customer-order-identifier';
import { parsePdfOrderText, ParsedPdfOrder } from './pdf-order-parser';
import { cuttingSheetFilename, generateCuttingSheetWorkbook } from './cutting-sheet.generator';
import { sumSectorQuantities } from './customer-order-operation-progress';
import { isReadyForConfectionAssignment } from './customer-operation-readiness';
import { designStatusForOperations } from './domain/customer-order-design-visibility';
import type { CuttingSheetOption } from './cutting-sheet.mapper';

const execFileAsync = promisify(execFile);

@Injectable()
export class CustomerOrdersService {
  constructor(
    @InjectRepository(CustomerOrder)
    private readonly ordersRepository: Repository<CustomerOrder>,
    @InjectRepository(CustomerOrderItem)
    private readonly itemsRepository: Repository<CustomerOrderItem>,
    @InjectRepository(Client)
    private readonly clientsRepository: Repository<Client>,
    @InjectRepository(Article)
    private readonly articlesRepository: Repository<Article>,
    @InjectRepository(User)
    private readonly usersRepository: Repository<User>,
    @InjectRepository(Fabric)
    private readonly fabricsRepository: Repository<Fabric>,
    @InjectRepository(CustomerOrderOperation)
    private readonly operationsRepository: Repository<CustomerOrderOperation>,
    @InjectRepository(CustomerOrderItemSize)
    private readonly itemSizesRepository: Repository<CustomerOrderItemSize>,
    @InjectRepository(CustomerOrderOperationLoad)
    private readonly operationLoadsRepository: Repository<CustomerOrderOperationLoad>,
    @InjectRepository(CustomerOrderOperationLoadSize)
    private readonly operationLoadSizesRepository: Repository<CustomerOrderOperationLoadSize>,
    @InjectRepository(FabricRoll)
    private readonly fabricRollsRepository: Repository<FabricRoll>,
  ) {}

  async create(dto: CreateCustomerOrderDto, userId: string): Promise<CustomerOrder> {
    const [client, createdBy] = await Promise.all([
      this.clientsRepository.findOneBy({ id: dto.clientId }),
      this.usersRepository.findOneBy({ id: userId }),
    ]);
    if (!client) throw new NotFoundException('Cliente no encontrado');
    if (!createdBy) throw new NotFoundException('Usuario creador no encontrado');

    const items = await this.buildItems(dto.items);
    const order = this.ordersRepository.create({
      internalCode: await this.nextInternalCode(),
      externalCode: dto.externalCode ?? null,
      orderDate: dto.orderDate ?? null,
      client,
      createdBy,
      probableDispatchAt: dto.probableDispatchAt ? new Date(dto.probableDispatchAt) : null,
      notes: dto.notes ?? null,
      status: CustomerOrderStatus.ACTIVO,
      confirmedAt: new Date(),
      items,
    });
    const saved = await this.ordersRepository.save(order);
    return this.findOne(saved.id);
  }

  async importPdf(file?: { buffer: Buffer; mimetype: string; originalname: string }): Promise<ParsedPdfOrder> {
    if (!file?.buffer?.length) throw new BadRequestException('Seleccioná un archivo PDF.');
    if (file.mimetype !== 'application/pdf' && !file.originalname.toLowerCase().endsWith('.pdf')) {
      throw new BadRequestException('El formato del pedido es incorrecto.');
    }
    const path = join(tmpdir(), 'proma-order-' + randomUUID() + '.pdf');
    try {
      await writeFile(path, file.buffer);
      const result = await execFileAsync('pdftotext', ['-layout', path, '-'], { maxBuffer: 5 * 1024 * 1024 });
      return parsePdfOrderText(result.stdout);
    } catch (error) {
      if (error instanceof Error && error.message.includes('No se encontraron')) throw new BadRequestException(error.message);
      throw new BadRequestException('El formato del pedido es incorrecto.');
    } finally {
      await unlink(path).catch(() => undefined);
    }
  }

  async findAll(query: CustomerOrderQueryDto, user?: AuthenticatedUser): Promise<{ items: CustomerOrder[]; total: number; page: number; limit: number }> {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const qb = this.ordersRepository.createQueryBuilder('customerOrder')
      .leftJoinAndSelect('customerOrder.client', 'client')
      .leftJoinAndSelect('customerOrder.createdBy', 'createdBy')
      .leftJoinAndSelect('customerOrder.items', 'items')
      .leftJoinAndSelect('items.article', 'article')
      .leftJoinAndSelect('items.operations', 'operations')
      .orderBy('customerOrder.createdAt', 'DESC')
      .skip((page - 1) * limit)
      .take(limit);
    if (query.search) {
      const search = `%${query.search}%`;
      if (query.searchBy === 'client') {
        qb.where('client.business_name ILIKE :search', { search });
      } else {
        qb.where('customerOrder.internal_code ILIKE :search OR customerOrder.external_code ILIKE :search', { search });
      }
    }
    if (user && user.role !== 'ADMIN' && user.isProduction) qb.andWhere('customerOrder.status <> :completed AND customerOrder.tracking_status <> :dispatched', { completed: CustomerOrderStatus.COMPLETO, dispatched: CustomerOrderTrackingStatus.DESPACHADO });
    if (query.view === 'expedition') {
      if (user && !this.hasExpeditionAccess(user)) qb.andWhere('1 = 0');
    } else if (user && !this.hasDesignAccess(user)) {
      qb.andWhere('1 = 0');
    } else if (user && user.role !== 'ADMIN' && !user.isExpedition && !user.isProduction) {
      qb.andWhere(`EXISTS (SELECT 1 FROM customer_order_items design_item WHERE design_item.customer_order_id = customerOrder.id AND (NOT EXISTS (SELECT 1 FROM customer_order_operations design_operation WHERE design_operation.customer_order_item_id = design_item.id AND design_operation.status <> 'CANCELADO') OR EXISTS (SELECT 1 FROM customer_order_operations pending_cut WHERE pending_cut.customer_order_item_id = design_item.id AND pending_cut.status <> 'CANCELADO' AND pending_cut.operation_type = 'CORTE' AND pending_cut.tizada_at IS NULL)))`);
    }
    const [items, total] = await qb.getManyAndCount();
    return { items: items.map((order) => this.decorateOrderForClient(order)), total, page, limit };
  }

  async findOne(id: string): Promise<CustomerOrder> {
    const where = isCustomerOrderUuid(id) ? [{ id }, { internalCode: id }] : { internalCode: id };
    const order = await this.ordersRepository.findOne({
      where,
      relations: { client: true, createdBy: true, items: { article: true, sizes: true, operations: { createdBy: true, loads: { loadedBy: true, sizes: true } } } },
    });
    if (!order) throw new NotFoundException('Pedido no encontrado');
    return this.decorateOrderForClient(order);
  }

  private decorateOrderForClient(order: CustomerOrder): CustomerOrder {
    for (const item of order.items ?? []) {
      const approved = item.designStatus === 'APROBADO' || item.designStatus === 'DERIVADO';
      item.designStatus = designStatusForOperations(item.operations ?? [], approved) as never;
    }
    return order;
  }

  async confirm(id: string): Promise<CustomerOrder> {
    const order = await this.findOne(id);
    if (order.status !== CustomerOrderStatus.BORRADOR) {
      throw new ConflictException('Solo se puede confirmar un pedido en borrador');
    }
    order.status = CustomerOrderStatus.ACTIVO;
    order.confirmedAt = new Date();
    await this.ordersRepository.save(order);
    return this.findOne(id);
  }

  async approveItem(itemId: string, user: AuthenticatedUser, approvalType: 'PRODUCTO' | 'BORDADO' | 'ESTAMPADO' = 'PRODUCTO'): Promise<CustomerOrder> {
    if (user.role !== 'ADMIN' && !user.isDesign) throw new ForbiddenException('Solo Diseño puede aprobar artículos');
    const item = await this.itemsRepository.findOne({ where: { id: itemId }, relations: { customerOrder: true, operations: true } });
    if (!item) throw new NotFoundException('Ítem del pedido no encontrado');
    if (item.customerOrder.status === CustomerOrderStatus.CANCELADO) throw new ConflictException('El pedido está cancelado');
    const active = item.operations.filter((operation) => operation.status !== OperationalOrderStatus.CANCELADO);
    if (approvalType === 'BORDADO' || approvalType === 'ESTAMPADO') {
      const key = approvalType === 'BORDADO' ? 'embroidery' : 'printing';
      if (!active.some((operation) => this.detailEnabled(operation.details?.[key]))) throw new ConflictException('El artículo no requiere esa aprobación');
      if (approvalType === 'BORDADO') item.embroideryApprovalStatus = 'APROBADO';
      else item.printingApprovalStatus = 'APROBADO';
    } else {
      // Existing orders created before the approval-flow migration store the same
      // pending state as FALTA_APROBACION. Both values must remain approvable.
      if (item.designStatus !== 'ESPERA_APROBACION' && item.designStatus !== 'FALTA_APROBACION') {
        throw new ConflictException('El producto ya fue aprobado o derivado');
      }
      item.designStatus = 'APROBADO';
      for (const operation of active) {
        if (operation.operationType === OperationalOrderType.CORTE && !operation.tizadaAt) operation.status = OperationalOrderStatus.ESPERANDO_TIZADA;
        if (operation.operationType === OperationalOrderType.PROCESO) operation.status = OperationalOrderStatus.ESPERANDO_PREPARACION;
        if (operation.operationType === OperationalOrderType.CORTE || operation.operationType === OperationalOrderType.PROCESO) { operation.approvedAt = new Date(); await this.operationsRepository.save(operation); }
      }
    }
    await this.itemsRepository.save(item);
    return this.findOne(item.customerOrder.id);
  }

  async createOperation(itemId: string, dto: CreateCustomerOrderOperationDto, userId: string): Promise<CustomerOrderOperation> {
    const item = await this.itemsRepository.findOne({ where: { id: itemId }, relations: { article: true, customerOrder: true, operations: true } });
    if (!item) throw new NotFoundException('Ítem del pedido no encontrado');
    if (item.customerOrder.status === CustomerOrderStatus.BORRADOR) throw new ConflictException('Confirmá el pedido antes de generar órdenes');
    if (item.customerOrder.status === CustomerOrderStatus.CANCELADO) throw new ConflictException('El pedido está cancelado');
    const operationType = dto.operationType ?? (item.article.operationType === ArticleOperationType.CORTE ? OperationalOrderType.CORTE : item.article.operationType === ArticleOperationType.PROCESO ? OperationalOrderType.PROCESO : OperationalOrderType.PREPARACION);
    if (item.operations.some((operation) => operation.status !== OperationalOrderStatus.CANCELADO)) throw new ConflictException('El artículo ya tiene una orden generada');
    if (dto.requestedQuantity <= 0) throw new BadRequestException('La cantidad debe ser mayor a cero');
    const createdBy = await this.usersRepository.findOneBy({ id: userId });
    if (!createdBy) throw new NotFoundException('Usuario creador no encontrado');
    const operation = this.operationsRepository.create({
      internalCode: await this.nextOperationCode(operationType), operationType,
      status: item.designStatus === 'APROBADO' && operationType === OperationalOrderType.CORTE ? OperationalOrderStatus.ESPERANDO_TIZADA : item.designStatus === 'APROBADO' && operationType === OperationalOrderType.PROCESO ? OperationalOrderStatus.ESPERANDO_PREPARACION : OperationalOrderStatus.PENDIENTE, requestedQuantity: dto.requestedQuantity,
      completedQuantity: 0, note: dto.note ?? null, details: dto.details ?? null, customerOrderItem: item, createdBy,
    });
    const saved = await this.operationsRepository.save(operation);
    const details = dto.details ?? {};
    item.embroideryApprovalStatus = operationType === OperationalOrderType.CORTE || operationType === OperationalOrderType.PROCESO ? (this.detailEnabled(details.embroidery) ? 'PENDIENTE' : 'NO_APLICA') : 'NO_APLICA';
    item.printingApprovalStatus = operationType === OperationalOrderType.CORTE || operationType === OperationalOrderType.PROCESO ? (this.detailEnabled(details.printing) ? 'PENDIENTE' : 'NO_APLICA') : 'NO_APLICA';
    await this.itemsRepository.update(item.id, { embroideryApprovalStatus: item.embroideryApprovalStatus, printingApprovalStatus: item.printingApprovalStatus });
    if (item.designStatus === 'APROBADO') {
      await this.itemsRepository.update(item.id, { designStatus: 'DERIVADO' });
    }
    return this.findOperation(saved.id);
  }

  async generateCuttingSheet(operationId: string): Promise<{ buffer: Buffer; filename: string }> {
    const operation = await this.operationsRepository.findOne({
      where: { id: operationId },
      relations: { customerOrderItem: { article: true, sizes: true, customerOrder: { client: true } } },
    });
    if (!operation) throw new NotFoundException('Orden operativa no encontrada');
    if (operation.operationType !== OperationalOrderType.CORTE) throw new BadRequestException('La planilla Excel solo corresponde a órdenes de corte');

    const note = parseCutOperationDetails(operation.details, operation.note);
    const fabricIds = [note.fabricId, ...note.complementaryFabrics.map((fabric) => fabric.fabricId)].filter((id): id is string => Boolean(id));
    const fabrics = fabricIds.length ? await this.fabricsRepository.findBy(fabricIds.map((id) => ({ id }))) : [];
    const fabricName = (id: string | null | undefined, selectedColor?: string | null): string => {
      const fabric = fabrics.find((entry) => entry.id === id);
      const color = selectedColor || fabric?.color;
      return fabric ? `${fabric.code} · ${fabric.name}${color ? ` · ${color}` : ''}` : '';
    };
    const sizes = Object.fromEntries((note.sizes ? Object.entries(note.sizes) : operation.customerOrderItem.sizes.map((size) => [size.sizeLabel, size.quantity])).map(([label, quantity]) => [label, Number(quantity) || 0]));
    const input = {
      operationCode: operation.internalCode,
      articleCode: operation.customerOrderItem.article.code,
      articleDescription: operation.customerOrderItem.article.name,
      clientName: operation.customerOrderItem.customerOrder.client.businessName,
      orderCode: operation.customerOrderItem.customerOrder.internalCode,
      color: parseOrderItemColor(operation.customerOrderItem.notes),
      observations: note.observations ?? '',
      embroidery: note.embroidery ?? disabledCutOption(),
      printing: note.printing ?? disabledCutOption(),
      neckAndCuffs: mergeCutOptions(note.trims),
      mainFabric: fabricName(note.fabricId, note.fabricColor),
      complementaryFabrics: note.complementaryFabrics.map((fabric) => ({ name: fabricName(fabric.fabricId, fabric.color), usage: fabric.usage ?? '' })).filter((fabric) => fabric.name),
      sizes,
      total: Object.values(sizes).reduce((sum, quantity) => sum + quantity, 0),
    };
    return { buffer: await generateCuttingSheetWorkbook(input), filename: cuttingSheetFilename(operation.customerOrderItem.customerOrder.internalCode, operation.internalCode) };
  }

  async markTizada(operationId: string, user: AuthenticatedUser): Promise<CustomerOrderOperation> {
    if (user.role !== 'ADMIN' && !user.isDesign) throw new ForbiddenException('Solo Diseño puede marcar la tizada');
    const operation = await this.operationsRepository.findOne({ where: { id: operationId }, relations: { customerOrderItem: true } });
    if (!operation) throw new NotFoundException('Orden operativa no encontrada');
    if (operation.operationType !== OperationalOrderType.CORTE) throw new ConflictException('Solo las órdenes de corte tienen tizada');
    if (operation.status === OperationalOrderStatus.CANCELADO) throw new ConflictException('La orden está cancelada');
    if (operation.customerOrderItem.designStatus && operation.customerOrderItem.designStatus !== 'APROBADO' && operation.customerOrderItem.designStatus !== 'DERIVADO') throw new ConflictException('Primero aprobá el producto en Diseño');
    if (this.detailEnabled(operation.details?.embroidery) && operation.customerOrderItem.embroideryApprovalStatus !== 'APROBADO') throw new ConflictException('Falta aprobar Bordado');
    if (this.detailEnabled(operation.details?.printing) && operation.customerOrderItem.printingApprovalStatus !== 'APROBADO') throw new ConflictException('Falta aprobar Estampado');
    if (!operation.tizadaAt) {
      operation.tizadaAt = new Date();
      operation.status = OperationalOrderStatus.ESPERANDO_CORTE;
      await this.operationsRepository.save(operation);
    }
    return this.findOperation(operation.id);
  }

  async assignConfectionWorkshop(operationId: string, workshopId: string, user: AuthenticatedUser): Promise<CustomerOrderOperation> {
    const canAssign = user.role === 'ADMIN' || (user.permissions ?? []).some((permission) => permission.isAllowed && permission.action === 'FINALIZAR_ETAPA' && (permission.sectorCode === null || permission.sectorCode === SectorCode.CONFECCION));
    if (!canAssign) throw new ForbiddenException('No tenés permisos para asignar confección');
    const operation = await this.findOperation(operationId);
    if (operation.operationType !== OperationalOrderType.CORTE) throw new ConflictException('Solo una orden de corte puede enviarse a confección');
    if (!isReadyForConfectionAssignment({ requestedQuantity: operation.requestedQuantity, loads: operation.loads, details: operation.details })) throw new ConflictException('El corte todavía no completó Corte, Bordado y/o Estampado');
    const workshop = await this.ordersRepository.manager.getRepository(Workshop).findOne({ where: { id: workshopId, isActive: true }, relations: { contacts: true } });
    if (!workshop) throw new NotFoundException('Taller no encontrado o inactivo');
    if (!workshop.specialties.includes(SectorCode.CONFECCION)) throw new BadRequestException('El taller seleccionado no tiene especialidad de Confección');
    const details = { ...(operation.details ?? {}), confectionWorkshopId: workshop.id, confectionWorkshopName: workshop.name, confectionAssignedAt: new Date().toISOString() };
    await this.operationsRepository.update(operation.id, { details });
    return this.findOperation(operation.id);
  }

  async registerOperationLoad(operationId: string, dto: RegisterCustomerOrderOperationLoadDto, user: AuthenticatedUser): Promise<CustomerOrderOperation> {
    const canExpedition = user.role === 'ADMIN' || Boolean(user.isExpedition);
    const operation = await this.findOperation(operationId);
    const sectorCode = this.loadSectorForUser(operation, user);
    if (!sectorCode && !canExpedition) throw new ForbiddenException('No tenés permisos para cargar esta orden');
    const item = await this.itemsRepository.findOne({
      where: { id: operation.customerOrderItem.id },
      relations: { customerOrder: { items: { operations: true } }, operations: { loads: { sizes: true, fabric: true, fabricRoll: { entry: { fabric: true } } } }, sizes: true },
    });
    if (!item) throw new NotFoundException('Artículo del pedido no encontrado');

    const isCutLoad = sectorCode === SectorCode.CORTE;
    const cutDetails = isCutLoad ? parseCutOperationDetails(operation.details, operation.note) : null;
    const fabricRoll = isCutLoad && dto.fabricRollId
      ? await this.fabricRollsRepository.findOne({ where: { id: dto.fabricRollId }, relations: { entry: { fabric: true } } })
      : null;
    if (isCutLoad) {
      if (!operation.tizadaAt) throw new ConflictException('La tizada todavía no fue enviada a Corte');
      if (dto.fabricUseType && dto.fabricUseType !== OrderFabricUseType.PRIMARIA) {
        throw new BadRequestException('Esta orden solo permite cargar la tela principal');
      }
      if (!dto.fabricId || dto.fabricId !== cutDetails?.fabricId) {
        throw new BadRequestException('Seleccioná la tela principal de la orden');
      }
      if (!fabricRoll) throw new BadRequestException("Seleccioná el rollo de la tela principal");
      if (dto.fabricQuantity === undefined || dto.fabricQuantity <= 0) throw new BadRequestException("Ingresá el consumo del rollo");
      if (fabricRoll.entry.fabric.id !== cutDetails.fabricId) throw new BadRequestException("El rollo no pertenece a la tela principal de la orden");
      if (dto.fabricQuantity > Number(fabricRoll.currentQuantity)) throw new BadRequestException("El consumo supera lo disponible en el rollo");
      if (operation.status === OperationalOrderStatus.CANCELADO) {
        throw new ConflictException('La orden está cancelada');
      }
    }

    const requestedBySize = new Map(item.sizes.map((size) => [size.sizeLabel, size.quantity]));
    const previousBySize = new Map<string, number>();
    for (const load of operation.loads ?? []) {
      if ((load.sectorCode ?? SectorCode.CORTE) !== sectorCode) continue;
      for (const size of load.sizes ?? []) previousBySize.set(size.sizeLabel, (previousBySize.get(size.sizeLabel) ?? 0) + size.quantity);
    }
    const inputSizes = dto.sizes?.filter((size) => size.quantity > 0) ?? [];
    const duplicateLabels = new Set<string>();
    for (const size of inputSizes) {
      if (duplicateLabels.has(size.label)) throw new BadRequestException(`El talle ${size.label} está repetido`);
      duplicateLabels.add(size.label);
      if (requestedBySize.size && !requestedBySize.has(size.label)) throw new BadRequestException(`El talle ${size.label} no pertenece al artículo`);
      const next = (previousBySize.get(size.label) ?? 0) + size.quantity;
      if (requestedBySize.size && next > (requestedBySize.get(size.label) ?? 0)) throw new BadRequestException(`La carga supera el faltante del talle ${size.label}`);
    }
    const quantity = inputSizes.reduce((sum, size) => sum + size.quantity, 0) || dto.quantity || 0;
    if (!Number.isInteger(quantity) || quantity <= 0) throw new BadRequestException('Ingresá al menos una cantidad por talle');

    if (isCutLoad) {
      const loadedBy = await this.usersRepository.findOneBy({ id: user.id });
      if (!loadedBy) throw new NotFoundException('Usuario cargador no encontrado');
      const load = this.operationLoadsRepository.create({
        operation,
        loadedBy,
        sectorCode,
        fabric: { id: dto.fabricId } as Fabric,
        fabricRoll,
        fabricQuantity: dto.fabricQuantity === undefined ? null : String(dto.fabricQuantity),
        fabricUnit: fabricRoll?.entry.fabric.consumptionUnit ?? dto.fabricUnit ?? null,
        fabricUseType: OrderFabricUseType.PRIMARIA,
        lotCode: dto.lotCode?.trim() || "Lote " + ((operation.loads?.length ?? 0) + 1),
        quantity,
        sizes: inputSizes.map((size) => this.operationLoadSizesRepository.create({
          sizeLabel: size.label,
          quantity: size.quantity,
          sortOrder: item.sizes.find((entry) => entry.sizeLabel === size.label)?.sortOrder ?? 0,
        })),
      });
      operation.completedQuantity = previousBySize.size
        ? [...previousBySize.values()].reduce((sum, value) => sum + value, 0) + quantity
        : quantity;
      operation.status = operation.completedQuantity >= operation.requestedQuantity
        ? OperationalOrderStatus.LISTO
        : OperationalOrderStatus.PARCIAL;
      await this.ordersRepository.manager.transaction(async (manager) => {
        await manager.getRepository(CustomerOrderOperationLoad).save(load);
        await manager.getRepository(CustomerOrderOperation).update(operation.id, {
          completedQuantity: operation.completedQuantity,
          status: operation.status,
        });
      });
      return this.findOperation(operation.id);
    }

    if (operation.operationType === OperationalOrderType.PREPARACION) {
      if (operation.status !== OperationalOrderStatus.LISTO) throw new ConflictException('La orden todavía no está disponible para Expedición');
      const nextPrepared = item.preparedQuantity + quantity;
      if (nextPrepared > item.requestedQuantity) throw new BadRequestException('La carga supera la cantidad pendiente de preparación');
      item.preparedQuantity = nextPrepared;
      await this.itemsRepository.save(item);
      await this.updateOrderTrackingStatus(item.customerOrder);
      return this.findOperation(operation.id);
    }

    const previousSectorCompleted = sumSectorQuantities(operation.loads ?? [], sectorCode ?? SectorCode.CORTE);
    const nextCompleted = previousSectorCompleted + quantity;
    if (nextCompleted > operation.requestedQuantity) throw new BadRequestException('La carga supera la cantidad de la orden');
    const loadedBy = await this.usersRepository.findOneBy({ id: user.id });
    if (!loadedBy) throw new NotFoundException('Usuario cargador no encontrado');
    const load = this.operationLoadsRepository.create({ operation, loadedBy, sectorCode, quantity, sizes: inputSizes.map((size) => this.operationLoadSizesRepository.create({ sizeLabel: size.label, quantity: size.quantity, sortOrder: requestedBySize.get(size.label) === undefined ? 0 : item.sizes.find((entry) => entry.sizeLabel === size.label)?.sortOrder ?? 0 })) });
    operation.completedQuantity = nextCompleted;
    operation.status = nextCompleted === operation.requestedQuantity ? OperationalOrderStatus.LISTO : OperationalOrderStatus.PARCIAL;
    if (nextCompleted === operation.requestedQuantity) operation.completedAt = new Date();
    item.preparedQuantity = nextCompleted;
    item.completedQuantity = nextCompleted;
    item.status = nextCompleted >= item.requestedQuantity ? 'LISTO' as never : 'PARCIAL' as never;
    if (nextCompleted >= item.requestedQuantity) item.readyAt = new Date();
    await this.ordersRepository.manager.transaction(async (manager) => {
      await manager.getRepository(CustomerOrderOperationLoad).save(load);
      await manager.getRepository(CustomerOrderOperation).update(operation.id, {
        completedQuantity: operation.completedQuantity,
        status: operation.status,
        completedAt: operation.completedAt ?? null,
      });
      await manager.getRepository(CustomerOrderItem).update(item.id, {
        preparedQuantity: item.preparedQuantity,
        completedQuantity: item.completedQuantity,
        status: item.status,
        readyAt: item.readyAt ?? null,
      });
      await this.updateOrderTrackingStatus(item.customerOrder, manager);
    });
    return this.findOperation(operation.id);
  }

  private canLoadSector(user: AuthenticatedUser, sector: SectorCode): boolean {
    return user.role === 'ADMIN' || (user.permissions ?? []).some((permission) =>
      permission.isAllowed && permission.action === 'FINALIZAR_ETAPA' &&
      (permission.sectorCode === null || permission.sectorCode === sector),
    );
  }

  private detailEnabled(value: unknown): boolean {
    return value === true || (typeof value === 'object' && value !== null && (value as { enabled?: unknown }).enabled === true);
  }

  private loadSectorForUser(operation: CustomerOrderOperation, user: AuthenticatedUser): SectorCode | null {
    const cutCompleted = operation.operationType === OperationalOrderType.CORTE &&
      sumSectorQuantities(operation.loads ?? [], SectorCode.CORTE) >= operation.requestedQuantity;
    if (this.canLoadSector(user, SectorCode.CORTE) && operation.operationType === OperationalOrderType.CORTE && !cutCompleted) return SectorCode.CORTE;
    const details = operation.details ?? {};
    const decoratedCandidates: Array<[SectorCode, unknown]> = [
      [SectorCode.BORDADO, details.embroidery],
      [SectorCode.ESTAMPADO, details.printing],
      [SectorCode.ATRAQUE, details.atraque],
    ];
    const decoratedSector = decoratedCandidates.find(([sector, value]) => this.detailEnabled(value) && this.canLoadSector(user, sector))?.[0];
    if (decoratedSector) return decoratedSector;
    const processSectors = [SectorCode.CONFECCION, SectorCode.OJAL_BOTON, SectorCode.PLANCHA, SectorCode.TERMINACION];
    return processSectors.find((sector) => this.canLoadSector(user, sector)) ?? null;
  }

  async updateItem(itemId: string, dto: UpdateCustomerOrderItemDto): Promise<CustomerOrder> {
    const item = await this.itemsRepository.findOne({
      where: { id: itemId },
      relations: { customerOrder: true, operations: true, article: true },
    });
    if (!item) throw new NotFoundException('Ítem del pedido no encontrado');
    if (item.operations.length > 0) throw new ConflictException('El artículo no se puede editar después de iniciar el corte');
    if (item.customerOrder.status === CustomerOrderStatus.CANCELADO) throw new ConflictException('El pedido está cancelado');
    if (dto.articleId) {
      const article = await this.articlesRepository.findOneBy({ id: dto.articleId });
      if (!article) throw new NotFoundException('Artículo no encontrado');
      item.article = article;
    }
    if (dto.requestedQuantity !== undefined) item.requestedQuantity = dto.requestedQuantity;
    if (dto.notes !== undefined) item.notes = dto.notes;
    if (dto.sizes) await this.replaceItemSizes(item, dto.sizes);
    await this.itemsRepository.save(item);
    return this.findOne(item.customerOrder.id);
  }

  async deleteItem(itemId: string): Promise<CustomerOrder> {
    const item = await this.itemsRepository.findOne({
      where: { id: itemId },
      relations: { customerOrder: { items: true }, operations: true },
    });
    if (!item) throw new NotFoundException('Ítem del pedido no encontrado');
    if (item.operations.length > 0) throw new ConflictException('El artículo no se puede eliminar después de iniciar el corte');
    if (item.customerOrder.items.length <= 1) throw new ConflictException('El pedido debe conservar al menos un artículo');
    await this.itemsRepository.remove(item);
    return this.findOne(item.customerOrder.id);
  }


  private hasDesignAccess(user: AuthenticatedUser): boolean {
    return user.role === 'ADMIN' || Boolean(user.isDesign) || Boolean(user.isProduction);
  }

  private hasExpeditionAccess(user: AuthenticatedUser): boolean {
    return user.role === 'ADMIN' || Boolean(user.isExpedition);
  }

  private async updateOrderTrackingStatus(order: CustomerOrder, manager: EntityManager = this.ordersRepository.manager): Promise<void> {
    if (!order?.items?.length) return;
    const prepared = order.items.every((orderItem) => {
      const preparation = orderItem.operations.find((entry) => entry.operationType === OperationalOrderType.PREPARACION && entry.status !== OperationalOrderStatus.CANCELADO);
      return orderItem.preparedQuantity >= orderItem.requestedQuantity || Boolean(preparation && preparation.status === OperationalOrderStatus.LISTO && preparation.completedQuantity >= preparation.requestedQuantity);
    });
    if (prepared) {
      order.trackingStatus = CustomerOrderTrackingStatus.PREPARADO;
      await manager.getRepository(CustomerOrder).update(order.id, {
        trackingStatus: CustomerOrderTrackingStatus.PREPARADO,
      });
    }
  }

  async findOperationForSector(id: string): Promise<CustomerOrderOperation & { fabricDetails: { id: string; code: string; name: string; color?: string | null; consumptionUnit?: 'm' | 'kg' }[] }> {
    const operation = await this.findOperation(id);
    const details = parseCutOperationDetails(operation.details, operation.note);
    const ids = [details.fabricId, ...details.complementaryFabrics.map((fabric) => fabric.fabricId)].filter((value): value is string => Boolean(value));
    const fabrics = ids.length ? await this.fabricsRepository.findBy(ids.map((fabricId) => ({ id: fabricId }))) : [];
    return {
      ...operation,
      fabricDetails: fabrics.map((fabric) => ({ id: fabric.id, code: fabric.code, name: fabric.name, color: fabric.color, consumptionUnit: fabric.consumptionUnit })),
    };
  }

  private async findOperation(id: string): Promise<CustomerOrderOperation> {
    const operation = await this.operationsRepository.findOne({ where: { id }, relations: { customerOrderItem: { article: true, sizes: true, customerOrder: { client: true } }, createdBy: true, loads: { loadedBy: true, sizes: true, fabric: true, fabricRoll: { entry: { fabric: true } } } } });
    if (!operation) throw new NotFoundException('Orden operativa no encontrada');
    return operation;
  }

  private async nextOperationCode(operationType: OperationalOrderType): Promise<string> {
    const year = new Date().getFullYear();
    const prefix = operationType === OperationalOrderType.CORTE ? "OC" : operationType === OperationalOrderType.PROCESO ? "OT" : "OP";
    const latest = await this.operationsRepository.createQueryBuilder("operation").where("operation.internal_code LIKE :pattern", { pattern: `${prefix}-${year}-%` }).orderBy("operation.internal_code", "DESC").getOne();
    const current = latest ? Number(latest.internalCode.split("-").at(-1)) : 0;
    return `${prefix}-${year}-${String(current + 1).padStart(6, "0")}`;
  }

  async addItem(id: string, dto: AddCustomerOrderItemDto): Promise<CustomerOrder> {
    const order = await this.findOne(id);
    if (order.status === CustomerOrderStatus.COMPLETO || order.status === CustomerOrderStatus.CANCELADO) {
      throw new ConflictException('No se pueden agregar ítems a este pedido');
    }
    const [article] = await Promise.all([this.articlesRepository.findOneBy({ id: dto.articleId })]);
    if (!article) throw new NotFoundException('Artículo no encontrado');
    const item = this.itemsRepository.create({
      customerOrder: order,
      article,
      requestedQuantity: dto.requestedQuantity,
      completedQuantity: 0,
      notes: dto.notes ?? null,
      sizes: dto.sizes?.map((size) => this.itemSizesRepository.create({ sizeLabel: size.label, quantity: size.quantity, sortOrder: size.sortOrder })),
    });
    await this.itemsRepository.save(item);
    return this.findOne(id);
  }

  private async buildItems(inputs: CustomerOrderItemInputDto[]): Promise<CustomerOrderItem[]> {
    return Promise.all(inputs.map(async (input) => {
      const article = await this.articlesRepository.findOneBy({ id: input.articleId });
      if (!article) throw new NotFoundException(`Artículo no encontrado: ${input.articleId}`);
      return this.itemsRepository.create({
        article,
        requestedQuantity: input.requestedQuantity,
        completedQuantity: 0,
        notes: input.notes ?? null,
        sizes: input.sizes?.map((size) => this.itemSizesRepository.create({ sizeLabel: size.label, quantity: size.quantity, sortOrder: size.sortOrder })),
      });
    }));
  }

  private async replaceItemSizes(item: CustomerOrderItem, sizes: { label: string; quantity: number; sortOrder: number }[]): Promise<void> {
    await this.itemSizesRepository.delete({ customerOrderItem: { id: item.id } });
    item.sizes = sizes.map((size) => this.itemSizesRepository.create({
      customerOrderItem: item,
      sizeLabel: size.label,
      quantity: size.quantity,
      sortOrder: size.sortOrder,
    }));
    await this.itemSizesRepository.save(item.sizes);
  }

  private async nextInternalCode(): Promise<string> {
    const year = new Date().getFullYear();
    const latest = await this.ordersRepository.createQueryBuilder('customerOrder')
      .where('customerOrder.internal_code LIKE :prefix', { prefix: `PED-${year}-%` })
      .orderBy('customerOrder.internal_code', 'DESC')
      .getOne();
    const current = latest ? Number(latest.internalCode.split('-').at(-1)) : 0;
    return `PED-${year}-${String(current + 1).padStart(6, '0')}`;
  }
}


type CutOperationNote = {
  fabricId?: string | null;
  fabricColor?: string | null;
  observations?: string | null;
  sizes?: Record<string, number | string>;
  complementaryFabrics: Array<{ fabricId: string; color?: string | null; usage?: string | null }>;
  trims?: { morley?: CuttingSheetOption; rib?: CuttingSheetOption; cuello?: CuttingSheetOption; puño?: CuttingSheetOption };
  embroidery?: CuttingSheetOption;
  printing?: CuttingSheetOption;
};

function parseCutOperationDetails(details: Record<string, unknown> | null | undefined, legacyNote: string | null | undefined): CutOperationNote {
  let parsed: unknown = details;
  if (!parsed && legacyNote) {
    try { parsed = JSON.parse(legacyNote); } catch { parsed = null; }
  }
  if (!parsed || typeof parsed !== 'object') return { complementaryFabrics: [] };
  const value = parsed as Partial<CutOperationNote>;
  return { ...value, complementaryFabrics: Array.isArray(value.complementaryFabrics) ? value.complementaryFabrics : [] };
}

function parseOrderItemColor(notes: string | null | undefined): string {
  if (!notes) return '';
  try {
    const parsed: unknown = JSON.parse(notes);
    return parsed && typeof parsed === 'object' && typeof (parsed as { color?: unknown }).color === 'string' ? (parsed as { color: string }).color : '';
  } catch {
    return '';
  }
}

function disabledCutOption(): CuttingSheetOption {
  return { enabled: false, color: '', clarification: '' };
}

function mergeCutOptions(trims: CutOperationNote['trims']): CuttingSheetOption {
  const options = [
    ['Morley', trims?.morley],
    ['Rib', trims?.rib],
    ['Cuello y puño', trims?.cuello],
  ] as const;
  const enabled = options.filter(([, option]) => option?.enabled);
  if (!enabled.length) return disabledCutOption();
  return {
    enabled: true,
    color: enabled.map(([label, option]) => `${label}: ${option?.color ?? ''}`).join(' · '),
    clarification: enabled.map(([label, option]) => `${label}: ${option?.clarification || option?.location || ''}`).filter((value) => !value.endsWith(': ')).join(' · '),
  };
}
