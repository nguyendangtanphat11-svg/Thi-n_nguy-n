
import type {
  ApiValidationErrorDetail,
} from "@community-connect/api-contracts";

// ==================================================
// API ERROR OPTIONS
// ==================================================

export interface ApiErrorOptions {
  status: number | null;
  code: string;
  message: string;
  details?: readonly ApiValidationErrorDetail[];
  retryAfter?: number | null;
}

// ==================================================
// API ERROR CLASS
// ==================================================

export class ApiError extends Error {
  public readonly status: number | null;

  public readonly code: string;

  public readonly details:
    readonly ApiValidationErrorDetail[];

  public readonly retryAfter: number | null;

  constructor(options: ApiErrorOptions) {
    super(options.message);

    this.name = "ApiError";

    this.status = options.status;

    this.code = options.code;

    this.details = options.details ?? [];

    this.retryAfter = options.retryAfter ?? null;
  }
}

// ==================================================
// API ERROR TYPE GUARD
// ==================================================

export function isApiError(
  error: unknown,
): error is ApiError {
  return error instanceof ApiError;
}

// ==================================================
// OBJECT VALIDATION
// ==================================================

function isRecord(
  value: unknown,
): value is Record<string, unknown> {
  return (
    typeof value === "object" &&
    value !== null &&
    !Array.isArray(value)
  );
}

// ==================================================
// READ RETRY-AFTER
// ==================================================

function readRetryAfter(
  response: Response,
): number | null {
  const value = response.headers.get("Retry-After");

  if (value === null) {
    return null;
  }

  if (/^\d+$/.test(value)) {
    const seconds = Number(value);

    return Number.isSafeInteger(seconds)
      ? seconds
      : null;
  }

  const timestamp = Date.parse(value);

  if (!Number.isFinite(timestamp)) {
    return null;
  }

  return Math.max(
    0,
    Math.ceil((timestamp - Date.now()) / 1000),
  );
}

// ==================================================
// DEFAULT HTTP ERROR MESSAGE
// ==================================================

function defaultHttpMessage(
  status: number,
): string {
  switch (status) {
    case 400:
      return "Dữ liệu yêu cầu không hợp lệ.";

    case 401:
      return "Phiên xác thực không hợp lệ hoặc đã hết hạn.";

    case 403:
      return "Bạn không có quyền thực hiện thao tác này.";

    case 404:
      return "Không tìm thấy tài nguyên yêu cầu.";

    case 409:
      return "Dữ liệu bị xung đột.";

    case 413:
      return "Dữ liệu gửi lên quá lớn.";

    case 415:
      return "Định dạng dữ liệu không được hỗ trợ.";

    case 429:
      return "Quá nhiều yêu cầu. Vui lòng thử lại sau.";

    case 503:
      return "Dịch vụ tạm thời không khả dụng.";

    default:
      return status >= 500
        ? "Đã xảy ra lỗi máy chủ."
        : "Không thể thực hiện yêu cầu.";
  }
}

// ==================================================
// VALIDATION ERROR DETAILS
// ==================================================

function readValidationDetails(
  value: unknown,
): ApiValidationErrorDetail[] {
  if (!Array.isArray(value)) {
    return [];
  }

  const details: ApiValidationErrorDetail[] = [];

  for (const item of value.slice(0, 50)) {
    if (
      isRecord(item) &&
      typeof item.field === "string" &&
      typeof item.message === "string"
    ) {
      details.push({
        field: item.field.slice(0, 150),
        message: item.message.slice(0, 500),
      });
    }
  }

  return details;
}

// ==================================================
// CREATE HTTP ERROR
// ==================================================

export async function createHttpError(
  response: Response,
): Promise<ApiError> {
  let body: unknown = null;

  const contentType =
    response.headers.get("Content-Type") ?? "";

  if (
    contentType.split(";")[0]?.trim().toLowerCase() ===
    "application/json"
  ) {
    try {
      body = await response.json();
    } catch {
      body = null;
    }
  }

  const backendError =
    isRecord(body) && isRecord(body.error)
      ? body.error
      : null;

  const rawCode = backendError?.code;

  const code =
    typeof rawCode === "string" &&
    /^[A-Z][A-Z0-9_]{0,99}$/.test(rawCode)
      ? rawCode
      : `HTTP_${response.status}`;

  const rawMessage = backendError?.message;

  const message =
    response.status < 500 &&
    typeof rawMessage === "string" &&
    rawMessage.trim().length > 0
      ? rawMessage.slice(0, 500)
      : defaultHttpMessage(response.status);

  return new ApiError({
    status: response.status,
    code,
    message,
    details:
      code === "VALIDATION_ERROR"
        ? readValidationDetails(backendError?.details)
        : [],
    retryAfter: readRetryAfter(response),
  });
}

// ==================================================
// NETWORK ERROR
// ==================================================

export function createNetworkError(): ApiError {
  return new ApiError({
    status: null,
    code: "NETWORK_ERROR",
    message:
      "Không thể kết nối đến máy chủ. Vui lòng kiểm tra kết nối.",
  });
}

// ==================================================
// INVALID RESPONSE ERROR
// ==================================================

export function createInvalidResponseError(): ApiError {
  return new ApiError({
    status: null,
    code: "INVALID_API_RESPONSE",
    message:
      "Dữ liệu phản hồi từ máy chủ không hợp lệ.",
  });
}

// ==================================================
// SAFE ERROR MESSAGE
// ==================================================

export function getApiErrorMessage(
  error: unknown,
): string {
  if (isApiError(error)) {
    return error.message;
  }

  return "Đã xảy ra lỗi không mong muốn.";
}
