import { MigrationInterface, QueryRunner } from 'typeorm';

/** Must match `AppEnv.ZERO_UUID`. */
const ZERO_UUID = '00000000-0000-0000-0000-000000000000';
const SYSTEM_USER_USERNAME = 'system';
const SYSTEM_USER_IDP_SUBJECT = 'local:system';

/**
 * Every public table that has a `createdBy` uuid column.
 * Keep in sync when adding entities that extend `BaseEntityWithNoPrimary`.
 */
const CREATED_BY_TABLES = [
  'category_master',
  'country_master',
  'employee_master',
  'employee_signature_master',
  'file_info',
  'immunization_session_master',
  'location_master',
  'meeting_allowance_master',
  'meeting_attendance_info',
  'meeting_master',
  'module_master',
  'permission_master',
  'position_master',
  'project_master',
  'session_master',
  'title_master',
  'township_master',
  'user_master',
  'user_role_master',
  'user_role_module_mapping',
  'user_role_permission_mapping',
  'user_user_role_mapping',
] as const;

/**
 * Ensure local system user exists, backfill null `createdBy` on all tables,
 * then set DEFAULT + NOT NULL.
 */
export class ManualSystemUserCreatedBy1795700000000
  implements MigrationInterface
{
  name = 'ManualSystemUserCreatedBy1795700000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `
      INSERT INTO "user_master" (
        "id",
        "idpSubject",
        "username",
        "email",
        "emailVerified",
        "firstName",
        "lastName",
        "role",
        "lastLoginAt",
        "createdDate",
        "createdBy",
        "updatedDate",
        "updatedBy",
        "active"
      ) VALUES (
        $1, $2, $3, NULL, false, 'System', NULL, 'STAFF', NULL,
        now(), $1, now(), $1, true
      )
      ON CONFLICT ("id") DO UPDATE SET
        "idpSubject" = EXCLUDED."idpSubject",
        "username" = EXCLUDED."username",
        "firstName" = EXCLUDED."firstName",
        "active" = true,
        "updatedDate" = now(),
        "updatedBy" = EXCLUDED."updatedBy"
      `,
      [ZERO_UUID, SYSTEM_USER_IDP_SUBJECT, SYSTEM_USER_USERNAME],
    );

    for (const table of CREATED_BY_TABLES) {
      await queryRunner.query(
        `UPDATE "${table}" SET "createdBy" = $1 WHERE "createdBy" IS NULL`,
        [ZERO_UUID],
      );
      await queryRunner.query(
        `ALTER TABLE "${table}" ALTER COLUMN "createdBy" SET DEFAULT '${ZERO_UUID}'`,
      );
      await queryRunner.query(
        `ALTER TABLE "${table}" ALTER COLUMN "createdBy" SET NOT NULL`,
      );
    }
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    for (const table of CREATED_BY_TABLES) {
      await queryRunner.query(
        `ALTER TABLE "${table}" ALTER COLUMN "createdBy" DROP NOT NULL`,
      );
      await queryRunner.query(
        `ALTER TABLE "${table}" ALTER COLUMN "createdBy" DROP DEFAULT`,
      );
    }
  }
}
