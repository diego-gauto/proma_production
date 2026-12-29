import { Column, CreateDateColumn, Entity, JoinColumn, ManyToOne, OneToMany, PrimaryGeneratedColumn } from 'typeorm';
import { User } from '../../users/entities/user.entity';
import { CustomerOrderOperation } from './customer-order-operation.entity';
import { CustomerOrderOperationLoadSize } from './customer-order-operation-load-size.entity';
import { Fabric } from '../../catalog/entities/fabric.entity';
import { FabricRoll } from '../../inventory/entities/fabric-roll.entity';
import { SectorCode } from '../../catalog/entities/catalog.enums';

@Entity('customer_order_operation_loads')
export class CustomerOrderOperationLoad {
  @PrimaryGeneratedColumn('uuid') id!: string;
  @ManyToOne(() => CustomerOrderOperation, (operation) => operation.loads, { nullable: false, onDelete: 'CASCADE' }) @JoinColumn({ name: 'operation_id' }) operation!: CustomerOrderOperation;
  @ManyToOne(() => User, { nullable: false }) @JoinColumn({ name: 'loaded_by' }) loadedBy!: User;
  @ManyToOne(() => Fabric, { nullable: true }) @JoinColumn({ name: 'fabric_id' }) fabric?: Fabric | null;
  @ManyToOne(() => FabricRoll, { nullable: true }) @JoinColumn({ name: 'fabric_roll_id' }) fabricRoll?: FabricRoll | null;
  @Column({ name: 'sector_code', type: 'enum', enum: SectorCode, enumName: 'sector_code', nullable: true }) sectorCode?: SectorCode | null;
  @Column({ name: 'fabric_quantity', type: 'numeric', precision: 12, scale: 2, nullable: true }) fabricQuantity?: string | null;
  @Column({ name: 'fabric_unit', type: 'varchar', length: 12, nullable: true }) fabricUnit?: string | null;
  @Column({ name: 'fabric_use_type', type: 'enum', enum: ['PRIMARIA', 'COMPLEMENTO'], enumName: 'order_fabric_use_type', default: 'PRIMARIA' }) fabricUseType!: 'PRIMARIA' | 'COMPLEMENTO';
  @Column({ name: 'lot_code', type: 'varchar', length: 80, nullable: true }) lotCode?: string | null;
  @Column({ name: 'quantity', type: 'integer' }) quantity!: number;
  @CreateDateColumn({ name: 'loaded_at', type: 'timestamptz' }) loadedAt!: Date;
  @OneToMany(() => CustomerOrderOperationLoadSize, (size) => size.load, { cascade: ['insert', 'update'] }) sizes!: CustomerOrderOperationLoadSize[];
}
