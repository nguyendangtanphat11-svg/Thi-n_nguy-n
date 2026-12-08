
import { getPrismaClient } from "../../config/prisma.js";

import type {
  RegisterResponseDto,
  VerifyEmailResponseDto,
} from "./auth.dto.js";

// ==================================================
// REGISTRATION DATA
// ==================================================

interface CreateRegistrationData {
  email: string;
  passwordHash: string;
  fullName: string;
  tokenHash: string;
  tokenExpiresAt: Date;
}

// ==================================================
// RESEND VERIFICATION DATA
// ==================================================

interface ResendVerificationData {
  email: string;
  tokenHash: string;
  ttlMinutes: number;
}

interface ResendVerificationResult {
  email: string;
  expiresAt: Date;
}

const RESEND_COOLDOWN_MS = 60 * 1000;

const RESEND_WINDOW_MS = 60 * 60 * 1000;

const MAX_TOKENS_PER_HOUR = 3;

// ==================================================
// CHECK EMAIL EXISTS
// ==================================================

export async function registrationEmailExists(
  email: string
): Promise<boolean> {
  const prisma = getPrismaClient();

  const user = await prisma.users.findUnique({
    where: { email },
    select: { id: true },
  });

  return user !== null;
}

// ==================================================
// CHECK UNIQUE CONSTRAINT ERROR
// ==================================================

function isUniqueConstraintError(
  error: unknown
): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === "P2002"
  );
}

// ==================================================
// CREATE REGISTRATION
// ==================================================

export async function createRegistration(
  data: CreateRegistrationData
): Promise<RegisterResponseDto | null> {
  const prisma = getPrismaClient();

  try {
    return await prisma.$transaction(async (tx) => {

      // 1. Find default USER role

      const role = await tx.roles.findUnique({
        where: {
          code: "USER",
        },
        select: {
          id: true,
          is_active: true,
        },
      });

      if (!role || !role.is_active) {
        throw new Error(
          "Default USER role is missing or inactive."
        );
      }

      // 2. Create user account

      const user = await tx.users.create({
        data: {
          email: data.email,
          password_hash: data.passwordHash,
          status: "PENDING",
          email_verified_at: null,
        },
        select: {
          id: true,
        },
      });

      // 3. Create user profile

      await tx.user_profiles.create({
        data: {
          user_id: user.id,
          full_name: data.fullName,
          profile_visibility: "PRIVATE",
        },
      });

      // 4. Assign default USER role

      await tx.user_roles.create({
        data: {
          user_id: user.id,
          role_id: role.id,
          assigned_by: null,
        },
      });

      // 5. Create email verification token

      await tx.auth_tokens.create({
        data: {
          user_id: user.id,
          token_hash: data.tokenHash,
          token_type: "VERIFY_EMAIL",
          expires_at: data.tokenExpiresAt,
          used_at: null,
          revoked_at: null,
        },
      });

      // 6. Create audit log

      await tx.audit_logs.create({
        data: {
          actor_id: user.id,
          action: "USER_REGISTERED",
          entity_type: "USER",
          entity_id: user.id,
          details: {
            role: "USER",
            status: "PENDING",
            emailVerificationRequired: true,
          },
        },
      });

      // 7. Return safe registration response

      return {
        user: {
          id: user.id.toString(),
          email: data.email,
          fullName: data.fullName,
          role: "USER",
          status: "PENDING",
          emailVerified: false,
        },
        emailVerificationRequired: true,
      };
    });

  } catch (error) {

    if (isUniqueConstraintError(error)) {
      const exists = await registrationEmailExists(
        data.email
      );

      if (exists) {
        return null;
      }
    }

    throw error;
  }
}

// ==================================================
// VERIFY EMAIL BY TOKEN HASH
// ==================================================

