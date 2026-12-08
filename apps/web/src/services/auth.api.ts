
import type {
  RegisterRequestDto,
  RegisterResponseDto,
  VerifyEmailRequestDto,
  VerifyEmailResponseDto,
  ResendVerificationRequestDto,
  ResendVerificationResponseDto,
  WebLoginRequestDto,
  WebLoginResponseDto,
  RefreshResponseDto,
  MeResponseDto,
  PasswordResetRequestDto,
  PasswordResetResponseDto,
  PasswordResetConfirmRequestDto,
  PasswordResetConfirmResponseDto,
  SessionListQueryDto,
  SessionListResponseDto,
  RevokeOtherSessionsResponseDto,
} from "@community-connect/api-contracts";

import {
  ApiError,
  createHttpError,
  createNetworkError,
  createInvalidResponseError,
} from "./api-error";

import {
  parseRegisterResponse,
  parseVerifyEmailResponse,
  parseResendVerificationResponse,
  parseWebLoginResponse,
  parseMeResponse,
  parsePasswordResetResponse,
  parsePasswordResetConfirmResponse,
  parseSessionListResponse,
  parseRevokeOtherSessionsResponse,
  parseNoContent,
} from "./auth-response.validator";

// ==================================================
// AUTHENTICATION API CONFIGURATION
// ==================================================

const AUTH_API_BASE = "/api/v1/auth";

const AUTH_CSRF_HEADER = "X-CC-Auth";

const AUTH_CSRF_HEADER_VALUE = "1";

// ==================================================
// HTTP REQUEST OPTIONS
// ==================================================

type HttpMethod =
  | "GET"
  | "POST"
  | "DELETE";

interface AuthRequestOptions {
  method: HttpMethod;

  body?: object;

  accessToken?: string;

  useCookie?: boolean;

  signal?: AbortSignal;
}

type ResponseParser<T> =
  (value: unknown) => T;

// ==================================================
// CREATE REQUEST HEADERS
// ==================================================

function createHeaders(
  options: AuthRequestOptions,
): Headers {
  const headers = new Headers();

  headers.set(
    "Accept",
    "application/json",
  );

  if (options.body !== undefined) {
    headers.set(
      "Content-Type",
      "application/json",
    );
  }

  if (options.useCookie === true) {
    headers.set(
      AUTH_CSRF_HEADER,
      AUTH_CSRF_HEADER_VALUE,
    );
  }

  if (options.accessToken !== undefined) {
    const token = options.accessToken;

    if (
      token.length === 0 ||
      token.length > 4096 ||
      !/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(
        token,
      )
    ) {
      throw new ApiError({
        status: 401,
        code: "INVALID_ACCESS_TOKEN",
        message: "Access Token không hợp lệ.",
      });
    }

    headers.set(
      "Authorization",
      `Bearer ${token}`,
    );
  }

  return headers;
}

// ==================================================
// EXECUTE AUTHENTICATION REQUEST
// ==================================================

async function request<T>(
  path: string,
  options: AuthRequestOptions,
  parser: ResponseParser<T>,
): Promise<T> {
  const headers = createHeaders(options);

  const init: RequestInit = {
    method: options.method,

    headers,

    credentials:
      options.useCookie === true
        ? "same-origin"
        : "omit",

    cache: "no-store",

    redirect: "error",

    mode: "same-origin",

    referrerPolicy: "strict-origin",
  };

  if (options.body !== undefined) {
    init.body = JSON.stringify(options.body);
  }

  if (options.signal !== undefined) {
    init.signal = options.signal;
  }

  let response: Response;

  try {
    response = await fetch(
      `${AUTH_API_BASE}${path}`,
      init,
    );
  } catch {
    if (options.signal?.aborted) {
      throw new ApiError({
        status: null,
        code: "REQUEST_ABORTED",
        message: "Yêu cầu đã được hủy.",
      });
    }

    throw createNetworkError();
  }

  // ================================================
  // HTTP ERROR
  // ================================================

  if (!response.ok) {
    throw await createHttpError(response);
  }

  // ================================================
  // HTTP 204 NO CONTENT
  // ================================================

  if (response.status === 204) {
    return parser(undefined);
  }

  // ================================================
  // REQUIRE JSON RESPONSE
  // ================================================

  const contentType =
    response.headers.get("Content-Type") ?? "";

  const mediaType =
    contentType.split(";")[0]?.trim().toLowerCase();

  if (mediaType !== "application/json") {
    throw createInvalidResponseError();
  }

  // ================================================
  // PARSE JSON RESPONSE
  // ================================================

  let data: unknown;

  try {
    data = await response.json();
  } catch {
    if (options.signal?.aborted) {
      throw new ApiError({
        status: null,
        code: "REQUEST_ABORTED",
        message: "Yêu cầu đã được hủy.",
      });
    }

    throw createInvalidResponseError();
  }

  // ================================================
  // RUNTIME RESPONSE VALIDATION
  // ================================================

  return parser(data);
}

// ==================================================
// 01. REGISTER
// ==================================================

export function register(
  input: RegisterRequestDto,
): Promise<RegisterResponseDto> {
  return request(
    "/register",
    {
      method: "POST",
      body: {
        email: input.email,
        password: input.password,
        fullName: input.fullName,
      },
    },
    parseRegisterResponse,
  );
}

