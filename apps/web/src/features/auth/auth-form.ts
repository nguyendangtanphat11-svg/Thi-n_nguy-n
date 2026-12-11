
import {
  useRef,
  useState,
} from "react";

import {
  getApiErrorMessage,
  isApiError,
} from "../../services/api-error";

// ==================================================
// AUTHENTICATION FORM CONSTANTS
// ==================================================

export const AUTH_FORM_LIMITS = Object.freeze({
  fullNameMinLength: 2,
  fullNameMaxLength: 150,

  emailMaxLength: 255,

  passwordMinLength: 15,
  passwordMaxLength: 128,

  verificationTokenLength: 43,
});

// ==================================================
// SHARED FORM STYLES
// ==================================================

export const authFormStyles = Object.freeze({
  container:
    "mx-auto w-full max-w-md space-y-6",

  form:
    "space-y-5",

  field:
    "flex flex-col gap-2",

  label:
    "text-sm font-medium",

  input:
    "w-full rounded-lg border border-slate-400 px-3 py-3 " +
    "outline-none focus:ring-2 focus:ring-emerald-600 " +
    "disabled:cursor-not-allowed disabled:opacity-60",

  button:
    "w-full rounded-lg bg-emerald-700 px-4 py-3 " +
    "font-semibold text-white hover:bg-emerald-800 " +
    "focus-visible:ring-2 focus-visible:ring-emerald-600 " +
    "disabled:cursor-not-allowed disabled:opacity-60",

  secondaryButton:
    "w-full rounded-lg border border-emerald-700 px-4 py-3 " +
    "font-medium text-emerald-700 " +
    "disabled:cursor-not-allowed disabled:opacity-60",

  link:
    "font-medium text-emerald-700 underline underline-offset-4",

  error:
    "rounded-lg border border-red-300 bg-red-50 " +
    "p-3 text-sm text-red-800",

  success:
    "rounded-lg border border-emerald-300 bg-emerald-50 " +
    "p-3 text-sm text-emerald-900",

  hint:
    "text-sm text-slate-500",
});

// ==================================================
// READ FORM VALUE
// ==================================================

export function readFormValue(
  formData: FormData,
  field: string,
): string {
  const value = formData.get(field);

  return typeof value === "string"
    ? value
    : "";
}

// ==================================================
// NORMALIZE EMAIL
// ==================================================

export function normalizeEmail(
  value: string,
): string {
  return value.trim().toLowerCase();
}

// ==================================================
// VALIDATE EMAIL
// ==================================================

export function validateEmail(
  value: string,
): string | null {
  const email = normalizeEmail(value);

  if (email.length === 0) {
    return "Email không được để trống.";
  }

  if (
    email.length >
    AUTH_FORM_LIMITS.emailMaxLength
  ) {
    return "Email không được vượt quá 255 ký tự.";
  }

  if (
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
  ) {
    return "Email không đúng định dạng.";
  }

  return null;
}

// ==================================================
// VALIDATE FULL NAME
// ==================================================

export function validateFullName(
  value: string,
): string | null {
  const fullName = value.trim();

  if (
    fullName.length <
    AUTH_FORM_LIMITS.fullNameMinLength
  ) {
    return "Họ tên phải có ít nhất 2 ký tự.";
  }

  if (
    fullName.length >
    AUTH_FORM_LIMITS.fullNameMaxLength
  ) {
    return "Họ tên không được vượt quá 150 ký tự.";
  }

  return null;
}

// ==================================================
// VALIDATE NEW PASSWORD
// ==================================================

export function validateNewPassword(
  password: string,
): string | null {
  // Count Unicode code points consistently
  // with the Backend password policy.

  const length = Array.from(password).length;

  if (
    length <
    AUTH_FORM_LIMITS.passwordMinLength
  ) {
    return "Mật khẩu phải có ít nhất 15 ký tự.";
  }

  if (
    length >
    AUTH_FORM_LIMITS.passwordMaxLength
  ) {
    return "Mật khẩu không được vượt quá 128 ký tự.";
  }

  return null;
}

export function validateLoginPassword(password: string): string | null {
  if (!password) return 'Vui lòng nhập mật khẩu.';
  if (Array.from(password).length > AUTH_FORM_LIMITS.passwordMaxLength) return 'Mật khẩu quá dài.';
  return null;
}

// ==================================================
// VALIDATE PASSWORD CONFIRMATION
// ==================================================

export function validatePasswordConfirmation(
  password: string,
  confirmation: string,
): string | null {
  if (confirmation.length === 0) {
    return "Vui lòng xác nhận mật khẩu.";
  }

  if (password !== confirmation) {
    return "Mật khẩu xác nhận không khớp.";
  }

  return null;
}

// ==================================================
// VALIDATE VERIFICATION TOKEN
// ==================================================

export function validateVerificationToken(
  value: string,
): string | null {
  if (value.length === 0) {
    return "Vui lòng nhập token xác minh.";
  }

  if (
    !/^[A-Za-z0-9_-]{42}[AEIMQUYcgkosw048]$/.test(
      value,
    )
  ) {
    return "Token xác minh không đúng định dạng.";
  }

  return null;
}

// ==================================================
// AUTH FORM ERROR MESSAGE
// ==================================================

export function getAuthFormErrorMessage(
  error: unknown,
): string {
  if (isApiError(error)) {
    if (
      error.code === "RATE_LIMIT_EXCEEDED" ||
      error.status === 429
    ) {
      if (
        error.retryAfter !== null &&
        error.retryAfter > 0
      ) {
        return (
          "Quá nhiều yêu cầu. Máy chủ yêu cầu " +
          `thử lại sau ${error.retryAfter} giây.`
        );
      }

      return "Quá nhiều yêu cầu. Vui lòng thử lại sau.";
    }

    if (
      error.code === "EMAIL_ALREADY_REGISTERED"
    ) {
      return "Email này đã được đăng ký.";
    }

    if (
      error.code ===
      "INVALID_EMAIL_VERIFICATION_TOKEN"
    ) {
      return (
        "Token xác minh không hợp lệ, đã hết hạn " +
        "hoặc đã được sử dụng."
      );
    }
  }

  return getApiErrorMessage(error);
}

// ==================================================
// SHARED AUTH FORM ACTION HOOK
// ==================================================

export function useAuthFormAction() {
  const [pending, setPending] =
    useState(false);

  const [error, setError] =
    useState<string | null>(null);

  // Prevent duplicate requests before
  // React completes its next render.

  const busy = useRef(false);

  async function run<T>(
    operation: () => Promise<T>,
    onSuccess: (result: T) => void,
  ): Promise<void> {
    if (busy.current) {
      return;
    }

    busy.current = true;

    setPending(true);
    setError(null);

    try {
      const result = await operation();

      onSuccess(result);
    } catch (requestError: unknown) {
      setError(
        getAuthFormErrorMessage(requestError),
      );
    } finally {
      busy.current = false;

      setPending(false);
    }
  }

  return {
    pending,
    error,
    setError,
    run,
  };
}
