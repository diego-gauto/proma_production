import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddCustomerOrderItemDesignStatus1792000001202 implements MigrationInterface {
  name = 'AddCustomerOrderItemDesignStatus1792000001202';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE \"customer_order_items\" ADD COLUMN IF NOT EXISTS \"design_status\" varchar(50) NOT NULL DEFAULT 'ESPERA_APROBACION'`);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE \"customer_order_items\" DROP COLUMN IF EXISTS \"design_status\"`);
  }
}
