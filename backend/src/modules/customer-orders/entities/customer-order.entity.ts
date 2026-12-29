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
import { Client } from '../../clients/entities/client.entity';
import { User } from '../../users/entities/user.entity';
import { CustomerOrderStatus, CustomerOrderTrackingStatus } from './customer-order.enums';
import { CustomerOrderItem } from './customer-order-item.entity';

@Entity('customer_orders')
export class CustomerOrder {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'internal_code', type: 'varchar', length: 30, unique: true })
  internalCode!: string;

  @Column({ name: 'external_code', type: 'varchar', length: 80, nullable: true })
  externalCode?: string | null;

  @Column({ name: 'order_date', type: 'date', nullable: true })
  orderDate?: string | null;

  @ManyToOne(() => Client, { nullable: false })
  @JoinColumn({ name: 'client_id' })
  client!: Client;

  @ManyToOne(() => User, { nullable: false })
  @JoinColumn({ name: 'created_by' })
  createdBy!: User;

  @Column({
    name: 'status',
    type: 'enum',
    enum: CustomerOrderStatus,
    enumName: 'customer_order_status',
    default: CustomerOrderStatus.BORRADOR,
  })
  status!: CustomerOrderStatus;

  @Column({
    name: 'tracking_status',
    type: 'enum',
    enum: CustomerOrderTrackingStatus,
    enumName: 'customer_order_tracking_status',
    default: CustomerOrderTrackingStatus.A_TIEMPO,
  })
  trackingStatus!: CustomerOrderTrackingStatus;

  @Column({ name: 'probable_dispatch_at', type: 'timestamptz', nullable: true })
  probableDispatchAt?: Date | null;

  @Column({ name: 'notes', type: 'text', nullable: true })
  notes?: string | null;

  @Column({ name: 'confirmed_at', type: 'timestamptz', nullable: true })
  confirmedAt?: Date | null;

  @Column({ name: 'completed_at', type: 'timestamptz', nullable: true })
  completedAt?: Date | null;

  @Column({ name: 'canceled_at', type: 'timestamptz', nullable: true })
  canceledAt?: Date | null;

  @Column({ name: 'cancel_reason', type: 'text', nullable: true })
  cancelReason?: string | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date;

  @OneToMany(() => CustomerOrderItem, (item) => item.customerOrder, {
    cascade: ['insert', 'update'],
  })
  items!: CustomerOrderItem[];
}
