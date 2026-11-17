import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Article } from '../articles/entities/article.entity';
import { Client } from '../clients/entities/client.entity';
import { AuthenticatedUser } from '../auth/types/authenticated-user.type';
import { User } from '../users/entities/user.entity';
import {
  AddCustomerOrderItemDto,
  CreateCustomerOrderDto,
  CustomerOrderItemInputDto,
  CustomerOrderQueryDto,
} from './dto/customer-order.dto';
import { CustomerOrderItem } from './entities/customer-order-item.entity';
import { CustomerOrder } from './entities/customer-order.entity';
import { CustomerOrderStatus } from './entities/customer-order.enums';
import { CustomerOrderOperation } from './entities/customer-order-operation.entity';
import { OperationalOrderStatus, OperationalOrderType } from './entities/operational-order.enums';
import { ArticleOperationType } from '../articles/entities/article-operation-type';
import { CreateCustomerOrderOperationDto } from './dto/customer-order.dto';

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
    @InjectRepository(CustomerOrderOperation)
    private readonly operationsRepository: Repository<CustomerOrderOperation>,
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
      client,
      createdBy,
      probableDispatchAt: dto.probableDispatchAt ? new Date(dto.probableDispatchAt) : null,
      notes: dto.notes ?? null,
      status: CustomerOrderStatus.BORRADOR,
      items,
    });
    const saved = await this.ordersRepository.save(order);
    return this.findOne(saved.id);
  }

  async findAll(query: CustomerOrderQueryDto): Promise<{ items: CustomerOrder[]; total: number; page: number; limit: number }> {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const qb = this.ordersRepository.createQueryBuilder('customerOrder')
      .leftJoinAndSelect('customerOrder.client', 'client')
      .leftJoinAndSelect('customerOrder.createdBy', 'createdBy')
      .leftJoinAndSelect('customerOrder.items', 'items')
      .leftJoinAndSelect('items.article', 'article')
      .orderBy('customerOrder.createdAt', 'DESC')
      .skip((page - 1) * limit)
      .take(limit);
    if (query.search) {
      qb.where('customerOrder.internal_code ILIKE :search OR customerOrder.external_code ILIKE :search OR client.business_name ILIKE :search', { search: `%${query.search}%` });
    }
    const [items, total] = await qb.getManyAndCount();
    return { items, total, page, limit };
  }

  async findOne(id: string): Promise<CustomerOrder> {
    const order = await this.ordersRepository.findOne({
      where: [{ id }, { internalCode: id }],
      relations: { client: true, createdBy: true, items: { article: true, operations: { createdBy: true } } },
    });
    if (!order) throw new NotFoundException('Pedido no encontrado');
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

  async createOperation(itemId: string, dto: CreateCustomerOrderOperationDto, userId: string): Promise<CustomerOrderOperation> {
    const item = await this.itemsRepository.findOne({ where: { id: itemId }, relations: { article: true, customerOrder: true } });
    if (!item) throw new NotFoundException('Ítem del pedido no encontrado');
    if (item.customerOrder.status === CustomerOrderStatus.BORRADOR) throw new ConflictException('Confirmá el pedido antes de generar órdenes');
    if (item.customerOrder.status === CustomerOrderStatus.CANCELADO) throw new ConflictException('El pedido está cancelado');
    if (dto.requestedQuantity <= 0) throw new BadRequestException('La cantidad debe ser mayor a cero');
    const createdBy = await this.usersRepository.findOneBy({ id: userId });
    if (!createdBy) throw new NotFoundException('Usuario creador no encontrado');
    const operationType = item.article.operationType === ArticleOperationType.CORTE
      ? OperationalOrderType.CORTE
      : item.article.operationType === ArticleOperationType.PROCESO
        ? OperationalOrderType.PROCESO
        : OperationalOrderType.PREPARACION;
    const operation = this.operationsRepository.create({
      internalCode: await this.nextOperationCode(), operationType,
      status: OperationalOrderStatus.PENDIENTE, requestedQuantity: dto.requestedQuantity,
      completedQuantity: 0, note: dto.note ?? null, customerOrderItem: item, createdBy,
    });
    const saved = await this.operationsRepository.save(operation);
    return this.findOperation(saved.id);
  }

  async registerOperationLoad(operationId: string, quantity: number): Promise<CustomerOrderOperation> {
    if (!Number.isInteger(quantity) || quantity <= 0) throw new BadRequestException('La cantidad debe ser un entero mayor a cero');
    const operation = await this.findOperation(operationId);
    const nextCompleted = operation.completedQuantity + quantity;
    if (nextCompleted > operation.requestedQuantity) throw new BadRequestException('La carga supera la cantidad de la orden');
    operation.completedQuantity = nextCompleted;
    operation.status = nextCompleted === operation.requestedQuantity ? OperationalOrderStatus.LISTO : OperationalOrderStatus.PARCIAL;
    if (nextCompleted === operation.requestedQuantity) operation.completedAt = new Date();
    else operation.status = OperationalOrderStatus.PARCIAL;
    await this.operationsRepository.save(operation);
    const item = await this.itemsRepository.findOne({ where: { id: operation.customerOrderItem.id }, relations: { operations: true } });
    if (item) {
      const completed = item.operations.filter((entry) => entry.status !== OperationalOrderStatus.CANCELADO).reduce((sum, entry) => sum + entry.completedQuantity, 0);
      item.completedQuantity = Math.min(item.requestedQuantity, completed);
      item.status = item.completedQuantity >= item.requestedQuantity ? 'LISTO' as never : item.completedQuantity > 0 ? 'PARCIAL' as never : 'EN_EJECUCION' as never;
      if (item.completedQuantity >= item.requestedQuantity) item.readyAt = new Date();
      await this.itemsRepository.save(item);
    }
    return this.findOperation(operation.id);
  }

  private async findOperation(id: string): Promise<CustomerOrderOperation> {
    const operation = await this.operationsRepository.findOne({ where: { id }, relations: { customerOrderItem: { article: true }, createdBy: true } });
    if (!operation) throw new NotFoundException('Orden operativa no encontrada');
    return operation;
  }

  private async nextOperationCode(): Promise<string> {
    const year = new Date().getFullYear();
    const latest = await this.operationsRepository.createQueryBuilder('operation').where('operation.internal_code LIKE :prefix', { prefix: `OP-${year}-%` }).orderBy('operation.internal_code', 'DESC').getOne();
    const current = latest ? Number(latest.internalCode.split('-').at(-1)) : 0;
    return `OP-${year}-${String(current + 1).padStart(6, '0')}`;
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
      });
    }));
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
