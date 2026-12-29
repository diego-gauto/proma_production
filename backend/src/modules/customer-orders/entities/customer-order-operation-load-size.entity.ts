import { Column, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from 'typeorm';
import { CustomerOrderOperationLoad } from './customer-order-operation-load.entity';

@Entity('customer_order_operation_load_sizes')
export class CustomerOrderOperationLoadSize {
  @PrimaryGeneratedColumn('uuid') id!: string;
  @ManyToOne(() => CustomerOrderOperationLoad, (load) => load.sizes, { nullable: false, onDelete: 'CASCADE' }) @JoinColumn({ name: 'load_id' }) load!: CustomerOrderOperationLoad;
  @Column({ name: 'size_label', type: 'varchar', length: 20 }) sizeLabel!: string;
  @Column({ name: 'quantity', type: 'integer' }) quantity!: number;
  @Column({ name: 'sort_order', type: 'smallint' }) sortOrder!: number;
}
