import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddCustomerOrderDecorationApprovalStatuses1792000002800 implements MigrationInterface {
  name = 'AddCustomerOrderDecorationApprovalStatuses1792000002800';
  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "customer_order_items" ADD COLUMN IF NOT EXISTS "embroidery_approval_status" varchar(20) NOT NULL DEFAULT 'NO_APLICA'`);
    await queryRunner.query(`ALTER TABLE "customer_order_items" ADD COLUMN IF NOT EXISTS "printing_approval_status" varchar(20) NOT NULL DEFAULT 'NO_APLICA'`);
  }
  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "customer_order_items" DROP COLUMN IF EXISTS "printing_approval_status"`);
    await queryRunner.query(`ALTER TABLE "customer_order_items" DROP COLUMN IF EXISTS "embroidery_approval_status"`);
  }
}
