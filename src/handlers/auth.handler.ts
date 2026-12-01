import { API_URL, BASE_URL } from '../config';

export type AuthUserImage = {
  id: string;
  uuidName: string;
  mimeType: string;
};

export type AuthUser = {
  id: string;
  idpSubject: string;
  username: string;
  email?: string | null;
  emailVerified?: boolean;
  firstName?: string | null;
  lastName?: string | null;
  role: string;
  lastLoginAt?: string | null;
  profileImage?: AuthUserImage | null;
  coverImage?: AuthUserImage | null;
};

export type AuthTokens = {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
  refreshExpiresIn: number;
  tokenType: string;
  /** OIDC ID token — needed for WSO2 RP-initiated logout. */
  idToken?: string | null;
  user: AuthUser;
  returnTo?: string;
};

const ACCESS_TOKEN_KEY = 'hlu-work-access-token';
const REFRESH_TOKEN_KEY = 'hlu-work-refresh-token';
const ID_TOKEN_KEY = 'hlu-work-id-token';
const USER_KEY = 'hlu-work-user';

async function readErrorMessage(response: Response): Promise<string> {
  try {
    const data = (await response.json()) as { message?: string | string[] };
    if (Array.isArray(data.message)) {
      return data.message.join(', ');
    }
    if (typeof data.message === 'string' && data.message) {
      return data.message;
    }
  } catch {
    // ignore
  }
  return `Request failed (${response.status})`;
}

/** SPA callback URL registered with WSO2 (must match server allowlist). */
export function getAuthRedirectUri() {
  const path =
    BASE_URL === '/'
      ? '/auth/callback'
      : `${BASE_URL}/auth/callback`;
  return `${window.location.origin}${path}`;
}

/** Post-logout landing page (WSO2 Allowed logout URLs). */
export function getPostLogoutRedirectUri() {
  const path =
    BASE_URL === '/' ? '/auth/login' : `${BASE_URL}/auth/login`;
  return `${window.location.origin}${path}`;
}

export async function beginLoginRequest(
  returnTo = '/',
): Promise<{
  authorizeUrl: string;
  state: string;
  accountUrl?: string | null;
}> {
  const params = new URLSearchParams({
    redirectUri: getAuthRedirectUri(),
    returnTo,
  });
  const response = await fetch(`${API_URL}v1/auth/login?${params.toString()}`);

  if (!response.ok) {
    throw new Error(await readErrorMessage(response));
  }

  return (await response.json()) as {
    authorizeUrl: string;
    state: string;
    accountUrl?: string | null;
  };
}

export async function completeLoginRequest(
  code: string,
  state: string,
): Promise<AuthTokens> {
  const response = await fetch(`${API_URL}v1/auth/callback`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ code, state }),
  });

  if (!response.ok) {
    throw new Error(await readErrorMessage(response));
  }

  return (await response.json()) as AuthTokens;
}

export async function refreshRequest(refreshToken: string): Promise<AuthTokens> {
  const response = await fetch(`${API_URL}v1/auth/refresh`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ refreshToken }),
  });

  if (!response.ok) {
    throw new Error(await readErrorMessage(response));
  }

  return (await response.json()) as AuthTokens;
}

export async function logoutRequest(options?: {
  refreshToken?: string | null;
  idToken?: string | null;
}): Promise<{ success: boolean; endSessionUrl?: string | null }> {
  try {
    const response = await fetch(`${API_URL}v1/auth/logout`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        refreshToken: options?.refreshToken || undefined,
        idToken: options?.idToken || undefined,
        postLogoutRedirectUri: getPostLogoutRedirectUri(),
      }),
    });
    if (!response.ok) {
      return { success: true, endSessionUrl: null };
    }
    return (await response.json()) as {
      success: boolean;
      endSessionUrl?: string | null;
    };
  } catch {
    return { success: true, endSessionUrl: null };
  }
}

export async function meRequest(): Promise<AuthUser> {
  // Lazy import avoids a circular dependency with api.handler → auth.handler.
  const { apiFetch } = await import('./api.handler');
  const response = await apiFetch(`${API_URL}v1/auth/me`);

  if (!response.ok) {
    throw new Error(await readErrorMessage(response));
  }

  return (await response.json()) as AuthUser;
}

export function persistSession(tokens: AuthTokens) {
  localStorage.setItem(ACCESS_TOKEN_KEY, tokens.accessToken);
  localStorage.setItem(REFRESH_TOKEN_KEY, tokens.refreshToken);
  if (tokens.idToken) {
    localStorage.setItem(ID_TOKEN_KEY, tokens.idToken);
  } else {
    localStorage.removeItem(ID_TOKEN_KEY);
  }
  localStorage.setItem(USER_KEY, JSON.stringify(tokens.user));
}

export function persistUser(user: AuthUser) {
  localStorage.setItem(USER_KEY, JSON.stringify(user));
}

export function clearSession() {
  localStorage.removeItem(ACCESS_TOKEN_KEY);
  localStorage.removeItem(REFRESH_TOKEN_KEY);
  localStorage.removeItem(ID_TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
}

export function getAccessToken() {
  return localStorage.getItem(ACCESS_TOKEN_KEY);
}

export function getRefreshToken() {
  return localStorage.getItem(REFRESH_TOKEN_KEY);
}

export function getIdToken() {
  return localStorage.getItem(ID_TOKEN_KEY);
}

export function getStoredUser(): AuthUser | null {
  try {
    const raw = localStorage.getItem(USER_KEY);
    return raw ? (JSON.parse(raw) as AuthUser) : null;
  } catch {
    return null;
  }
}

export function displayName(user: AuthUser) {
  const fullName = [user.firstName, user.lastName].filter(Boolean).join(' ');
  return fullName || user.username;
}
