import { Column, CreateDateColumn, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from 'typeorm';
import { CustomerOrderItem } from './customer-order-item.entity';

@Entity('customer_order_item_sizes')
export class CustomerOrderItemSize {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @ManyToOne(() => CustomerOrderItem, (item) => item.sizes, { nullable: false, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'customer_order_item_id' })
  customerOrderItem!: CustomerOrderItem;

  @Column({ name: 'size_label', type: 'varchar', length: 20 })
  sizeLabel!: string;

  @Column({ name: 'quantity', type: 'integer' })
  quantity!: number;

  @Column({ name: 'sort_order', type: 'smallint' })
  sortOrder!: number;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;
}
