import type {
  MfaEnrollmentStartRequestDto, MfaEnrollmentStartResponseDto,
  MfaEnrollmentConfirmRequestDto, MfaEnrollmentConfirmResponseDto,
  MfaLoginRequestDto, MfaLoginChallengeResponseDto,
  MfaLoginVerificationRequestDto, MfaLoginVerificationResponseDto,
  MfaRecoveryStartRequestDto, MfaRecoveryChallengeResponseDto,
  MfaRecoveryConfirmRequestDto, MfaRecoveryEnrollmentResponseDto,
} from '@community-connect/api-contracts';

export class MfaApiError extends Error {
  constructor(readonly status: number) {
    super(status === 429 ? 'Quá nhiều yêu cầu. Vui lòng thử lại sau.' :
      status === 503 ? 'Dịch vụ MFA chưa khả dụng.' :
      status === 401 || status === 403 ? 'Thông tin xác thực không hợp lệ hoặc đã hết hạn.' :
      'Không thể hoàn tất yêu cầu MFA.');
    this.name = 'MfaApiError';
  }
}

/** Pass the trusted, existing API v1 base URL, never a URL from user input. */
export function createMfaApi(apiV1Base: string) {
  const base = new URL(apiV1Base, window.location.origin);
  const local = ['localhost', '127.0.0.1', '[::1]'].includes(base.hostname) &&
    ['localhost', '127.0.0.1', '[::1]'].includes(window.location.hostname);
  if ((base.protocol !== 'https:' && !(local && base.protocol === 'http:')) ||
      base.origin !== window.location.origin || base.username || base.password || base.search || base.hash ||
      base.pathname.replace(/\/$/, '') !== '/api/v1') {
    throw new Error('Cấu hình API MFA không hợp lệ.');
  }
  const root = `${base.origin}/api/v1/auth/mfa`;
  async function post<I, O>(path: string, body: I, signal?: AbortSignal): Promise<O> {
    let res: Response;
    try {
      res = await fetch(`${root}${path}`, {
        method: 'POST', credentials: 'same-origin', mode: 'same-origin', cache: 'no-store', redirect: 'error',
        referrerPolicy: 'strict-origin',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json', 'X-CC-Auth': '1' },
        body: JSON.stringify(body), ...(signal ? { signal } : {}),
      });
    } catch { throw new MfaApiError(0); }
    if (!res.ok) throw new MfaApiError(res.status);
    if (res.headers.get('content-type')?.split(';')[0]?.trim().toLowerCase() !== 'application/json') throw new MfaApiError(0);
    try { return await res.json() as O; } catch { throw new MfaApiError(0); }
  }
  return Object.freeze({
    startEnrollment: (body: MfaEnrollmentStartRequestDto, signal?: AbortSignal) => post<typeof body, MfaEnrollmentStartResponseDto>('/enrollment/start', body, signal),
    confirmEnrollment: (body: MfaEnrollmentConfirmRequestDto, signal?: AbortSignal) => post<typeof body, MfaEnrollmentConfirmResponseDto>('/enrollment/confirm', body, signal),
    startLogin: (body: MfaLoginRequestDto, signal?: AbortSignal) => post<typeof body, Omit<MfaLoginChallengeResponseDto, "method"> & { method: "EMAIL_OTP" }>('/login', body, signal),
    // Invoke ONLY inside the central session-manager's serialized login operation.
    verifyLogin: (body: MfaLoginVerificationRequestDto) => post<typeof body, MfaLoginVerificationResponseDto>('/login/verify', body),
    startRecovery: (body: MfaRecoveryStartRequestDto, signal?: AbortSignal) => post<typeof body, MfaRecoveryChallengeResponseDto>('/recovery/start', body, signal),
    confirmRecovery: (body: MfaRecoveryConfirmRequestDto, signal?: AbortSignal) => post<typeof body, MfaRecoveryEnrollmentResponseDto>('/recovery/confirm', body, signal),
  });
}
export type MfaApi = ReturnType<typeof createMfaApi>;

