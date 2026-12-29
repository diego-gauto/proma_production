import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddArticleOperationType1792000001000 implements MigrationInterface {
  name = 'AddArticleOperationType1792000001000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`CREATE TYPE "article_operation_type" AS ENUM ('CORTE', 'PROCESO', 'COMPRA')`);
    await queryRunner.query(`ALTER TABLE "articles" ADD "operation_type" "article_operation_type" NOT NULL DEFAULT 'CORTE'`);
    await queryRunner.query(`ALTER TABLE "articles" ADD "process_code" character varying(80)`);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "articles" DROP COLUMN "process_code"`);
    await queryRunner.query(`ALTER TABLE "articles" DROP COLUMN "operation_type"`);
    await queryRunner.query(`DROP TYPE "article_operation_type"`);
  }
}
