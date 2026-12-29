import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateCustomerOrders1792000000000 implements MigrationInterface {
  name = 'CreateCustomerOrders1792000000000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`CREATE TYPE "customer_order_status" AS ENUM ('BORRADOR', 'ACTIVO', 'COMPLETO', 'CANCELADO')`);
    await queryRunner.query(`CREATE TYPE "customer_order_item_status" AS ENUM ('PENDIENTE', 'EN_EJECUCION', 'PARCIAL', 'LISTO', 'CANCELADO')`);
    await queryRunner.query(`
      CREATE TABLE "customer_orders" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "internal_code" varchar(30) NOT NULL,
        "external_code" varchar(80),
        "client_id" uuid NOT NULL,
        "created_by" uuid NOT NULL,
        "status" "customer_order_status" NOT NULL DEFAULT 'BORRADOR',
        "probable_dispatch_at" TIMESTAMPTZ,
        "notes" text,
        "confirmed_at" TIMESTAMPTZ,
        "completed_at" TIMESTAMPTZ,
        "canceled_at" TIMESTAMPTZ,
        "cancel_reason" text,
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        CONSTRAINT "PK_customer_orders" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_customer_orders_internal_code" UNIQUE ("internal_code"),
        CONSTRAINT "FK_customer_orders_client" FOREIGN KEY ("client_id") REFERENCES "clients"("id"),
        CONSTRAINT "FK_customer_orders_created_by" FOREIGN KEY ("created_by") REFERENCES "users"("id")
      )
    `);
    await queryRunner.query(`
      CREATE TABLE "customer_order_items" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "customer_order_id" uuid NOT NULL,
        "article_id" uuid NOT NULL,
        "requested_quantity" integer NOT NULL,
        "completed_quantity" integer NOT NULL DEFAULT 0,
        "status" "customer_order_item_status" NOT NULL DEFAULT 'PENDIENTE',
        "notes" text,
        "ready_at" TIMESTAMPTZ,
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        CONSTRAINT "PK_customer_order_items" PRIMARY KEY ("id"),
        CONSTRAINT "CHK_customer_order_items_requested_quantity" CHECK ("requested_quantity" > 0),
        CONSTRAINT "CHK_customer_order_items_completed_quantity" CHECK ("completed_quantity" >= 0),
        CONSTRAINT "FK_customer_order_items_order" FOREIGN KEY ("customer_order_id") REFERENCES "customer_orders"("id") ON DELETE CASCADE,
        CONSTRAINT "FK_customer_order_items_article" FOREIGN KEY ("article_id") REFERENCES "articles"("id")
      )
    `);
    await queryRunner.query(`CREATE INDEX "IDX_customer_orders_client_id" ON "customer_orders" ("client_id")`);
    await queryRunner.query(`CREATE INDEX "IDX_customer_orders_status" ON "customer_orders" ("status")`);
    await queryRunner.query(`CREATE INDEX "IDX_customer_order_items_order_id" ON "customer_order_items" ("customer_order_id")`);
    await queryRunner.query(`CREATE INDEX "IDX_customer_order_items_article_id" ON "customer_order_items" ("article_id")`);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX "public"."IDX_customer_order_items_article_id"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_customer_order_items_order_id"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_customer_orders_status"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_customer_orders_client_id"`);
    await queryRunner.query(`DROP TABLE "customer_order_items"`);
    await queryRunner.query(`DROP TABLE "customer_orders"`);
    await queryRunner.query(`DROP TYPE "customer_order_item_status"`);
    await queryRunner.query(`DROP TYPE "customer_order_status"`);
  }
}
