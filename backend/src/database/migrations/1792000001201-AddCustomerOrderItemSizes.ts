import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddCustomerOrderItemSizes1792000001201 implements MigrationInterface {
  name = 'AddCustomerOrderItemSizes1792000001201';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`CREATE TABLE IF NOT EXISTS "customer_order_item_sizes" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "customer_order_item_id" uuid NOT NULL, "size_label" varchar(20) NOT NULL, "quantity" integer NOT NULL, "sort_order" smallint NOT NULL, "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(), CONSTRAINT "PK_customer_order_item_sizes" PRIMARY KEY ("id"), CONSTRAINT "CHK_customer_order_item_sizes_quantity" CHECK ("quantity" >= 0), CONSTRAINT "UQ_customer_order_item_sizes_label" UNIQUE ("customer_order_item_id", "size_label"), CONSTRAINT "FK_customer_order_item_sizes_item" FOREIGN KEY ("customer_order_item_id") REFERENCES "customer_order_items"("id") ON DELETE CASCADE)`);
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS "IDX_customer_order_item_sizes_item" ON "customer_order_item_sizes" ("customer_order_item_id")`);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX IF EXISTS "public"."IDX_customer_order_item_sizes_item"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "customer_order_item_sizes"`);
  }
}
