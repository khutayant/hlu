import type { AppEnvDto } from '../resources/env/app-env.dto';

const REQUIRED_KEYS: (keyof AppEnvDto)[] = [
  'NAME',
  'PORT',
  'BASE',
  'DATABASE',
  'DATABASE_USERNAME',
  'DATABASE_PASSWORD',
  'DATABASE_HOST',
  'DATABASE_PORT',
  'STORAGE_DIR',
  'TEMP_DIR',
  'WSO2_BASE_URL',
  'WSO2_TENANT',
  'WSO2_ORG_ID',
  'WSO2_CLIENT_ID',
  'WSO2_CLIENT_SECRET',
];

export function validateEnv(env: AppEnvDto) {
  const missing = REQUIRED_KEYS.filter((key) => {
    const value = env[key];
    return value === undefined || value === null || value === '';
  });

  if (missing.length > 0) {
    throw new Error(
      `Missing required environment variables: ${missing.join(', ')}. Copy .env-mock to .env and fill values.`,
    );
  }
}
