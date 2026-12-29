import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddCustomerOrderApprovalFlow1792000001200 implements MigrationInterface {
  name = 'AddCustomerOrderApprovalFlow1792000001200';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TYPE "operational_order_status" ADD VALUE IF NOT EXISTS 'ESPERANDO_TIZADA'`);
    await queryRunner.query(`ALTER TYPE "operational_order_status" ADD VALUE IF NOT EXISTS 'ESPERANDO_CORTE'`);
    await queryRunner.query(`ALTER TYPE "operational_order_status" ADD VALUE IF NOT EXISTS 'ESPERANDO_PREPARACION'`);
    await queryRunner.query(`ALTER TYPE "operational_order_status" ADD VALUE IF NOT EXISTS 'EN_TIZADA'`);
    await queryRunner.query(`ALTER TYPE "operational_order_status" ADD VALUE IF NOT EXISTS 'EN_CORTE'`);
    await queryRunner.query(`ALTER TABLE "customer_order_operations" ADD COLUMN "approved_by" uuid`);
    await queryRunner.query(`ALTER TABLE "customer_order_operations" ADD COLUMN "approved_at" TIMESTAMPTZ`);
    await queryRunner.query(`ALTER TABLE "customer_order_operations" ADD COLUMN IF NOT EXISTS "tizada_at" TIMESTAMPTZ`);
    await queryRunner.query(`ALTER TABLE "customer_order_operations" ADD CONSTRAINT "FK_customer_order_operations_approved_by" FOREIGN KEY ("approved_by") REFERENCES "users"("id")`);
    await queryRunner.query(`INSERT INTO user_permissions (user_id, sector_code, action, is_allowed) SELECT u.id, NULL, a.action, true FROM users u CROSS JOIN unnest(ARRAY['VER'::permission_action, 'CREAR'::permission_action, 'EDITAR'::permission_action]) AS a(action) WHERE u.email = 'produccion@promatexsrl.com' AND NOT EXISTS (SELECT 1 FROM user_permissions p WHERE p.user_id = u.id AND p.sector_code IS NULL AND p.action = a.action)`);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DELETE FROM user_permissions WHERE user_id = (SELECT id FROM users WHERE email = 'produccion@promatexsrl.com') AND sector_code IS NULL AND action IN ('VER', 'CREAR', 'EDITAR')`);
    await queryRunner.query(`ALTER TABLE "customer_order_operations" DROP CONSTRAINT "FK_customer_order_operations_approved_by"`);
    await queryRunner.query(`ALTER TABLE "customer_order_operations" DROP COLUMN IF EXISTS "tizada_at"`);
    await queryRunner.query(`ALTER TABLE "customer_order_operations" DROP COLUMN "approved_at"`);
    await queryRunner.query(`ALTER TABLE "customer_order_operations" DROP COLUMN "approved_by"`);
  }
}