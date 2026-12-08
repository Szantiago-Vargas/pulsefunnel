import { createHash, createHmac, timingSafeEqual } from "node:crypto";

export const ADMIN_COOKIE_NAME = "pf_admin";

const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7;

export function getAdminPassword(): string | null {
  const password = process.env.ADMIN_PASSWORD?.trim();
  return password ? password : null;
}

export function isAdminConfigured(): boolean {
  return getAdminPassword() !== null;
}

function hashesEqual(left: string, right: string): boolean {
  // Hashing first equalizes lengths so timingSafeEqual never throws and does
  // not leak the expected password length through comparison timing.
  const leftHash = createHash("sha256").update(left).digest();
  const rightHash = createHash("sha256").update(right).digest();
  return timingSafeEqual(leftHash, rightHash);
}

export function verifyAdminPassword(candidate: string): boolean {
  const expected = getAdminPassword();
  if (!expected) {
    return false;
  }
  return hashesEqual(candidate, expected);
}

function signPayload(payload: string, secret: string): string {
  return createHmac("sha256", secret).update(payload).digest("base64url");
}

export function createAdminSessionValue(now: Date = new Date()): string | null {
  const secret = getAdminPassword();
  if (!secret) {
    return null;
  }
  const expiresAt = Math.floor(now.getTime() / 1000) + SESSION_TTL_SECONDS;
  const payload = String(expiresAt);
  return `${payload}.${signPayload(payload, secret)}`;
}

export function verifyAdminSessionValue(
  value: string | undefined,
  now: Date = new Date(),
): boolean {
  const secret = getAdminPassword();
  if (!secret || !value) {
    return false;
  }
  const separatorIndex = value.indexOf(".");
  if (separatorIndex <= 0) {
    return false;
  }
  const payload = value.slice(0, separatorIndex);
  const signature = value.slice(separatorIndex + 1);
  const expiresAt = Number(payload);
  if (!Number.isFinite(expiresAt)) {
    return false;
  }
  if (expiresAt <= Math.floor(now.getTime() / 1000)) {
    return false;
  }
  return hashesEqual(signature, signPayload(payload, secret));
}

export function readCookieValue(
  cookieHeader: string | null,
  name: string,
): string | undefined {
  if (!cookieHeader) {
    return undefined;
  }
  for (const part of cookieHeader.split(";")) {
    const [rawName, ...rest] = part.trim().split("=");
    if (rawName === name) {
      return rest.join("=");
    }
  }
  return undefined;
}

export function isAdminRequest(request: Request): boolean {
  const value = readCookieValue(
    request.headers.get("cookie"),
    ADMIN_COOKIE_NAME,
  );
  return verifyAdminSessionValue(value);
}

export const ADMIN_SESSION_MAX_AGE_SECONDS = SESSION_TTL_SECONDS;
