import type { MeResponseDto, WebLoginRequestDto, WebLoginResponseDto, MfaLoginVerificationRequestDto } from '@community-connect/api-contracts';
import type { AuthState } from '../../routes/auth-state';
import { authApi } from '../../services/auth.api';
import { parseWebLoginResponse } from '../../services/auth-response.validator';
import { createMfaApi, MfaApiError } from './mfa/mfa-api';
import { ApiError, isApiError, createInvalidResponseError, getApiErrorMessage } from '../../services/api-error';
import { validatePrincipal, toAuthenticatedState, toAuthFailureState } from './auth-state.adapter';

const LOCK = 'community-connect-auth-session-v1';
const CHANNEL = 'community-connect-auth-events-v1';
// This key contains only a random coordination revision and a deny/changed marker.
// It must never contain identity, roles, credentials, tokens or server authority.
const REVISION_KEY = 'community-connect-auth-revision-v1';
type RevisionKind = 'login-blocked' | 'logout-blocked' | 'changed' | 'signed-out';
type Revision = { id: string; kind: RevisionKind };
type LogoutStatus = 'idle' | 'pending' | 'failed';
export interface SessionSnapshot {
  readonly auth: AuthState;
  readonly principal: MeResponseDto | null;
  readonly logoutStatus: LogoutStatus;
  readonly logoutError: string | null;
}
type Listener = () => void;
let snapshot: SessionSnapshot = { auth: { status: 'loading' }, principal: null, logoutStatus: 'idle', logoutError: null };
let accessToken: string | null = null;
let accessExpiresAt = 0;
let refreshEligible = false;
let generation = 0;
let intent = 0;
let pendingIntent: number | null = null;
let refreshFlight: Promise<void> | null = null;
let bootstrapFlight: Promise<void> | null = null;
let refreshTimer: ReturnType<typeof setTimeout> | null = null;
let expiryTimer: ReturnType<typeof setTimeout> | null = null;
let channel: BroadcastChannel | null = null;
let observed: Revision | null = null;
const listeners = new Set<Listener>();

function fail(code: string, message: string, status: number | null = null): ApiError {
  return new ApiError({ status, code, message });
}
const superseded = () => fail('SESSION_OPERATION_SUPERSEDED', 'Thao tác đã được thay thế bởi một thao tác xác thực mới.');
const busy = () => fail('SESSION_BUSY', 'Một thao tác xác thực khác đang được xử lý.');
const unavailable = () => fail('SESSION_COORDINATION_UNAVAILABLE', 'Trình duyệt không hỗ trợ điều phối phiên an toàn. Hãy kiểm tra quyền lưu trữ và sử dụng HTTPS hoặc localhost.');
const required = () => fail('INVALID_ACCESS_TOKEN', 'Bạn cần đăng nhập để tiếp tục.', 401);
const reauth = () => fail('SESSION_REAUTH_REQUIRED', 'Phiên không thể khôi phục an toàn. Vui lòng đăng nhập lại hoặc hoàn tất đăng xuất.');

function emit() { for (const listener of [...listeners]) listener(); }
export function subscribe(listener: Listener): () => void {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}
export function getSnapshot(): SessionSnapshot { return snapshot; }
function setLogout(status: LogoutStatus, error: string | null = null) {
  snapshot = { ...snapshot, logoutStatus: status, logoutError: error };
  emit();
}
function clearTimers() {
  if (refreshTimer !== null) clearTimeout(refreshTimer);
  if (expiryTimer !== null) clearTimeout(expiryTimer);
  refreshTimer = expiryTimer = null;
}
function inactive(auth: AuthState) {
  clearTimers();
  accessToken = null;
  accessExpiresAt = 0;
  refreshEligible = false;
  snapshot = { ...snapshot, auth, principal: null };
  emit();
}

