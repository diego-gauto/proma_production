import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddFabricColors1792000002900 implements MigrationInterface {
  name = 'AddFabricColors1792000002900';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS fabric_colors (
        id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        fabric_id UUID NOT NULL REFERENCES fabrics(id) ON DELETE CASCADE,
        name VARCHAR(80) NOT NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
      )
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS idx_fabric_colors_fabric_name
      ON fabric_colors (fabric_id, lower(name))
    `);
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS idx_fabric_colors_fabric ON fabric_colors(fabric_id)`);
    await queryRunner.query(`
      INSERT INTO fabric_colors (fabric_id, name)
      SELECT fabric.id, colors.name
      FROM fabrics fabric
      CROSS JOIN (VALUES ('Negro'), ('Blanco'), ('Azul'), ('Gris')) AS colors(name)
      WHERE fabric.deleted_at IS NULL
        AND fabric.is_active = true
        AND fabric.name IN ('Gabardina 8 onz', 'Jersey', 'Pique')
        AND NOT EXISTS (
          SELECT 1 FROM fabric_colors existing
          WHERE existing.fabric_id = fabric.id AND lower(existing.name) = lower(colors.name)
        )
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX IF EXISTS idx_fabric_colors_fabric`);
    await queryRunner.query(`DROP INDEX IF EXISTS idx_fabric_colors_fabric_name`);
    await queryRunner.query(`DROP TABLE IF EXISTS fabric_colors`);
  }
}
