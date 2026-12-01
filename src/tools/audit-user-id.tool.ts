import { AppEnv } from '../resources/env/app.env';

/** Prefer the actor id; fall back to `AppEnv.ZERO_UUID` (system user). */
export function auditUserId(userId?: string | null) {
  const trimmed = userId?.trim();
  return trimmed || AppEnv.ZERO_UUID;
}
