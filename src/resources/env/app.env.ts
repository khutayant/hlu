import { config } from 'dotenv';
import { readFileSync } from 'fs';
import { isAbsolute, join, resolve } from 'path';
import { validateEnv } from '../../tools/validate-env.tool';
import type { AppEnvDto } from './app-env.dto';

config({ override: true });

const cwd = process.cwd();
const base = process.env.BASE || 'hlu';
const packageData = JSON.parse(
  readFileSync(join(cwd, 'package.json'), 'utf8'),
) as { version?: string };

function resolveDir(value: string | undefined, fallback: string) {
  const path = value?.trim() || fallback;
  return isAbsolute(path) ? path : resolve(cwd, path);
}

function splitList(value: string | undefined) {
  return (value ?? '')
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
}

const storageDir = resolveDir(
  process.env.STORAGE_DIR,
  join(cwd, '..', 'dir'),
);
const tempDir = resolveDir(process.env.TEMP_DIR, join(storageDir, 'temps'));

const wso2TlsInsecure =
  (process.env.WSO2_TLS_INSECURE ?? '').trim().toLowerCase() === 'true' ||
  (process.env.WSO2_TLS_INSECURE ?? '').trim() === '1';

// Local self-signed WSO2 HTTPS — never enable in production.
if (wso2TlsInsecure) {
  process.env.NODE_TLS_REJECT_UNAUTHORIZED = '0';
}

export const AppEnv: AppEnvDto = {
  // app
  PORT: Number(process.env.PORT ?? 3300),
  NAME: process.env.NAME || 'Heartland Union',
  APP_ENV: process.env.APP_ENV || process.env.NODE_ENV || 'development',
  APP_VERSION: packageData.version ?? '0.0.0',

  // url
  CWD: cwd,
  BASE: base,
  UI_BASE_URL: `/ui/${base}/`,
  API_BASE_URL: `/api/${base}`,

  // database
  DATABASE: (process.env.DATABASE ?? '').trim(),
  DATABASE_USERNAME: (process.env.DATABASE_USERNAME ?? '').trim(),
  DATABASE_PASSWORD: process.env.DATABASE_PASSWORD ?? '',
  DATABASE_HOST: (process.env.DATABASE_HOST ?? 'localhost').trim(),
  DATABASE_PORT: Number(process.env.DATABASE_PORT ?? 5432),

  // storage
  STORAGE_DIR: storageDir,
  TEMP_DIR: tempDir,

  // WSO2
  WSO2_BASE_URL: (process.env.WSO2_BASE_URL ?? 'https://localhost:3101').replace(
    /\/$/,
    '',
  ),
  WSO2_TENANT: (process.env.WSO2_TENANT ?? 'carbon.super').trim(),
  WSO2_ORG_ID: (process.env.WSO2_ORG_ID ?? '').trim(),
  WSO2_CLIENT_ID: (process.env.WSO2_CLIENT_ID ?? '').trim(),
  WSO2_CLIENT_SECRET: process.env.WSO2_CLIENT_SECRET!,
  WSO2_REDIRECT_URIS: splitList(
    process.env.WSO2_REDIRECT_URIS ??
      'http://localhost:5192/ui/hluwork/auth/callback,http://localhost:5191/ui/hlu/auth/callback',
  ),
  WSO2_ACCOUNT_URL: (process.env.WSO2_ACCOUNT_URL ?? '').trim(),
  WSO2_TLS_INSECURE: wso2TlsInsecure,

  // allows
  ALLOW_ORIGINS: splitList(process.env.ALLOW_ORIGINS),
  ALLOW_METHODS: splitList(process.env.ALLOW_METHODS).map((method) =>
    method.toUpperCase(),
  ),
  ALLOW_HEADERS: splitList(process.env.ALLOW_HEADERS),

  SYSTEM_ADMIN_USERNAME: (process.env.SYSTEM_ADMIN_USERNAME ?? '').trim(),

  /** Local system user id (non-WSO2) — source of truth for audit `createdBy`. */
  ZERO_UUID: '00000000-0000-0000-0000-000000000000',
};

validateEnv(AppEnv);
