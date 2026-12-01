export type AppEnvDto = {
  // app
  PORT: number;
  NAME: string;
  APP_ENV: string;
  APP_VERSION: string;

  // url
  CWD: string;
  BASE: string;
  UI_BASE_URL: string;
  API_BASE_URL: string;

  // database
  DATABASE: string;
  DATABASE_USERNAME: string;
  DATABASE_PASSWORD: string;
  DATABASE_HOST: string;
  DATABASE_PORT: number;

  // storage
  STORAGE_DIR: string;
  TEMP_DIR: string;

  // WSO2 Identity Server (OIDC) — HLUMM organization
  WSO2_BASE_URL: string;
  WSO2_TENANT: string;
  WSO2_ORG_ID: string;
  WSO2_CLIENT_ID: string;
  WSO2_CLIENT_SECRET: string;
  WSO2_REDIRECT_URIS: string[];
  /** Optional My Account / password change URL for the SPA. */
  WSO2_ACCOUNT_URL: string;
  /**
   * When true, TLS cert verification is disabled for outbound HTTPS
   * (local self-signed WSO2 only — never in production).
   */
  WSO2_TLS_INSECURE: boolean;

  // allows
  ALLOW_ORIGINS: string[];
  ALLOW_METHODS: string[];
  ALLOW_HEADERS: string[];

  /** IdP username that is assigned the ADMIN user role on login. */
  SYSTEM_ADMIN_USERNAME: string;

  /** Local system user id — source of truth for audit `createdBy` when no actor. */
  ZERO_UUID: string;
};
