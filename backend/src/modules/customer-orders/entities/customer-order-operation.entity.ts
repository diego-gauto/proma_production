import { Column, CreateDateColumn, Entity, JoinColumn, ManyToOne, OneToMany, PrimaryGeneratedColumn, UpdateDateColumn } from 'typeorm';
import { User } from '../../users/entities/user.entity';
import { CustomerOrderItem } from './customer-order-item.entity';
import { OperationalOrderStatus, OperationalOrderType } from './operational-order.enums';
import { CustomerOrderOperationLoad } from './customer-order-operation-load.entity';

@Entity('customer_order_operations')
export class CustomerOrderOperation {
  @PrimaryGeneratedColumn('uuid') id!: string;
  @Column({ name: 'internal_code', type: 'varchar', length: 40, unique: true }) internalCode!: string;
  @Column({ name: 'operation_type', type: 'enum', enum: OperationalOrderType, enumName: 'customer_order_operation_type' }) operationType!: OperationalOrderType;
  @Column({ name: 'status', type: 'enum', enum: OperationalOrderStatus, enumName: 'operational_order_status', default: OperationalOrderStatus.PENDIENTE }) status!: OperationalOrderStatus;
  @Column({ name: 'requested_quantity', type: 'integer' }) requestedQuantity!: number;
  @Column({ name: 'completed_quantity', type: 'integer', default: 0 }) completedQuantity!: number;
  @Column({ name: 'note', type: 'text', nullable: true }) note?: string | null;
  @Column({ name: 'details', type: 'jsonb', nullable: true }) details?: Record<string, unknown> | null;
  @ManyToOne(() => CustomerOrderItem, (item) => item.operations, { nullable: false, onDelete: 'CASCADE' }) @JoinColumn({ name: 'customer_order_item_id' }) customerOrderItem!: CustomerOrderItem;
  @ManyToOne(() => User, { nullable: false }) @JoinColumn({ name: 'created_by' }) createdBy!: User;
  @OneToMany(() => CustomerOrderOperationLoad, (load) => load.operation, { cascade: ['insert', 'update'] }) loads!: CustomerOrderOperationLoad[];
  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' }) createdAt!: Date;
  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' }) updatedAt!: Date;
  @Column({ name: 'completed_at', type: 'timestamptz', nullable: true }) completedAt?: Date | null;
  @Column({ name: 'tizada_at', type: 'timestamptz', nullable: true }) tizadaAt?: Date | null;
  @ManyToOne(() => User, { nullable: true }) @JoinColumn({ name: 'approved_by' }) approvedBy?: User | null;
  @Column({ name: 'approved_at', type: 'timestamptz', nullable: true }) approvedAt?: Date | null;
}