function readRevision(): Revision | null {
  try {
    const raw = window.localStorage.getItem(REVISION_KEY);
    if (raw === null) return null;
    const value: unknown = JSON.parse(raw);
    if (typeof value !== 'object' || value === null || !('id' in value) || !('kind' in value) ||
        typeof value.id !== 'string' || !/^[0-9a-f-]{36}$/i.test(value.id) ||
        (value.kind !== 'login-blocked' && value.kind !== 'logout-blocked' && value.kind !== 'changed' && value.kind !== 'signed-out')) throw unavailable();
    return { id: value.id, kind: value.kind };
  } catch { throw unavailable(); }
}
function synchronizeRevision() {
  const next = readRevision();
  if (next?.id === observed?.id && next?.kind === observed?.kind) return;
  observed = next;
  generation++;
  refreshFlight = null;
  inactive({ status: next?.kind === 'signed-out' ? 'guest' : 'invalid' });
  if (pendingIntent === null && next?.kind === 'signed-out') setLogout('idle');
}
function externalChange() {
  try { synchronizeRevision(); }
  catch (error) {
    generation++;
    refreshFlight = null;
    inactive(toAuthFailureState(error));
  }
}
function handleStorage(event: StorageEvent) {
  if (event.key === REVISION_KEY || event.key === null) externalChange();
}
function handleVisibility() {
  if (document.visibilityState !== 'visible') return;
  externalChange();
  if (snapshot.auth.status === 'authenticated' && accessExpiresAt <= Date.now()) {
    if (refreshEligible) void restoreSession().catch(() => {});
    else inactive({ status: 'invalid' });
  } else if (snapshot.auth.status === 'authenticated' && refreshEligible && accessExpiresAt <= Date.now() + 5000) {
    void restoreSession().catch(() => {});
  }
}
function initialize() {
  if (typeof window === 'undefined' || typeof navigator.locks?.request !== 'function' ||
      typeof BroadcastChannel === 'undefined' || typeof crypto.randomUUID !== 'function') throw unavailable();
  if (channel !== null) return;
  observed = readRevision();
  try {
    channel = new BroadcastChannel(CHANNEL);
    channel.addEventListener('message', externalChange);
    window.addEventListener('storage', handleStorage);
    document.addEventListener('visibilitychange', handleVisibility);
  } catch {
    channel?.close();
    channel = null;
    throw unavailable();
  }
}
function writeRevision(kind: RevisionKind) {
  const next: Revision = { id: crypto.randomUUID(), kind };
  try { window.localStorage.setItem(REVISION_KEY, JSON.stringify(next)); }
  catch { throw unavailable(); }
  observed = next;
  // Storage events also notify other tabs. No sensitive data is broadcast.
  try { channel?.postMessage('revision-changed'); } catch { /* storage event remains available */ }
}
async function withLock<T>(action: () => Promise<T>): Promise<T> {
  initialize();
  return navigator.locks.request(LOCK, { mode: 'exclusive' }, async () => {
    synchronizeRevision();
    return action();
  });
}
function assertIntent(current: number) { if (intent !== current) throw superseded(); }
function assertGeneration(current: number, currentIntent: number) {
  if (generation !== current || intent !== currentIntent) throw superseded();
}

function scheduleRefresh() {
  clearTimers();
  const remaining = accessExpiresAt - Date.now();
  if (remaining <= 0) { inactive({ status: 'invalid' }); return; }
  const cap = 2_147_483_647;
  // A refresh does not extend the fixed session expiration. Avoid repeated
  // refresh requests just before that deadline.
  if (refreshEligible) refreshTimer = setTimeout(() => {
    refreshTimer = null;
    void restoreSession().catch(() => {});
  }, Math.min(cap, Math.max(1, remaining - Math.min(30_000, Math.floor(remaining / 2)))));
  const deadline = accessExpiresAt;
  expiryTimer = setTimeout(() => {
    expiryTimer = null;
    if (accessExpiresAt !== deadline) return;
    if (Date.now() < deadline) { scheduleRefresh(); return; }
    // Keep an in-flight refresh eligible to publish, but no expired token is exposed.
    inactive({ status: refreshFlight !== null ? 'loading' : 'invalid' });
  }, Math.min(cap, remaining));
}
function verifiedState(response: WebLoginResponseDto, principal: MeResponseDto, started: number) {
  validatePrincipal(principal, response);
  const auth = toAuthenticatedState(principal);
  const tokenDeadline = started + response.expiresIn * 1000;
  const sessionDeadline = Date.parse(principal.session.expiresAt);
  const expiresAt = Math.min(tokenDeadline, sessionDeadline);
  if (!Number.isFinite(expiresAt) || expiresAt <= Date.now()) throw createInvalidResponseError();
  return { auth, expiresAt, refreshEligible: tokenDeadline < sessionDeadline };
}
function publish(response: WebLoginResponseDto, principal: MeResponseDto, verified: ReturnType<typeof verifiedState>) {
  accessToken = response.accessToken;
  accessExpiresAt = verified.expiresAt;
  refreshEligible = verified.refreshEligible;
  snapshot = { ...snapshot, auth: verified.auth, principal };
  scheduleRefresh();
  emit();
}

function runRefresh(initial: boolean): Promise<void> {
  if (pendingIntent !== null) return Promise.reject(busy());
  if (refreshFlight !== null) return refreshFlight;
  const expected = snapshot.auth.status === 'authenticated' ? snapshot.auth : null;
  const currentGeneration = ++generation;
  const currentIntent = intent;
  if (expected === null) inactive({ status: 'loading' });
  const operation = withLock(async () => {
    assertGeneration(currentGeneration, currentIntent);
    if (observed?.kind === 'signed-out') { inactive({ status: 'guest' }); return; }
    if (observed?.kind === 'logout-blocked') {
      setLogout('failed', 'Lần đăng xuất trước chưa được xác nhận.');
      throw reauth();
    }
    if (observed?.kind === 'login-blocked') throw reauth();
    const started = Date.now();
    let response: WebLoginResponseDto;
    try { response = await authApi.refresh(); }
    catch (error) {
      if (isApiError(error) && error.status === 401 && error.code === 'INVALID_REFRESH_TOKEN') {
        assertGeneration(currentGeneration, currentIntent);
        writeRevision('signed-out');
        if (initial) { inactive({ status: 'guest' }); return; }
      }
      throw error;
    }
    assertGeneration(currentGeneration, currentIntent);
    if (expected && (response.user.id !== expected.userId || response.session.id !== expected.sessionId)) throw reauth();
    const principal = await authApi.me(response.accessToken);
    synchronizeRevision();
    assertGeneration(currentGeneration, currentIntent);
    publish(response, principal, verifiedState(response, principal, started));
  }).catch((error: unknown) => {
    if (generation === currentGeneration && intent === currentIntent) inactive(toAuthFailureState(error));
    throw error;
  });
  const flight: Promise<void> = operation.finally(() => {
    if (refreshFlight === flight) refreshFlight = null;
  });
  refreshFlight = flight;
  return flight;
}
export function bootstrap(): Promise<void> {
  if (bootstrapFlight !== null) return bootstrapFlight;
  if (pendingIntent !== null || snapshot.auth.status === 'authenticated') return Promise.resolve();
  bootstrapFlight = runRefresh(true);
  return bootstrapFlight;
}
export function restoreSession(): Promise<void> { return runRefresh(false); }

