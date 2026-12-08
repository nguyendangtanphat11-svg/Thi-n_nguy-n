import type {
  RegisterResponseDto, VerifyEmailResponseDto, ResendVerificationResponseDto,
  LoginPlatform, LoginUserDto, LoginSessionDto, WebLoginResponseDto, MeResponseDto,
  PasswordResetResponseDto, PasswordResetConfirmResponseDto, ManagedSessionDto,
  SessionListResponseDto, RevokeOtherSessionsResponseDto,
} from '@community-connect/api-contracts';
import { createInvalidResponseError } from './api-error';

function fail(): never { throw createInvalidResponseError(); }
function readObject(value: unknown): Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return fail();
  return value as Record<string, unknown>;
}
function readString(value: unknown): string {
  if (typeof value !== 'string' || !value.trim()) return fail();
  return value;
}
function readNullableString(value: unknown): string | null { return value === null ? null : readString(value); }
function readBoolean(value: unknown): boolean { return typeof value === 'boolean' ? value : fail(); }
function readInteger(value: unknown, minimum = 0): number {
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < minimum) return fail();
  return value;
}
function readId(value: unknown): string {
  const id = readString(value);
  if (!/^[1-9]\d{0,19}$/.test(id) || BigInt(id) > 18446744073709551615n) return fail();
  return id;
}
function readDateTime(value: unknown): string {
  const date = readString(value);
  if (!/^\d{4}-\d{2}-\d{2}T/.test(date) || !Number.isFinite(Date.parse(date))) return fail();
  return date;
}
function readNullableDateTime(value: unknown): string | null { return value === null ? null : readDateTime(value); }
function readArray<T>(value: unknown, parser: (item: unknown) => T): T[] { return Array.isArray(value) ? value.map(parser) : fail(); }
function readUniqueStrings(value: unknown): string[] {
  const items = readArray(value, readString);
  if (new Set(items).size !== items.length) return fail();
  return items;
}
function readPlatform(value: unknown): LoginPlatform {
  return value === 'WEB' || value === 'ANDROID' || value === 'IOS' ? value : fail();
}
function readAccessToken(value: unknown): string {
  const token = readString(value);
  if (token.length > 4096 || !/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(token)) return fail();
  return token;
}
function parseLoginUser(value: unknown): LoginUserDto {
  const data = readObject(value);
  if (data.status !== 'ACTIVE' || data.emailVerified !== true) return fail();
  const roles = readUniqueStrings(data.roles);
  if (!roles.length) return fail();
  return { id: readId(data.id), email: readString(data.email), roles, status: 'ACTIVE', emailVerified: true };
}
function parseLoginSession(value: unknown): LoginSessionDto {
  const data = readObject(value);
  return { id: readId(data.id), platform: readPlatform(data.platform), deviceName: readNullableString(data.deviceName), expiresAt: readDateTime(data.expiresAt) };
}
export function parseRegisterResponse(value: unknown): RegisterResponseDto {
  const data = readObject(value), user = readObject(data.user);
  if (data.emailVerificationRequired !== true || user.role !== 'USER' || user.status !== 'PENDING' || user.emailVerified !== false) return fail();
  const delivery = data.emailDelivery;
  if (delivery !== 'ACCEPTED' && delivery !== 'FAILED') return fail();
  return { user: { id: readId(user.id), email: readString(user.email), fullName: readString(user.fullName), role: 'USER', status: 'PENDING', emailVerified: false }, emailVerificationRequired: true, emailDelivery: delivery };
}
export function parseVerifyEmailResponse(value: unknown): VerifyEmailResponseDto {
  const data = readObject(value), user = readObject(data.user);
  if (user.status !== 'ACTIVE' || user.emailVerified !== true) return fail();
  return { user: { id: readId(user.id), status: 'ACTIVE', emailVerified: true } };
}
export function parseResendVerificationResponse(value: unknown): ResendVerificationResponseDto { return { message: readString(readObject(value).message) }; }
export function parseWebLoginResponse(value: unknown): WebLoginResponseDto {
  const data = readObject(value);
  if (data.tokenType !== 'Bearer' || Object.hasOwn(data, 'refreshToken')) return fail();
  const session = parseLoginSession(data.session);
  if (session.platform !== 'WEB') return fail();
  return { user: parseLoginUser(data.user), session, accessToken: readAccessToken(data.accessToken), tokenType: 'Bearer', expiresIn: readInteger(data.expiresIn, 1) };
}
export function parseMeResponse(value: unknown): MeResponseDto {
  const data = readObject(value);
  return { user: parseLoginUser(data.user), session: parseLoginSession(data.session), permissions: readUniqueStrings(data.permissions) };
}
export function parsePasswordResetResponse(value: unknown): PasswordResetResponseDto { return { message: readString(readObject(value).message) }; }
export function parsePasswordResetConfirmResponse(value: unknown): PasswordResetConfirmResponseDto {
  const data = readObject(value);
  if (data.signInRequired !== true) return fail();
  return { message: readString(data.message), signInRequired: true };
}
function parseManagedSession(value: unknown): ManagedSessionDto {
  const data = readObject(value);
  return { id: readId(data.id), deviceName: readNullableString(data.deviceName), platform: readPlatform(data.platform), createdAt: readDateTime(data.createdAt), lastUsedAt: readNullableDateTime(data.lastUsedAt), expiresAt: readDateTime(data.expiresAt), isCurrent: readBoolean(data.isCurrent) };
}
export function parseSessionListResponse(value: unknown): SessionListResponseDto {
  const data = readObject(value), currentSessionId = readId(data.currentSessionId);
  const sessions = readArray(data.sessions, parseManagedSession), ids = new Set<string>();
  if (sessions.length > 100) return fail();
  for (const item of sessions) {
    if (ids.has(item.id) || item.isCurrent !== (item.id === currentSessionId)) return fail();
    ids.add(item.id);
  }
  return { currentSessionId, sessions, nextCursor: data.nextCursor === null ? null : readId(data.nextCursor) };
}
export function parseRevokeOtherSessionsResponse(value: unknown): RevokeOtherSessionsResponseDto { return { revokedCount: readInteger(readObject(value).revokedCount) }; }
export function parseNoContent(value: unknown): void { if (value !== undefined) fail(); }
