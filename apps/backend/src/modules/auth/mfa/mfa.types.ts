import type { MFA_CHALLENGE_KIND, MFA_METHOD_STATUS } from "./mfa.constants.js";

export type MfaMethodStatus = typeof MFA_METHOD_STATUS[keyof typeof MFA_METHOD_STATUS];
export type MfaChallengeKind = typeof MFA_CHALLENGE_KIND[keyof typeof MFA_CHALLENGE_KIND];
export type BoundMfaChallengeKind = Exclude<MfaChallengeKind, "BOOTSTRAP">;

export interface MfaSecretIdentity {
  readonly userId: bigint;
  readonly generation: bigint;
}

export interface EncryptedMfaSecret {
  readonly secret_ciphertext: Uint8Array;
  readonly secret_nonce: Uint8Array;
  readonly secret_tag: Uint8Array;
  readonly key_id: string;
}

export interface MfaCredentialIdentity extends MfaSecretIdentity {
  readonly methodId: bigint;
  readonly kind: BoundMfaChallengeKind;
  // Current database password hash, never returned to client.
  readonly passwordHash: string;
  readonly email: string;
}

export interface MfaOpaqueToken {
  readonly token: string;
  readonly tokenHash: Uint8Array;
}

export interface MfaRecoveryCode {
  readonly code: string;
  readonly codeHash: Uint8Array;
}
