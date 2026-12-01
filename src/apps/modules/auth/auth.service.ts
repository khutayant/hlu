import {
  BadRequestException,
  Injectable,
  Logger,
  OnModuleInit,
  UnauthorizedException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { createHash, randomBytes } from 'crypto';
import { createRemoteJWKSet, jwtVerify, SignJWT } from 'jose';
import type { Repository } from 'typeorm';
import { SYSTEM_USER_IDP_SUBJECT } from '@app/entity/constants/system-user.constant';
import { UserMaster } from '@app/entity/entities/master/user-master.entity';
import { UserRoleEnum } from '@app/entity/enums/user-role.enum';
import { UserRoleMaster } from '@app/entity/entities/master/user-role-master.entity';
import { UserUserRoleMapping } from '@app/entity/entities/mapping/user-user-role-mapping.entity';
import { AppEnv } from '../../../resources/env/app.env';
import type { AuthUser } from '../../../interfaces/auth-user.interface';
import type {
  OidcJwtPayload,
  OidcTokenResponse,
} from '../../../interfaces/oidc-token.interface';

type PendingLogin = {
  codeVerifier: string;
  redirectUri: string;
  returnTo: string;
};

/** Claims embedded in the OAuth `state` JWT (survives server restarts). */
type LoginStateClaims = {
  cv: string;
  ru: string;
  rt: string;
};

type OidcDiscovery = {
  issuer: string;
  authorization_endpoint: string;
  token_endpoint: string;
  jwks_uri: string;
  end_session_endpoint?: string;
  revocation_endpoint?: string;
  introspection_endpoint?: string;
  userinfo_endpoint?: string;
};

type IntrospectionResponse = {
  active?: boolean;
  sub?: string;
  username?: string;
  preferred_username?: string;
  email?: string;
  email_verified?: boolean;
  given_name?: string;
  family_name?: string;
  client_id?: string;
  aud?: string | string[];
  exp?: number;
  iat?: number;
  iss?: string;
  scope?: string;
};

const LOGIN_STATE_TTL = '10m';
const ACTIVE_DELETED_TOKEN = 'NA';
const ADMIN_ROLE_CODE = 'ADMIN';

@Injectable()
export class AuthService implements OnModuleInit {
  private readonly logger = new Logger(AuthService.name);
  private jwks!: ReturnType<typeof createRemoteJWKSet>;
  private issuer!: string;
  private acceptedIssuers: string[] = [];
  private authorizeUrl!: string;
  private tokenUrl!: string;
  private revocationUrl: string | null = null;
  private endSessionUrl: string | null = null;
  private introspectionUrl: string | null = null;
  private userinfoUrl: string | null = null;
  private ready = false;

  constructor(
    @InjectRepository(UserMaster)
    private readonly userRepository: Repository<UserMaster>,
    @InjectRepository(UserRoleMaster)
    private readonly userRoleRepository: Repository<UserRoleMaster>,
    @InjectRepository(UserUserRoleMapping)
    private readonly userRoleMappingRepository: Repository<UserUserRoleMapping>,
  ) {}

  async onModuleInit() {
    await this.loadDiscovery();
  }

  private discoveryUrl() {
    const { WSO2_BASE_URL, WSO2_TENANT, WSO2_ORG_ID } = AppEnv;
    return `${WSO2_BASE_URL}/t/${WSO2_TENANT}/o/${WSO2_ORG_ID}/oauth2/token/.well-known/openid-configuration`;
  }

  private async loadDiscovery() {
    const url = this.discoveryUrl();
    this.logger.log(`Loading WSO2 OIDC discovery: ${url}`);
    const response = await fetch(url);
    if (!response.ok) {
      const text = await response.text();
      throw new Error(
        `WSO2 OIDC discovery failed (${response.status}): ${text}`,
      );
    }

    const discovery = (await response.json()) as OidcDiscovery;
    if (
      !discovery.issuer ||
      !discovery.authorization_endpoint ||
      !discovery.token_endpoint ||
      !discovery.jwks_uri
    ) {
      throw new Error('WSO2 OIDC discovery is missing required endpoints');
    }

    this.issuer = discovery.issuer;
    this.acceptedIssuers = this.buildAcceptedIssuers(discovery.issuer);
    // Browser-facing (keep public host/port from discovery, e.g. localhost:9054).
    this.authorizeUrl = discovery.authorization_endpoint;
    this.endSessionUrl = discovery.end_session_endpoint ?? null;
    // Server back-channel: rewrite to WSO2_BASE_URL origin (e.g. https://hlu-idp:9443)
    // when discovery advertises the browser URL (localhost:9054) after proxyPort.
    this.tokenUrl = this.rewriteBackChannelUrl(discovery.token_endpoint);
    this.revocationUrl = discovery.revocation_endpoint
      ? this.rewriteBackChannelUrl(discovery.revocation_endpoint)
      : null;
    this.introspectionUrl = discovery.introspection_endpoint
      ? this.rewriteBackChannelUrl(discovery.introspection_endpoint)
      : null;
    this.userinfoUrl = discovery.userinfo_endpoint
      ? this.rewriteBackChannelUrl(discovery.userinfo_endpoint)
      : null;
    const jwksUri = this.rewriteBackChannelUrl(discovery.jwks_uri);
    this.jwks = createRemoteJWKSet(new URL(jwksUri));
    this.ready = true;
    this.logger.log(
      `WSO2 OIDC ready (issuer=${this.issuer}; accepted=${this.acceptedIssuers.join(', ')}; token=${this.tokenUrl})`,
    );
  }

  /**
   * Map discovery URLs onto {@link AppEnv.WSO2_BASE_URL}'s origin for server-side
   * calls. Public proxy URLs (browser → host:9054) are not reachable as
   * localhost from inside the API container.
   */
  private rewriteBackChannelUrl(url: string) {
    const baseOrigin = new URL(AppEnv.WSO2_BASE_URL).origin;
    const discovered = new URL(url);
    if (discovered.origin === baseOrigin) {
      return url;
    }
    return `${baseOrigin}${discovered.pathname}${discovered.search}`;
  }

  private buildAcceptedIssuers(discoveryIssuer: string) {
    const { WSO2_BASE_URL, WSO2_TENANT, WSO2_ORG_ID } = AppEnv;
    // Discovery may advertise the browser host (localhost:9054) while tokens
    // also use the in-network host (hlu-idp:9443), and vice versa — accept both.
    const origins = [
      ...new Set(
        [WSO2_BASE_URL, discoveryIssuer]
          .filter(Boolean)
          .map((value) => new URL(value).origin),
      ),
    ];
    const paths = [
      '/oauth2/token',
      `/t/${WSO2_TENANT}/oauth2/token`,
      `/t/${WSO2_TENANT}/o/${WSO2_ORG_ID}/oauth2/token`,
    ];
    return [
      ...new Set([
        discoveryIssuer,
        ...origins.flatMap((origin) =>
          paths.map((path) => `${origin}${path}`),
        ),
      ]),
    ];
  }

  private loginStateSecret() {
    return new TextEncoder().encode(
      `hlu-login-state:${AppEnv.WSO2_CLIENT_SECRET}`,
    );
  }

  private async signLoginState(pending: PendingLogin) {
    return new SignJWT({
      cv: pending.codeVerifier,
      ru: pending.redirectUri,
      rt: pending.returnTo,
    } satisfies LoginStateClaims)
      .setProtectedHeader({ alg: 'HS256' })
      .setIssuedAt()
      .setExpirationTime(LOGIN_STATE_TTL)
      .setJti(randomBytes(16).toString('base64url'))
      .sign(this.loginStateSecret());
  }

  private async parseLoginState(state: string): Promise<PendingLogin> {
    try {
      const { payload } = await jwtVerify(state, this.loginStateSecret(), {
        // Tolerate small clock skew after container recreate / host NTP.
        clockTolerance: 60,
      });
      const cv = typeof payload.cv === 'string' ? payload.cv : '';
      const ru = typeof payload.ru === 'string' ? payload.ru : '';
      const rt = typeof payload.rt === 'string' ? payload.rt : '/';
      if (!cv || !ru) {
        throw new Error('Login state missing PKCE claims');
      }
      return {
        codeVerifier: cv,
        redirectUri: this.assertAllowedRedirectUri(ru),
        returnTo: this.sanitizeReturnTo(rt),
      };
    } catch (error) {
      this.logger.debug(
        `Login state verify failed: ${error instanceof Error ? error.message : String(error)}`,
      );
      throw new UnauthorizedException('Invalid or expired login state');
    }
  }

  private assertReady() {
    if (!this.ready) {
      throw new UnauthorizedException('Identity provider is not ready');
    }
  }

  /**
   * Start Authorization Code + PKCE login; client redirects the browser to WSO2.
   * PKCE verifier is sealed into a signed `state` JWT (no in-memory store).
   */
  async startLogin(redirectUri: string, returnTo = '/') {
    this.assertReady();
    const normalizedRedirect = this.assertAllowedRedirectUri(redirectUri);
    const codeVerifier = randomBytes(32).toString('base64url');
    const codeChallenge = createHash('sha256')
      .update(codeVerifier)
      .digest('base64url');

    const state = await this.signLoginState({
      codeVerifier,
      redirectUri: normalizedRedirect,
      returnTo: this.sanitizeReturnTo(returnTo),
    });

    const params = new URLSearchParams({
      client_id: AppEnv.WSO2_CLIENT_ID,
      redirect_uri: normalizedRedirect,
      response_type: 'code',
      scope: 'openid profile email',
      state,
      code_challenge: codeChallenge,
      code_challenge_method: 'S256',
      // Always require interactive login so a leftover WSO2 SSO cookie
      // cannot silently sign the user back in after app logout.
      prompt: 'login',
    });

    return {
      authorizeUrl: `${this.authorizeUrl}?${params.toString()}`,
      state,
      accountUrl: AppEnv.WSO2_ACCOUNT_URL || null,
    };
  }

  /** Exchange WSO2 authorization code for tokens and sync the local user. */
  async completeLogin(code: string, state: string) {
    this.assertReady();
    const pending = await this.parseLoginState(state);

    const tokens = await this.requestToken({
      grant_type: 'authorization_code',
      code,
      redirect_uri: pending.redirectUri,
      code_verifier: pending.codeVerifier,
    });

    const payload = await this.resolveLoginClaims(tokens);
    const user = await this.upsertUserFromToken(payload);

    return {
      ...this.toAuthResponse(tokens, user),
      returnTo: pending.returnTo,
    };
  }

  async refresh(refreshToken: string) {
    this.assertReady();
    const tokens = await this.requestToken({
      grant_type: 'refresh_token',
      refresh_token: refreshToken,
    });

    const payload = await this.resolveLoginClaims(tokens);
    const user = await this.upsertUserFromToken(payload);

    return this.toAuthResponse(tokens, user);
  }

  /**
   * Revoke refresh token and return an RP-initiated logout URL so the browser
   * can clear the WSO2 SSO session (not just the app tokens).
   */
  async logout(options?: {
    refreshToken?: string;
    idToken?: string;
    postLogoutRedirectUri?: string;
  }) {
    this.assertReady();

    if (options?.refreshToken && this.revocationUrl) {
      const body = new URLSearchParams({
        client_id: AppEnv.WSO2_CLIENT_ID,
        client_secret: AppEnv.WSO2_CLIENT_SECRET,
        token: options.refreshToken,
        token_type_hint: 'refresh_token',
      });

      const response = await fetch(this.revocationUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body,
      });

      if (!response.ok && response.status !== 204) {
        const text = await response.text();
        this.logger.warn(
          `WSO2 token revoke failed: ${response.status} ${text}`,
        );
      }
    }

    return {
      success: true,
      endSessionUrl: this.buildEndSessionUrl(
        options?.idToken,
        options?.postLogoutRedirectUri,
      ),
    };
  }

  private buildEndSessionUrl(
    idToken?: string,
    postLogoutRedirectUri?: string,
  ): string | null {
    if (!this.endSessionUrl) {
      return null;
    }

    const params = new URLSearchParams({
      client_id: AppEnv.WSO2_CLIENT_ID,
    });

    if (idToken?.trim()) {
      params.set('id_token_hint', idToken.trim());
    }

    const postLogout = postLogoutRedirectUri?.trim();
    if (postLogout) {
      // Allow login pages derived from registered callback URIs, or exact allowlist hits.
      const allowed =
        AppEnv.WSO2_REDIRECT_URIS.includes(postLogout) ||
        AppEnv.WSO2_REDIRECT_URIS.some((callback) => {
          const loginUri = callback.replace(/\/auth\/callback\/?$/, '/auth/login');
          return loginUri === postLogout;
        });
      if (allowed) {
        params.set('post_logout_redirect_uri', postLogout);
      } else {
        this.logger.warn(
          `Ignoring unallowlisted postLogoutRedirectUri: ${postLogout}`,
        );
      }
    }

    return `${this.endSessionUrl}?${params.toString()}`;
  }

  async me(authUser: AuthUser) {
    const user = await this.userRepository.findOne({
      where: { id: authUser.id, active: true },
      relations: { profileImage: true, coverImage: true },
    });

    if (!user) {
      throw new UnauthorizedException('User not found');
    }

    return this.toPublicUser(user);
  }

  async resolveAuthUser(accessToken: string): Promise<AuthUser> {
    const payload = await this.verifyAccessToken(accessToken);
    if (!payload.sub) {
      throw new UnauthorizedException('Token missing subject');
    }

    // Hot path for every authenticated request — lookup only (no upsert/save).
    // Full sync from IdP claims happens on login/refresh via upsertUserFromToken.
    let user = await this.userRepository.findOne({
      where: { idpSubject: payload.sub, active: true },
    });

    if (!user) {
      const inactive = await this.userRepository.findOne({
        where: { idpSubject: payload.sub, active: false },
      });
      if (inactive) {
        throw new UnauthorizedException('User account is inactive');
      }
      user = await this.upsertUserFromToken(payload);
    }

    return {
      id: user.id,
      idpSubject: user.idpSubject,
      username: user.username,
      email: user.email,
      role: user.role,
    };
  }

  private assertAllowedRedirectUri(redirectUri: string) {
    if (typeof redirectUri !== 'string' || !redirectUri.trim()) {
      throw new BadRequestException('redirectUri is required');
    }

    const trimmed = redirectUri.trim();
    if (!AppEnv.WSO2_REDIRECT_URIS.includes(trimmed)) {
      throw new BadRequestException('redirectUri is not allowed');
    }

    return trimmed;
  }

  private sanitizeReturnTo(returnTo: string) {
    if (typeof returnTo !== 'string' || !returnTo.startsWith('/')) {
      return '/';
    }
    if (returnTo.startsWith('//')) {
      return '/';
    }
    return returnTo;
  }

  private isJwt(token: string) {
    return token.split('.').length === 3;
  }

  /** Login / refresh: prefer signed `id_token` (always JWT); else access token. */
  private async resolveLoginClaims(
    tokens: OidcTokenResponse,
  ): Promise<OidcJwtPayload> {
    let claims: OidcJwtPayload;
    if (tokens.id_token) {
      claims = await this.verifyIdToken(tokens.id_token);
    } else {
      claims = await this.resolveAccessTokenClaims(tokens.access_token);
    }

    claims = this.normalizeOidcClaims(claims);

    // Also merge access-token JWT claims (WSO2 often puts username there).
    if (this.isJwt(tokens.access_token)) {
      try {
        const accessClaims = this.normalizeOidcClaims(
          await this.verifyJwtAccessToken(tokens.access_token),
        );
        claims = {
          ...accessClaims,
          ...claims,
          sub: claims.sub,
        };
      } catch {
        // Access token verify is best-effort during login claim enrichment.
      }
    }

    // WSO2 ID tokens often omit username/email/name — fill from userinfo.
    return this.enrichClaimsFromUserInfo(claims, tokens.access_token);
  }

  private async enrichClaimsFromUserInfo(
    claims: OidcJwtPayload,
    accessToken: string,
  ): Promise<OidcJwtPayload> {
    const needsProfile =
      !this.resolveUsernameClaim(claims) ||
      claims.email === undefined ||
      (claims.given_name === undefined &&
        claims.family_name === undefined &&
        claims.name === undefined);

    if (!needsProfile) {
      return claims;
    }

    const profile = this.normalizeOidcClaims(
      await this.fetchUserInfo(accessToken),
    );
    if (!profile || Object.keys(profile).length === 0) {
      return claims;
    }

    return {
      ...claims,
      ...profile,
      // Keep verified token subject as source of truth for identity linking.
      sub: claims.sub,
    };
  }

  /**
   * Map WSO2 claim dialect URIs onto standard OIDC claim names.
   * Username-like values that equal `sub` are dropped (WSO2 often echoes the
   * user UUID into username / preferred_username until attributes are mapped).
   */
  private normalizeOidcClaims(
    input: Partial<OidcJwtPayload> | Record<string, unknown>,
  ): OidcJwtPayload {
    const raw = { ...input } as Record<string, unknown>;
    const read = (...keys: string[]) => {
      for (const key of keys) {
        const value = this.asNonEmptyString(raw[key]);
        if (value) {
          return value;
        }
      }
      return undefined;
    };

    const sub = this.asNonEmptyString(raw.sub) ?? '';

    let preferredUsername = read(
      'preferred_username',
      'username',
      'upn',
      'http://wso2.org/claims/username',
      'http://wso2.org/claims/userprincipal',
    );
    // Never treat IdP subject / user id as a login username.
    if (sub && preferredUsername === sub) {
      preferredUsername = undefined;
    }

    const email = read(
      'email',
      'http://wso2.org/claims/emailaddress',
      'http://wso2.org/claims/email',
    );
    const givenName = read(
      'given_name',
      'http://wso2.org/claims/givenname',
      'http://wso2.org/claims/firstname',
    );
    const familyName = read(
      'family_name',
      'http://wso2.org/claims/lastname',
      'http://wso2.org/claims/surname',
    );
    const name = read('name', 'http://wso2.org/claims/fullname');

    return {
      ...raw,
      sub,
      preferred_username: preferredUsername,
      username: preferredUsername,
      email,
      given_name: givenName,
      family_name: familyName,
      name,
      email_verified:
        typeof raw.email_verified === 'boolean'
          ? raw.email_verified
          : undefined,
    };
  }

  private async readResponseJson<T>(
    response: Response,
    label: string,
  ): Promise<T | null> {
    const text = await response.text();
    if (!text.trim()) {
      this.logger.debug(`${label}: empty response body (${response.status})`);
      return null;
    }
    try {
      return JSON.parse(text) as T;
    } catch (error) {
      this.logger.warn(
        `${label}: invalid JSON (${response.status}): ${error instanceof Error ? error.message : String(error)}`,
      );
      return null;
    }
  }

  private async verifyIdToken(idToken: string): Promise<OidcJwtPayload> {
    this.assertReady();
    try {
      const { payload } = await jwtVerify(idToken, this.jwks, {
        issuer: this.acceptedIssuers,
        audience: AppEnv.WSO2_CLIENT_ID,
        clockTolerance: 60,
      });
      return this.normalizeOidcClaims(payload as OidcJwtPayload);
    } catch (error) {
      const receivedIss = this.peekJwtClaim(idToken, 'iss');
      this.logger.debug(
        `ID token verification failed: ${error instanceof Error ? error.message : String(error)}` +
          (receivedIss ? ` (iss=${receivedIss})` : '') +
          ` accepted=[${this.acceptedIssuers.join(', ')}]`,
      );
      throw new UnauthorizedException('Invalid ID token');
    }
  }

  /** Best-effort unread claim peek for debug logs (no verify). */
  private peekJwtClaim(token: string, claim: string): string | null {
    try {
      const part = token.split('.')[1];
      if (!part) {
        return null;
      }
      const json = Buffer.from(part, 'base64url').toString('utf8');
      const payload = JSON.parse(json) as Record<string, unknown>;
      const value = payload[claim];
      return typeof value === 'string' ? value : null;
    } catch {
      return null;
    }
  }

  /**
   * API bearer validation:
   * 1) JWT access tokens → JWKS
   * 2) Opaque tokens → WSO2 introspection
   * 3) If introspect is denied (common for WSO2 org apps) → userinfo with Bearer
   */
  private async resolveAccessTokenClaims(
    accessToken: string,
  ): Promise<OidcJwtPayload> {
    if (this.isJwt(accessToken)) {
      return this.verifyJwtAccessToken(accessToken);
    }

    try {
      return await this.introspectAccessToken(accessToken);
    } catch (error) {
      if (!(error instanceof UnauthorizedException)) {
        throw error;
      }
      this.logger.debug(
        'WSO2 introspection unavailable; falling back to userinfo for opaque access token',
      );
      const profile = this.normalizeOidcClaims(
        await this.fetchUserInfo(accessToken),
      );
      if (!profile.sub) {
        throw new UnauthorizedException('Invalid access token');
      }
      return profile;
    }
  }

  private async verifyJwtAccessToken(
    accessToken: string,
  ): Promise<OidcJwtPayload> {
    this.assertReady();
    try {
      const { payload } = await jwtVerify(accessToken, this.jwks, {
        issuer: this.acceptedIssuers,
        clockTolerance: 60,
      });

      const claims = this.normalizeOidcClaims(payload as OidcJwtPayload);
      const tokenClient =
        (typeof claims.azp === 'string' ? claims.azp : undefined) ||
        (typeof claims.client_id === 'string' ? claims.client_id : undefined) ||
        (typeof claims.aud === 'string' ? claims.aud : undefined);
      if (tokenClient && tokenClient !== AppEnv.WSO2_CLIENT_ID) {
        const audList = Array.isArray(claims.aud) ? claims.aud : [];
        if (!audList.includes(AppEnv.WSO2_CLIENT_ID)) {
          throw new UnauthorizedException('Token client mismatch');
        }
      }

      return claims;
    } catch (error) {
      if (error instanceof UnauthorizedException) {
        throw error;
      }
      this.logger.debug(
        `Access token verification failed: ${error instanceof Error ? error.message : String(error)}`,
      );
      throw new UnauthorizedException('Invalid access token');
    }
  }

  private async introspectAccessToken(
    accessToken: string,
  ): Promise<OidcJwtPayload> {
    this.assertReady();
    if (!this.introspectionUrl) {
      throw new UnauthorizedException(
        'Opaque access tokens require WSO2 introspection',
      );
    }

    // Prefer Basic + form client credentials (WSO2 IS org endpoints vary).
    const basic = Buffer.from(
      `${encodeURIComponent(AppEnv.WSO2_CLIENT_ID)}:${encodeURIComponent(AppEnv.WSO2_CLIENT_SECRET)}`,
      'utf8',
    ).toString('base64');
    const body = new URLSearchParams({
      token: accessToken,
      token_type_hint: 'access_token',
      client_id: AppEnv.WSO2_CLIENT_ID,
      client_secret: AppEnv.WSO2_CLIENT_SECRET,
    });

    const response = await fetch(this.introspectionUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        Authorization: `Basic ${basic}`,
      },
      body,
    });

    if (!response.ok) {
      const text = await response.text();
      this.logger.debug(
        `WSO2 introspection failed (${this.introspectionUrl}): ${response.status} ${text}`,
      );
      throw new UnauthorizedException('Invalid access token');
    }

    const data = await this.readResponseJson<IntrospectionResponse>(
      response,
      'WSO2 introspection',
    );
    if (!data?.active) {
      throw new UnauthorizedException('Invalid access token');
    }

    let claims = this.normalizeOidcClaims({
      sub: data.sub ?? data.username ?? '',
      preferred_username: data.preferred_username ?? data.username,
      username: data.username,
      email: data.email,
      email_verified: data.email_verified,
      given_name: data.given_name,
      family_name: data.family_name,
      client_id: data.client_id,
      aud: data.aud,
      exp: data.exp,
      iat: data.iat,
      iss: data.iss,
    });

    if ((!claims.sub || !this.resolveUsernameClaim(claims)) && this.userinfoUrl) {
      claims = this.normalizeOidcClaims({
        ...claims,
        ...(await this.fetchUserInfo(accessToken)),
        sub: claims.sub,
      });
    }

    if (!claims.sub) {
      throw new UnauthorizedException('Token missing subject');
    }

    if (data.client_id && data.client_id !== AppEnv.WSO2_CLIENT_ID) {
      throw new UnauthorizedException('Token client mismatch');
    }

    return claims;
  }

  private async fetchUserInfo(
    accessToken: string,
  ): Promise<Partial<OidcJwtPayload>> {
    if (!this.userinfoUrl) {
      return {};
    }

    const response = await fetch(this.userinfoUrl, {
      headers: {
        Authorization: `Bearer ${accessToken}`,
        // WSO2 may return JSON or a signed JWT depending on app config.
        Accept: 'application/json, application/jwt',
      },
    });
    const text = await response.text();
    if (!response.ok) {
      this.logger.warn(
        `WSO2 userinfo failed: ${response.status} ${text.slice(0, 200)}`,
      );
      return {};
    }

    const contentType = (response.headers.get('content-type') ?? '').toLowerCase();
    const looksLikeJwt =
      contentType.includes('application/jwt') ||
      (text.split('.').length === 3 && !text.trimStart().startsWith('{'));

    if (looksLikeJwt) {
      try {
        const { payload } = await jwtVerify(text.trim(), this.jwks, {
          issuer: this.acceptedIssuers,
          clockTolerance: 60,
        });
        return payload as Partial<OidcJwtPayload>;
      } catch (error) {
        this.logger.warn(
          `WSO2 userinfo JWT verify failed: ${error instanceof Error ? error.message : String(error)}`,
        );
        return {};
      }
    }

    if (!text.trim()) {
      this.logger.debug('WSO2 userinfo: empty response body');
      return {};
    }
    try {
      return JSON.parse(text) as Record<string, unknown>;
    } catch (error) {
      this.logger.warn(
        `WSO2 userinfo: invalid JSON (${response.status}): ${error instanceof Error ? error.message : String(error)}`,
      );
      return {};
    }
  }

  private async verifyAccessToken(
    accessToken: string,
  ): Promise<OidcJwtPayload> {
    return this.resolveAccessTokenClaims(accessToken);
  }

  /**
   * Find by WSO2 user id (`idpSubject` = OIDC `sub`) only.
   * If found: update username, email, firstName, lastName from IdP claims.
   * Never uses `sub` as username. Never reads or writes employee.
   */
  private async upsertUserFromToken(
    payload: OidcJwtPayload,
  ): Promise<UserMaster> {
    if (!payload.sub) {
      throw new UnauthorizedException('Token missing subject');
    }

    const idpSubject = payload.sub;
    if (idpSubject === SYSTEM_USER_IDP_SUBJECT) {
      throw new UnauthorizedException('System user cannot sign in');
    }
    const username = this.resolveUsernameClaim(payload);
    const { firstName, lastName } = this.resolveNames(payload);

    if (!username) {
      this.logger.warn(
        `WSO2 login for sub=${idpSubject} has no usable username ` +
          `(configure hlumm → User Attributes → Username / Email; ` +
          `email=${payload.email ? 'present' : 'n/a'})`,
      );
    } else {
      this.logger.log(
        `WSO2 login for sub=${idpSubject} resolved username=${username}`,
      );
    }

    // Lookup by WSO2 user id only — source of truth for identity linking.
    let user = await this.userRepository.findOne({
      where: { idpSubject },
      relations: { profileImage: true, coverImage: true },
    });

    if (!user) {
      if (!username) {
        throw new UnauthorizedException(
          'Identity provider did not return a username',
        );
      }
      user = this.userRepository.create({
        idpSubject,
        username,
        email: payload.email ?? null,
        emailVerified: payload.email_verified ?? false,
        firstName: firstName ?? null,
        lastName: lastName ?? null,
        role: this.resolveRole(payload),
        lastLoginAt: new Date(),
        active: true,
      });
    } else {
      if (!user.active) {
        throw new UnauthorizedException('User account is inactive');
      }
      // Update profile from IdP; never overwrite username with WSO2 user id.
      if (username) {
        user.username = username;
      }
      if (payload.email !== undefined) {
        user.email = payload.email ?? null;
      }
      if (payload.email_verified !== undefined) {
        user.emailVerified = payload.email_verified;
      }
      if (firstName !== undefined) {
        user.firstName = firstName;
      }
      if (lastName !== undefined) {
        user.lastName = lastName;
      }
      user.role = this.resolveRole(payload, user.role);
      user.lastLoginAt = new Date();
    }

    if (this.isSystemAdmin(user.username)) {
      user.role = UserRoleEnum.ADMIN;
    }

    const saved = await this.userRepository.save(user);
    if (this.isSystemAdmin(saved.username)) {
      await this.ensureAdminUserRole(saved);
    }

    const withImages = await this.userRepository.findOne({
      where: { id: saved.id },
      relations: { profileImage: true, coverImage: true },
    });
    return withImages ?? saved;
  }

  /**
   * Login name from IdP claims only. Never returns OIDC `sub` / WSO2 user id.
   *
   * Priority once WSO2 User Attributes are configured:
   * `preferred_username` / `username` → `upn` → WSO2 username URI → `email`.
   */
  private resolveUsernameClaim(payload: OidcJwtPayload): string | null {
    const candidates: unknown[] = [
      payload.preferred_username,
      payload.username,
      payload.upn,
      payload['http://wso2.org/claims/username'],
      payload['http://wso2.org/claims/userprincipal'],
      // Last resort if username attribute still echoes sub.
      payload.email,
    ];

    for (const raw of candidates) {
      const value = this.asNonEmptyString(raw);
      if (!value) {
        continue;
      }
      if (payload.sub && value === payload.sub) {
        continue;
      }
      return value;
    }

    return null;
  }

  private asNonEmptyString(raw: unknown): string | null {
    if (typeof raw === 'string') {
      const value = raw.trim();
      return value || null;
    }
    // Some IdPs return single-value claims as a one-element array.
    if (Array.isArray(raw) && raw.length > 0) {
      return this.asNonEmptyString(raw[0]);
    }
    return null;
  }

  /** Map IdP name claims → first/last. Undefined means “claim absent, keep existing”. */
  private resolveNames(payload: OidcJwtPayload): {
    firstName: string | null | undefined;
    lastName: string | null | undefined;
  } {
    const hasGiven = payload.given_name !== undefined;
    const hasFamily = payload.family_name !== undefined;
    if (hasGiven || hasFamily) {
      return {
        firstName: hasGiven ? (payload.given_name?.trim() || null) : undefined,
        lastName: hasFamily ? (payload.family_name?.trim() || null) : undefined,
      };
    }

    const full = payload.name?.trim();
    if (!full) {
      return { firstName: undefined, lastName: undefined };
    }
    const parts = full.split(/\s+/);
    if (parts.length === 1) {
      return { firstName: parts[0], lastName: null };
    }
    return {
      firstName: parts[0],
      lastName: parts.slice(1).join(' '),
    };
  }

  private isSystemAdmin(username: string) {
    const configured = AppEnv.SYSTEM_ADMIN_USERNAME.trim().toLowerCase();
    if (!configured) {
      return false;
    }
    return username.trim().toLowerCase() === configured;
  }

  /** Assign the seeded ADMIN user role. No-op when the mapping is already active. */
  private async ensureAdminUserRole(user: UserMaster) {
    const role = await this.userRoleRepository.findOne({
      where: {
        code: ADMIN_ROLE_CODE,
        active: true,
        deletedToken: ACTIVE_DELETED_TOKEN,
      },
    });
    if (!role) {
      this.logger.error(
        `System admin ${user.username} was not linked: user role ${ADMIN_ROLE_CODE} was not found`,
      );
      return;
    }

    const existing = await this.userRoleMappingRepository.find({
      where: {
        user: { id: user.id },
        userRole: { id: role.id },
      },
      order: { createdDate: 'DESC' },
    });

    const active = existing.find(
      (row) => row.active && row.deletedToken === ACTIVE_DELETED_TOKEN,
    );
    if (active) {
      return;
    }

    const inactive = existing.find((row) => !row.active);
    if (inactive) {
      inactive.active = true;
      inactive.deletedToken = ACTIVE_DELETED_TOKEN;
      await this.userRoleMappingRepository.save(inactive);
      return;
    }

    await this.userRoleMappingRepository.save(
      this.userRoleMappingRepository.create({
        user,
        userRole: role,
        deletedToken: ACTIVE_DELETED_TOKEN,
        active: true,
      }),
    );
  }

  private asRoleList(value: string | string[] | undefined): string[] {
    if (!value) {
      return [];
    }
    if (Array.isArray(value)) {
      return value.map((role) => String(role).toUpperCase());
    }
    return [String(value).toUpperCase()];
  }

  private resolveRole(
    payload: OidcJwtPayload,
    fallback: UserRoleEnum = UserRoleEnum.STAFF,
  ): UserRoleEnum {
    const roles = [
      ...this.asRoleList(payload.roles),
      ...this.asRoleList(payload.groups),
      ...(payload.realm_access?.roles ?? []).map((role) => role.toUpperCase()),
      ...(payload.resource_access?.[AppEnv.WSO2_CLIENT_ID]?.roles ?? []).map(
        (role) => role.toUpperCase(),
      ),
    ];

    if (roles.includes('ADMIN') || roles.includes('REALM-ADMIN')) {
      return UserRoleEnum.ADMIN;
    }
    if (roles.includes('VIEWER')) {
      return UserRoleEnum.VIEWER;
    }
    if (roles.includes('STAFF')) {
      return UserRoleEnum.STAFF;
    }

    return fallback;
  }

  private async requestToken(
    fields: Record<string, string>,
  ): Promise<OidcTokenResponse> {
    this.assertReady();
    const body = new URLSearchParams({
      client_id: AppEnv.WSO2_CLIENT_ID,
      client_secret: AppEnv.WSO2_CLIENT_SECRET,
      ...fields,
    });

    const response = await fetch(this.tokenUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body,
    });

    const data = await this.readResponseJson<
      OidcTokenResponse & {
        error?: string;
        error_description?: string;
      }
    >(response, 'WSO2 token');

    if (!response.ok || !data?.access_token) {
      throw new UnauthorizedException(
        data?.error_description || data?.error || 'Authentication failed',
      );
    }

    return data;
  }

  private toAuthResponse(tokens: OidcTokenResponse, user: UserMaster) {
    return {
      accessToken: tokens.access_token,
      refreshToken: tokens.refresh_token,
      expiresIn: tokens.expires_in,
      refreshExpiresIn: tokens.refresh_expires_in ?? tokens.expires_in,
      tokenType: tokens.token_type,
      idToken: tokens.id_token ?? null,
      user: this.toPublicUser(user),
    };
  }

  private toPublicUser(user: UserMaster) {
    return {
      id: user.id,
      idpSubject: user.idpSubject,
      username: user.username,
      email: user.email,
      emailVerified: user.emailVerified,
      firstName: user.firstName,
      lastName: user.lastName,
      role: user.role,
      lastLoginAt: user.lastLoginAt,
      profileImage: user.profileImage
        ? {
            id: user.profileImage.id,
            uuidName: user.profileImage.uuidName,
            mimeType: user.profileImage.mimeType,
          }
        : null,
      coverImage: user.coverImage
        ? {
            id: user.coverImage.id,
            uuidName: user.coverImage.uuidName,
            mimeType: user.coverImage.mimeType,
          }
        : null,
    };
  }
}