function beginExplicit() {
  const current = ++intent;
  generation++;
  pendingIntent = current;
  refreshFlight = null;
  inactive({ status: 'loading' });
  return current;
}
function finishExplicit(current: number) { if (pendingIntent === current) pendingIntent = null; }
async function explicitLogin(
  perform: () => Promise<WebLoginResponseDto>,
  adminMfa: boolean,
): Promise<void> {
  const current = beginExplicit();
  setLogout('idle');
  try {
    await withLock(async () => {
      assertIntent(current);
      // A failed/ambiguous login must not silently restore a previous cookie identity.
      writeRevision('login-blocked');
      const started = Date.now();
      const response = await perform();
      // The regular password endpoint must never establish an ADMIN session.
      if (response.user.roles.includes('ADMIN') !== adminMfa) throw createInvalidResponseError();
      assertIntent(current);
      const principal = await authApi.me(response.accessToken);
      assertIntent(current);
      const verified = verifiedState(response, principal, started);
      if (verified.auth.roles.includes('ADMIN') !== adminMfa) throw createInvalidResponseError();
      writeRevision('changed');
      publish(response, principal, verified);
    });
    assertIntent(current);
  } catch (error: unknown) {
    if (intent === current) inactive(isApiError(error) && error.code === 'INVALID_CREDENTIALS' ? { status: 'guest' } : toAuthFailureState(error));
    throw error;
  } finally { finishExplicit(current); }
}
export function login(input: WebLoginRequestDto): Promise<void> {
  return explicitLogin(() => authApi.login(input), false);
}
export function completeAdminMfaLogin(input: MfaLoginVerificationRequestDto): Promise<void> {
  return explicitLogin(async () => {
    try {
      // Do not abort a request that may have set the HttpOnly cookie.
      const response = await createMfaApi('/api/v1').verifyLogin(input);
      return parseWebLoginResponse(response);
    } catch (error: unknown) {
      if (error instanceof MfaApiError) throw new ApiError({
        status: error.status || null,
        code: error.status === 401 || error.status === 403 ? 'INVALID_CREDENTIALS' : 'MFA_LOGIN_FAILED',
        message: error.message,
      });
      throw error;
    }
  }, true);
}
export async function logout(): Promise<void> {
  const current = beginExplicit();
  setLogout('pending');
  try {
    await withLock(async () => {
      assertIntent(current);
      // Persist only a deny marker so a failed logout is not undone by a page reload.
      writeRevision('logout-blocked');
      await authApi.logout();
      assertIntent(current);
      writeRevision('signed-out');
      inactive({ status: 'guest' });
      setLogout('idle');
    });
    assertIntent(current);
  } catch (error: unknown) {
    if (intent === current) {
      inactive(toAuthFailureState(error));
      setLogout('failed', getApiErrorMessage(error));
    }
    throw error;
  } finally { finishExplicit(current); }
}
export async function getAccessToken(): Promise<string> {
  initialize();
  try { synchronizeRevision(); } catch (error) { externalChange(); throw error; }
  if (pendingIntent !== null) throw busy();
  if (refreshFlight !== null) await refreshFlight;
  if (snapshot.auth.status !== 'authenticated' || accessToken === null) throw required();
  const expectedSessionId = snapshot.auth.sessionId;
  if (refreshEligible && accessExpiresAt - Date.now() <= 5000) await restoreSession();
  try { synchronizeRevision(); } catch (error) { externalChange(); throw error; }
  if (snapshot.auth.status === 'authenticated' && snapshot.auth.sessionId !== expectedSessionId) throw superseded();
  if (pendingIntent !== null || snapshot.auth.status !== 'authenticated' || accessToken === null || accessExpiresAt <= Date.now()) throw required();
  return accessToken;
}
// A late 401 for a replaced access token must not invalidate a newer session.
export function invalidateAccessToken(rejectedToken: string): void {
  if (accessToken !== rejectedToken) return;
  generation++;
  refreshFlight = null;
  inactive({ status: 'invalid' });
}
export const sessionManager = Object.freeze({ subscribe, getSnapshot, bootstrap, restoreSession, login, completeAdminMfaLogin, logout, getAccessToken, invalidateAccessToken });
