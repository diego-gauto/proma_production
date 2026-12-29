import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateCustomerOrderOperations1792000001100 implements MigrationInterface {
  name = 'CreateCustomerOrderOperations1792000001100';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`CREATE TYPE "customer_order_operation_type" AS ENUM ('CORTE', 'PROCESO', 'PREPARACION')`);
    await queryRunner.query(`CREATE TYPE "operational_order_status" AS ENUM ('PENDIENTE', 'EN_EJECUCION', 'PARCIAL', 'LISTO', 'CANCELADO')`);
    await queryRunner.query(`CREATE TABLE "customer_order_operations" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "internal_code" character varying(40) NOT NULL, "operation_type" "customer_order_operation_type" NOT NULL, "status" "operational_order_status" NOT NULL DEFAULT 'PENDIENTE', "requested_quantity" integer NOT NULL, "completed_quantity" integer NOT NULL DEFAULT 0, "note" text, "customer_order_item_id" uuid NOT NULL, "created_by" uuid NOT NULL, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "completed_at" TIMESTAMP WITH TIME ZONE, CONSTRAINT "UQ_customer_order_operations_internal_code" UNIQUE ("internal_code"), CONSTRAINT "PK_customer_order_operations" PRIMARY KEY ("id"))`);
    await queryRunner.query(`ALTER TABLE "customer_order_operations" ADD CONSTRAINT "FK_customer_order_operations_item" FOREIGN KEY ("customer_order_item_id") REFERENCES "customer_order_items"("id") ON DELETE CASCADE`);
    await queryRunner.query(`ALTER TABLE "customer_order_operations" ADD CONSTRAINT "FK_customer_order_operations_user" FOREIGN KEY ("created_by") REFERENCES "users"("id")`);
    await queryRunner.query(`ALTER TABLE "customer_order_operations" ADD CONSTRAINT "CHK_customer_order_operations_quantities" CHECK ("requested_quantity" > 0 AND "completed_quantity" >= 0 AND "completed_quantity" <= "requested_quantity")`);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "customer_order_operations"`);
    await queryRunner.query(`DROP TYPE "operational_order_status"`);
    await queryRunner.query(`DROP TYPE "customer_order_operation_type"`);
  }
}