// ==================================================
// 02. VERIFY EMAIL
// ==================================================

export function verifyEmail(
  input: VerifyEmailRequestDto,
): Promise<VerifyEmailResponseDto> {
  return request(
    "/verify-email",
    {
      method: "POST",
      body: {
        token: input.token,
      },
    },
    parseVerifyEmailResponse,
  );
}

// ==================================================
// 03. RESEND EMAIL VERIFICATION
// ==================================================

export function resendVerification(
  input: ResendVerificationRequestDto,
): Promise<ResendVerificationResponseDto> {
  return request(
    "/resend-verification",
    {
      method: "POST",
      body: {
        email: input.email,
      },
    },
    parseResendVerificationResponse,
  );
}

// ==================================================
// 04. LOGIN
// ==================================================

export function login(
  input: WebLoginRequestDto,
): Promise<WebLoginResponseDto> {
  const body: WebLoginRequestDto = {
    email: input.email,
    password: input.password,
    platform: "WEB",
    rememberMe: input.rememberMe,
  };

  if (input.deviceName !== undefined) {
    body.deviceName = input.deviceName;
  }

  return request(
    "/login",
    {
      method: "POST",
      body,
      useCookie: true,
    },
    parseWebLoginResponse,
  );
}

// ==================================================
// 05. REFRESH SESSION
// ==================================================

export function refresh(): Promise<RefreshResponseDto> {
  return request(
    "/refresh",
    {
      method: "POST",

      // Refresh Token is delivered by HttpOnly Cookie.
      body: {},

      useCookie: true,
    },
    parseWebLoginResponse,
  );
}

// ==================================================
// 06. LOGOUT
// ==================================================

export function logout(): Promise<void> {
  return request(
    "/logout",
    {
      method: "POST",

      // Backend accepts an empty JSON object.
      body: {},

      useCookie: true,
    },
    parseNoContent,
  );
}

// ==================================================
// 07. CURRENT AUTHENTICATED USER
// ==================================================

export function me(
  accessToken: string,
  signal?: AbortSignal,
): Promise<MeResponseDto> {
  return request(
    "/me",
    {
      method: "GET",
      accessToken,

      ...(signal !== undefined
        ? { signal }
        : {}),
    },
    parseMeResponse,
  );
}

// ==================================================
// 08. REQUEST PASSWORD RESET
// ==================================================

export function requestPasswordReset(
  input: PasswordResetRequestDto,
): Promise<PasswordResetResponseDto> {
  return request(
    "/password-resets",
    {
      method: "POST",
      body: {
        email: input.email,
      },
    },
    parsePasswordResetResponse,
  );
}

// ==================================================
// 09. CONFIRM PASSWORD RESET
// ==================================================

export function confirmPasswordReset(
  input: PasswordResetConfirmRequestDto,
): Promise<PasswordResetConfirmResponseDto> {
  return request(
    "/password-resets/confirm",
    {
      method: "POST",
      body: {
        token: input.token,
        newPassword: input.newPassword,
      },
    },
    parsePasswordResetConfirmResponse,
  );
}

// ==================================================
// 10. LIST USER SESSIONS
// ==================================================

export function listSessions(
  accessToken: string,
  query: SessionListQueryDto = {
    limit: 20,
  },
  signal?: AbortSignal,
): Promise<SessionListResponseDto> {
  const params = new URLSearchParams();

  params.set(
    "limit",
    String(query.limit),
  );

  if (query.cursor !== undefined) {
    params.set(
      "cursor",
      query.cursor,
    );
  }

  return request(
    `/sessions?${params.toString()}`,
    {
      method: "GET",
      accessToken,

      ...(signal !== undefined
        ? { signal }
        : {}),
    },
    parseSessionListResponse,
  );
}

// ==================================================
// 11. REVOKE SPECIFIC SESSION
// ==================================================

export function revokeSession(
  accessToken: string,
  sessionId: string,
): Promise<void> {
  if (
    !/^[1-9]\d{0,19}$/.test(sessionId) ||
    BigInt(sessionId) >
      18446744073709551615n
  ) {
    return Promise.reject(
      new ApiError({
        status: 400,
        code: "VALIDATION_ERROR",
        message: "Session ID không hợp lệ.",
      }),
    );
  }

  return request(
    `/sessions/${encodeURIComponent(sessionId)}`,
    {
      method: "DELETE",
      accessToken,
    },
    parseNoContent,
  );
}

// ==================================================
// 12. REVOKE OTHER SESSIONS
// ==================================================

export function revokeOtherSessions(
  accessToken: string,
): Promise<RevokeOtherSessionsResponseDto> {
  return request(
    "/sessions/others",
    {
      method: "DELETE",
      accessToken,
    },
    parseRevokeOtherSessionsResponse,
  );
}

// ==================================================
// PUBLIC AUTHENTICATION API
// ==================================================

export const authApi = Object.freeze({
  register,
  verifyEmail,
  resendVerification,

  login,
  refresh,
  logout,
  me,

  requestPasswordReset,
  confirmPasswordReset,

  listSessions,
  revokeSession,
  revokeOtherSessions,
});

