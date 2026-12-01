import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Link position_master to optional category_master.
 */
export class ManualGenerated1795202000000 implements MigrationInterface {
  name = 'ManualGenerated1795202000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "position_master"
      ADD COLUMN IF NOT EXISTS "categoryId" uuid
    `);

    await queryRunner.query(
      `ALTER TABLE "position_master" DROP CONSTRAINT IF EXISTS "FK_position_master_category"`,
    );
    await queryRunner.query(
      `ALTER TABLE "position_master" DROP CONSTRAINT IF EXISTS "FK_6b602b6a71e8a289455c69f4ef2"`,
    );

    await queryRunner.query(`
      DO $$ BEGIN
        IF NOT EXISTS (
          SELECT 1 FROM pg_constraint
          WHERE conname = 'FK_6b602b6a71e8a289455c69f4ef2'
        ) THEN
          ALTER TABLE "position_master"
          ADD CONSTRAINT "FK_6b602b6a71e8a289455c69f4ef2"
          FOREIGN KEY ("categoryId") REFERENCES "category_master"("id")
          ON DELETE NO ACTION ON UPDATE NO ACTION;
        END IF;
      END $$
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "position_master"
      DROP CONSTRAINT IF EXISTS "FK_6b602b6a71e8a289455c69f4ef2"
    `);
    await queryRunner.query(`
      ALTER TABLE "position_master"
      DROP CONSTRAINT IF EXISTS "FK_position_master_category"
    `);
    await queryRunner.query(`
      ALTER TABLE "position_master"
      DROP COLUMN IF EXISTS "categoryId"
    `);
  }
}
