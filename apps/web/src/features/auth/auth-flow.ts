import type { RegisterResponseDto } from '@community-connect/api-contracts';

// Transient presentation context only. Never used to grant access.
type RegistrationHint = {
  emailDelivery: RegisterResponseDto['emailDelivery'];
  email: string;
  userId: string;
};
type LoginHint = { email: string; verified: boolean };
let registration: RegistrationHint | null = null;
let loginHint: LoginHint | null = null;

export function beginVerification(result: RegisterResponseDto): void {
  loginHint = null;
  registration = {
    email: result.user.email,
    userId: result.user.id,
    emailDelivery: result.emailDelivery,
  };
}
export function getRegistrationHint(): RegistrationHint | null {
  return registration;
}
export function clearRegistrationHint(): void {
  registration = null;
}
export function completeVerification(userId: string): void {
  loginHint = {
    email: registration?.userId === userId ? registration.email : '',
    verified: true,
  };
  registration = null;
}
export function getLoginHint(): LoginHint | null {
  return loginHint;
}
export function clearLoginHint(): void {
  loginHint = null;
}