export async function verifyEmailByTokenHash(
  tokenHash: string
): Promise<VerifyEmailResponseDto | null> {

  const prisma = getPrismaClient();

  // 1. Find verification token

  const candidate = await prisma.auth_tokens.findUnique({
    where: {
      token_hash: tokenHash,
    },
    select: {
      id: true,
      user_id: true,
      token_type: true,
    },
  });

  if (
    !candidate ||
    candidate.token_type !== "VERIFY_EMAIL"
  ) {
    return null;
  }

  // 2. Start transaction

  return prisma.$transaction(
    async (tx): Promise<VerifyEmailResponseDto | null> => {

      // 3. Lock user record

      const lockedUsers = await tx.$queryRaw<
        { id: bigint }[]
      >`
        SELECT id
        FROM users
        WHERE id = ${candidate.user_id}
        FOR UPDATE
      `;

      if (lockedUsers.length !== 1) {
        return null;
      }

      // 4. Validate user account

      const user = await tx.users.findUnique({
        where: {
          id: candidate.user_id,
        },
        select: {
          id: true,
          email: true,
          status: true,
          email_verified_at: true,
          deleted_at: true,
        },
      });

      if (
        !user ||
        !user.email ||
        user.status !== "PENDING" ||
        user.email_verified_at !== null ||
        user.deleted_at !== null
      ) {
        return null;
      }

      const now = new Date();

      // 5. Validate and consume token

      const consumedToken =
        await tx.auth_tokens.updateMany({
          where: {
            id: candidate.id,
            user_id: user.id,
            token_hash: tokenHash,
            token_type: "VERIFY_EMAIL",
            expires_at: {
              gt: now,
            },
            used_at: null,
            revoked_at: null,
          },
          data: {
            used_at: now,
          },
        });

      if (consumedToken.count !== 1) {
        return null;
      }

      // 6. Activate user account

      const activatedUser = await tx.users.updateMany({
        where: {
          id: user.id,
          status: "PENDING",
          email_verified_at: null,
          deleted_at: null,
        },
        data: {
          status: "ACTIVE",
          email_verified_at: now,
          updated_at: now,
        },
      });

      if (activatedUser.count !== 1) {
        throw new Error(
          "Email verification activation failed."
        );
      }

      // 7. Revoke other verification tokens

      const revokedTokens =
        await tx.auth_tokens.updateMany({
          where: {
            user_id: user.id,
            token_type: "VERIFY_EMAIL",
            id: {
              not: candidate.id,
            },
            used_at: null,
            revoked_at: null,
          },
          data: {
            revoked_at: now,
          },
        });

      // 8. Create audit log

      await tx.audit_logs.create({
        data: {
          actor_id: user.id,
          action: "USER_EMAIL_VERIFIED",
          entity_type: "USER",
          entity_id: user.id,
          details: {
            previousStatus: "PENDING",
            newStatus: "ACTIVE",
            emailVerified: true,
            revokedTokenCount: revokedTokens.count,
          },
        },
        select: {
          id: true,
        },
      });

      // 9. Return safe verification response

      return {
        user: {
          id: user.id.toString(),
          status: "ACTIVE",
          emailVerified: true,
        },
      };
    },
    {
      isolationLevel: "ReadCommitted",
    }
  );
}

// ==================================================
// RESEND EMAIL VERIFICATION TOKEN
// ==================================================

export async function createResendVerification(
  data: ResendVerificationData
): Promise<ResendVerificationResult | null> {

  const prisma = getPrismaClient();

  // 1. Find account by email

  const candidate = await prisma.users.findUnique({
    where: {
      email: data.email,
    },
    select: {
      id: true,
    },
  });

  if (!candidate) {
    return null;
  }

  // 2. Start transaction

  return prisma.$transaction(
    async (tx): Promise<ResendVerificationResult | null> => {

      // 3. Lock user record

      const lockedUsers = await tx.$queryRaw<
        { id: bigint }[]
      >`
        SELECT id
        FROM users
        WHERE id = ${candidate.id}
        FOR UPDATE
      `;

      if (lockedUsers.length !== 1) {
        return null;
      }

      // 4. Check account status again

      const user = await tx.users.findUnique({
        where: {
          id: candidate.id,
        },
        select: {
          id: true,
          email: true,
          status: true,
          email_verified_at: true,
          deleted_at: true,
        },
      });

      if (
        !user ||
        !user.email ||
        user.email !== data.email ||
        user.status !== "PENDING" ||
        user.email_verified_at !== null ||
        user.deleted_at !== null
      ) {
        return null;
      }

      const now = new Date();

      // 5. Check resend cooldown

      const latestToken = await tx.auth_tokens.findFirst({
        where: {
          user_id: user.id,
          token_type: "VERIFY_EMAIL",
        },
        orderBy: {
          created_at: "desc",
        },
        select: {
          created_at: true,
        },
      });

      if (
        latestToken &&
        now.getTime() -
          latestToken.created_at.getTime() <
          RESEND_COOLDOWN_MS
      ) {
        return null;
      }

      // 6. Check hourly token limit

      const windowStart = new Date(
        now.getTime() - RESEND_WINDOW_MS
      );

      const recentTokenCount =
        await tx.auth_tokens.count({
          where: {
            user_id: user.id,
            token_type: "VERIFY_EMAIL",
            created_at: {
              gte: windowStart,
            },
          },
        });

      if (recentTokenCount >= MAX_TOKENS_PER_HOUR) {
        return null;
      }

      // 7. Revoke old verification tokens

      const revokedTokens =
        await tx.auth_tokens.updateMany({
          where: {
            user_id: user.id,
            token_type: "VERIFY_EMAIL",
            used_at: null,
            revoked_at: null,
          },
          data: {
            revoked_at: now,
          },
        });

      // 8. Calculate new token expiration

      const expiresAt = new Date(
        now.getTime() + data.ttlMinutes * 60 * 1000
      );

      // 9. Create new verification token

      await tx.auth_tokens.create({
        data: {
          user_id: user.id,
          token_hash: data.tokenHash,
          token_type: "VERIFY_EMAIL",
          expires_at: expiresAt,
          used_at: null,
          revoked_at: null,
          created_at: now,
        },
        select: {
          id: true,
        },
      });

      // 10. Create audit log
      // Resend requests are not authenticated

      await tx.audit_logs.create({
        data: {
          actor_id: null,
          action: "USER_EMAIL_VERIFICATION_REISSUED",
          entity_type: "USER",
          entity_id: user.id,
          details: {
            revokedTokenCount: revokedTokens.count,
            expiresAt: expiresAt.toISOString(),
          },
        },
        select: {
          id: true,
        },
      });

      // 11. Return internal email delivery data

      return {
        email: user.email,
        expiresAt,
      };
    },
    {
      isolationLevel: "ReadCommitted",
    }
  );
}
