import { DataSource, type DataSourceOptions } from 'typeorm';
import { AppEnv } from '../resources/env/app.env';
import { CreatedByAuditSubscriber } from './subscribers/created-by-audit.subscriber';

export const DATABASE_CONNECTION = 'default';
export const DATABASE_MIGRATION_TABLE_NAME = 'database_migration';

const entities = ['dist/libs/entity/src/entities/**/*.js'];
const migrations = ['dist/migrations/**/*.js'];

export const DatabaseConfig: DataSourceOptions = {
  type: 'postgres',
  host: AppEnv.DATABASE_HOST,
  port: AppEnv.DATABASE_PORT,
  username: AppEnv.DATABASE_USERNAME,
  password: AppEnv.DATABASE_PASSWORD,
  database: AppEnv.DATABASE,

  entities,
  migrations,
  subscribers: [CreatedByAuditSubscriber],
  migrationsTableName: DATABASE_MIGRATION_TABLE_NAME,
  synchronize: false,
};

export default new DataSource(DatabaseConfig);
