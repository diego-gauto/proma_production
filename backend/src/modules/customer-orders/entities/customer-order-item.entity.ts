import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { Article } from '../../articles/entities/article.entity';
import { CustomerOrderItemStatus } from '../domain/customer-order-item-status';
import { CustomerOrder } from './customer-order.entity';
import { CustomerOrderOperation } from './customer-order-operation.entity';
import { CustomerOrderItemSize } from './customer-order-item-size.entity';

@Entity('customer_order_items')
export class CustomerOrderItem {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @ManyToOne(() => CustomerOrder, (customerOrder) => customerOrder.items, {
    nullable: false,
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'customer_order_id' })
  customerOrder!: CustomerOrder;

  @ManyToOne(() => Article, { nullable: false })
  @JoinColumn({ name: 'article_id' })
  article!: Article;

  @Column({ name: 'requested_quantity', type: 'integer' })
  requestedQuantity!: number;

  @Column({ name: 'completed_quantity', type: 'integer', default: 0 })
  completedQuantity!: number;

  @Column({ name: 'prepared_quantity', type: 'integer', default: 0 })
  preparedQuantity!: number;

  @Column({
    name: 'status',
    type: 'enum',
    enum: CustomerOrderItemStatus,
    enumName: 'customer_order_item_status',
    default: CustomerOrderItemStatus.PENDIENTE,
  })
  status!: CustomerOrderItemStatus;

  @Column({ name: 'design_status', type: 'varchar', length: 30, default: 'ESPERA_APROBACION' })
  // FALTA_APROBACION is kept for rows created by the earlier customer-order flow.
  designStatus!: 'ESPERA_APROBACION' | 'FALTA_APROBACION' | 'APROBADO' | 'DERIVADO';

  @Column({ name: 'embroidery_approval_status', type: 'varchar', length: 20, default: 'NO_APLICA' })
  embroideryApprovalStatus!: 'PENDIENTE' | 'APROBADO' | 'NO_APLICA';

  @Column({ name: 'printing_approval_status', type: 'varchar', length: 20, default: 'NO_APLICA' })
  printingApprovalStatus!: 'PENDIENTE' | 'APROBADO' | 'NO_APLICA';

  @OneToMany(() => CustomerOrderOperation, (operation) => operation.customerOrderItem, { cascade: ['insert', 'update'] })
  operations!: CustomerOrderOperation[];

  @OneToMany(() => CustomerOrderItemSize, (size) => size.customerOrderItem, { cascade: ['insert', 'update'] })
  sizes!: CustomerOrderItemSize[];

  @Column({ name: 'notes', type: 'text', nullable: true })
  notes?: string | null;

  @Column({ name: 'ready_at', type: 'timestamptz', nullable: true })
  readyAt?: Date | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date;
}
