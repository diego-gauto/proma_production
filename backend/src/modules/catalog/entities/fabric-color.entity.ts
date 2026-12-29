import { Column, CreateDateColumn, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn, UpdateDateColumn } from 'typeorm';
import { Fabric } from './fabric.entity';

@Entity('fabric_colors')
export class FabricColor {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'name', type: 'varchar', length: 80 })
  name!: string;

  @ManyToOne(() => Fabric, (fabric) => fabric.colors, { nullable: false, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'fabric_id' })
  fabric!: Fabric;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date;
}
