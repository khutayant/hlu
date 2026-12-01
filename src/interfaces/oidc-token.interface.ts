export type OidcTokenResponse = {
  access_token: string;
  expires_in: number;
  refresh_expires_in?: number;
  refresh_token: string;
  token_type: string;
  id_token?: string;
  scope?: string;
  session_state?: string;
};

export type OidcJwtPayload = {
  sub: string;
  preferred_username?: string;
  username?: string;
  /** WSO2 sometimes exposes the login name here. */
  upn?: string;
  email?: string;
  email_verified?: boolean;
  given_name?: string;
  family_name?: string;
  name?: string;
  /** WSO2 / OIDC roles claim (string or string[]). */
  roles?: string | string[];
  groups?: string | string[];
  realm_access?: {
    roles?: string[];
  };
  resource_access?: Record<string, { roles?: string[] }>;
  exp?: number;
  iat?: number;
  iss?: string;
  aud?: string | string[];
  azp?: string;
  client_id?: string;
  /** Allow WSO2 dialect URIs and other provider-specific claim keys. */
  [claim: string]: unknown;
};
