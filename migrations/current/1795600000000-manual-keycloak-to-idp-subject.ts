import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Rename user_master.keycloakId → idpSubject after dropping Keycloak for WSO2.
 */
export class ManualKeycloakToIdpSubject1795600000000
  implements MigrationInterface
{
  name = 'ManualKeycloakToIdpSubject1795600000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "user_master" RENAME COLUMN "keycloakId" TO "idpSubject"`,
    );
    await queryRunner.query(
      `ALTER TABLE "user_master" ALTER COLUMN "idpSubject" TYPE character varying(128)`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "user_master" ALTER COLUMN "idpSubject" TYPE character varying(64)`,
    );
    await queryRunner.query(
      `ALTER TABLE "user_master" RENAME COLUMN "idpSubject" TO "keycloakId"`,
    );
  }
}
