// COMMUNITY CONNECT V1.2 — shared API contracts
export interface HealthResponse { status: 'ok'; service: 'community-connect-backend'; }
export interface ApiValidationErrorDetail { field: string; message: string; }
export interface ApiErrorDto { code: string; message: string; details?: ApiValidationErrorDetail[]; }
export interface ApiErrorResponseDto { error: ApiErrorDto; }
export type AuthErrorCode =
  | 'INVALID_ACCESS_TOKEN' | 'INVALID_PASSWORD_LENGTH' | 'EMAIL_ALREADY_REGISTERED'
  | 'INVALID_EMAIL_VERIFICATION_TOKEN' | 'INVALID_PASSWORD_RESET_TOKEN' | 'INVALID_CREDENTIALS' | 'MFA_REQUIRED'
  | 'INVALID_REFRESH_TOKEN' | 'FORBIDDEN' | 'CURRENT_SESSION_LOGOUT_REQUIRED';
export type AuthHttpErrorCode = AuthErrorCode | 'VALIDATION_ERROR' | 'INVALID_JSON' | 'INVALID_REQUEST_BODY'
  | 'PAYLOAD_TOO_LARGE' | 'UNSUPPORTED_MEDIA_TYPE' | 'RATE_LIMIT_EXCEEDED' | 'AUTH_REQUEST_FORBIDDEN'
  | 'EMAIL_SERVICE_UNAVAILABLE' | 'INTERNAL_SERVER_ERROR';
export interface RegisterRequestDto { email: string; password: string; fullName: string; }
export interface RegisterUserDto { id: string; email: string; fullName: string; role: 'USER'; status: 'PENDING'; emailVerified: false; }
export type RegistrationEmailDelivery = 'ACCEPTED' | 'FAILED';
export interface RegisterResponseDto {
  user: RegisterUserDto;
  emailVerificationRequired: true;
  // Domain service/repository may omit this. HTTP registration adds it after SMTP.
  emailDelivery?: RegistrationEmailDelivery;
}
export interface VerifyEmailRequestDto { token: string; }
export interface VerifyEmailResponseDto { user: { id: string; status: 'ACTIVE'; emailVerified: true }; }
export interface ResendVerificationRequestDto { email: string; }
export interface ResendVerificationResponseDto { message: string; }
export type LoginPlatform = 'WEB' | 'ANDROID' | 'IOS';
export interface LoginRequestDto { email: string; password: string; platform: LoginPlatform; deviceName?: string | undefined; rememberMe: boolean; }
export interface LoginUserDto { id: string; email: string; roles: string[]; status: 'ACTIVE'; emailVerified: true; }
export interface LoginSessionDto { id: string; platform: LoginPlatform; deviceName: string | null; expiresAt: string; }
export interface LoginResponseDto { user: LoginUserDto; session: LoginSessionDto; accessToken: string; tokenType: 'Bearer'; expiresIn: number; refreshToken?: string; }
export type WebLoginRequestDto = Omit<LoginRequestDto, 'platform'> & { platform: 'WEB' };
export type WebLoginResponseDto = Omit<LoginResponseDto, 'refreshToken'> & { refreshToken?: never };
export type RefreshRequestDto = Record<string, never>;
export type RefreshResponseDto = WebLoginResponseDto;
export type LogoutRequestDto = Record<string, never>;
export type LogoutResponseDto = void;
export interface MeResponseDto { user: LoginUserDto; session: LoginSessionDto; permissions: string[]; }
export interface PasswordResetRequestDto { email: string; }
export interface PasswordResetConfirmRequestDto { token: string; newPassword: string; }
export interface PasswordResetResponseDto { message: string; }
export interface PasswordResetConfirmResponseDto { message: string; signInRequired: true; }
export interface ManagedSessionDto { id: string; deviceName: string | null; platform: LoginPlatform; createdAt: string; lastUsedAt: string | null; expiresAt: string; isCurrent: boolean; }
export interface SessionListQueryDto { limit: number; cursor?: string | undefined; }
export interface SessionListResponseDto { currentSessionId: string; sessions: ManagedSessionDto[]; nextCursor: string | null; }
export type RevokeSessionResponseDto = void;
export interface RevokeOtherSessionsResponseDto { revokedCount: number; }

// ==================================================
// PHASE 08 — TASK 8.2.3: COMMUNITY API CONTRACTS
// ==================================================
// Declaration-only HTTP contracts. Runtime validation, access control,
// mapping and persistence belong to the backend. These declarations do
// not register routes or grant access. Domain shapes are a baseline to
// refine at Tasks 8.3–8.9 before their endpoints are implemented.

/** Positive unsigned BIGINT encoded as a decimal string; validate at runtime. */
export type CommunityIdDto = string;
/** UTC ISO 8601 timestamp; validate at runtime. */
export type CommunityDateTimeDto = string;
export type CommunityVisibilityDto = 'PUBLIC' | 'PRIVATE';
/** Existing DB default; not a complete moderation lifecycle. */
export type CommunityInitialStatusDto = 'PENDING';
/** Server-selected state, never a client-controlled moderation input. */
export type CommunityContentStatusDto = string;

export interface CommunityPageQueryDto {
  limit?: number;
  cursor?: string;
}
export interface CommunityPageResponseDto<T> {
  items: T[];
  nextCursor: string | null;
}

// PROFILE — own and public projections deliberately differ.
// Public fields are returned only after resource authorization.
export interface CommunityUserSummaryDto {
  userId: CommunityIdDto;
  displayName: string | null;
  avatarMediaId: CommunityIdDto | null;
}
export interface CommunityPublicProfileDto extends CommunityUserSummaryDto {
  bio: string | null;
  coverMediaId: CommunityIdDto | null;
}
export interface CommunityOwnProfileDto extends CommunityPublicProfileDto {
  /** Owner-only account contact details. Not editable through profile PATCH. */
  email: string | null;
  phone: string | null;
  fullName: string;
  areaId: CommunityIdDto | null;
  profileVisibility: CommunityVisibilityDto;
  createdAt: CommunityDateTimeDto;
  updatedAt: CommunityDateTimeDto;
}
/** Omitted fields are unchanged; null clears nullable fields only. */
export interface CommunityUpdateProfileRequestDto {
  fullName?: string;
  displayName?: string | null;
  bio?: string | null;
  avatarMediaId?: CommunityIdDto | null;
  coverMediaId?: CommunityIdDto | null;
  areaId?: CommunityIdDto | null;
  profileVisibility?: CommunityVisibilityDto;
}

// MEDIA — no storage key, provider credentials, raw paths or private URLs.
/** Requested Community usage; never an authorization grant or DB status. */
export type CommunityMediaPurposeDto = 'AVATAR' | 'COVER' | 'POST';
/** Proposed upload route parameter contract; multipart parser is defined later. */
export interface CommunityMediaUploadParamsDto {
  purpose: CommunityMediaPurposeDto;
}
/** Minimal receipt only, after successful persistence. Not a delivery grant. */
export interface CommunityMediaUploadResponseDto {
  mediaId: CommunityIdDto;
}
// Upload protocol, MIME limits and delivery authorization are defined in 8.4.
export interface CommunityMediaDto {
  id: CommunityIdDto;
  mimeType: string;
  /** Unsigned BIGINT byte count represented without precision loss. */
  fileSize: string;
}
export interface CommunityOwnMediaDto extends CommunityMediaDto {
  originalName: string;
  visibility: CommunityVisibilityDto;
  status: CommunityContentStatusDto;
  createdAt: CommunityDateTimeDto;
}
export interface CommunityPostMediaDto {
  media: CommunityMediaDto;
  sortOrder: number;
}

// POSTS — no post visibility column exists. Visibility is a server policy.
export interface CommunityPostCategoryDto {
  id: CommunityIdDto;
  name: string;
  description: string | null;
}
/** Active post categories, paginated by descending category ID. */
export type CommunityPostCategoryListResponseDto = CommunityPageResponseDto<CommunityPostCategoryDto>;

export interface CommunityPostListQueryDto extends CommunityPageQueryDto {
  categoryId?: CommunityIdDto;
  areaId?: CommunityIdDto;
}
export interface CommunityCreatePostRequestDto {
  categoryId: CommunityIdDto;
  title: string;
  content: string;
  areaId?: CommunityIdDto | null;
  /** Ordered IDs of media owned by the actor and eligible for attachment. */
  mediaIds?: CommunityIdDto[];
}
export interface CommunityUpdatePostRequestDto {
  categoryId?: CommunityIdDto;
  title?: string;
  content?: string;
  areaId?: CommunityIdDto | null;
  /** Omitted preserves attachments; an empty array requests removal. */
  mediaIds?: CommunityIdDto[];
}
/** A repost's source is projected independently under public read policy.
 * UNAVAILABLE intentionally carries no original ID, author, text or media. */
export type CommunitySharedPostDto =
  | { state: "AVAILABLE"; post: Omit<CommunityPostDto, "sharedPost"> }
  | { state: "UNAVAILABLE" };
export interface CommunityPostDto {
  id: CommunityIdDto;
  /** Null when the actor may see the content but not its author projection. */
  author: CommunityUserSummaryDto | null;
  category: CommunityPostCategoryDto;
  title: string;
  content: string;
  areaId: CommunityIdDto | null;
  media: CommunityPostMediaDto[];
  createdAt: CommunityDateTimeDto;
  updatedAt: CommunityDateTimeDto;
  /** Absent for ordinary posts; one level only for reposts. */
  sharedPost?: CommunitySharedPostDto;
}
export interface CommunityOwnPostDto extends CommunityPostDto {
  status: CommunityContentStatusDto;
}
export type CommunityPostListResponseDto = CommunityPageResponseDto<CommunityPostDto>;
/** Owner list: media is intentionally [] (not an attachment count).
 * Fetch GET /api/v1/me/posts/:postId for verified attachment metadata. */
export type CommunityOwnPostListResponseDto = CommunityPageResponseDto<CommunityOwnPostDto>;

// COMMENTS — the schema has no updated_at field.
export interface CommunityCommentListQueryDto extends CommunityPageQueryDto {
  parentId?: CommunityIdDto;
}
export interface CommunityCreateCommentRequestDto {
  content: string;
  parentId?: CommunityIdDto | null;
}
/** Content-only update; ownership, parent and moderation state are immutable at the HTTP boundary. */
export interface CommunityUpdateCommentRequestDto {
  content: string;
}

export interface CommunityCommentDto {
  id: CommunityIdDto;
  postId: CommunityIdDto;
  parentId: CommunityIdDto | null;
  author: CommunityUserSummaryDto | null;
  content: string;
  createdAt: CommunityDateTimeDto;
}
export interface CommunityOwnCommentDto extends CommunityCommentDto {
  status: CommunityContentStatusDto;
}
export type CommunityCommentListResponseDto = CommunityPageResponseDto<CommunityCommentDto>;

// INTERACTIONS — flags are scoped to the authenticated viewer.
export interface CommunityPostCountsDto {
  likeCount: number;
  commentCount: number;
  shareCount: number;
}
export interface CommunityViewerInteractionDto {
  liked: boolean;
  saved: boolean;
}
export interface CommunityPostInteractionDto {
  postId: CommunityIdDto;
  counts: CommunityPostCountsDto;
  /** Null for guests. Do not disclose another user's saved state. */
  viewer: CommunityViewerInteractionDto | null;
}
export interface CommunityLikeResponseDto {
  postId: CommunityIdDto;
  liked: boolean;
}
export interface CommunitySaveResponseDto {
  postId: CommunityIdDto;
  saved: boolean;
}
export interface CommunityCreateShareRequestDto {
  caption?: string | null;
}
export interface CommunityShareResponseDto {
  id: CommunityIdDto;
  postId: CommunityIdDto;
  createdAt: CommunityDateTimeDto;
}

/** SHARE.06 — independent repost; never accepts author/status/source override. */
export interface CommunityCreateRepostRequestDto {
  caption?: string | null;
}
/** id is the independent post id; sharedPostId is the canonical original id.
 * HTTP 200 for both a new post and an identical idempotent retry. */
export interface CommunityRepostResponseDto {
  id: CommunityIdDto;
  sharedPostId: CommunityIdDto;
  status: 'APPROVED';
  createdAt: CommunityDateTimeDto;
}

// FOLLOW / BLOCK — actor always comes from verified server session.
export interface CommunityFollowResponseDto {
  userId: CommunityIdDto;
  following: boolean;
}
export type CommunityFollowListResponseDto = CommunityPageResponseDto<CommunityUserSummaryDto>;
export interface CommunityBlockRequestDto {
  userId: CommunityIdDto;
}
export interface CommunityBlockedUserDto {
  userId: CommunityIdDto;
  createdAt: CommunityDateTimeDto;
}
export type CommunityBlockListResponseDto = CommunityPageResponseDto<CommunityBlockedUserDto>;

// SEARCH — only authorized post and user projections in Phase 08.
export type CommunitySearchKindDto = 'POST' | 'USER';
export interface CommunitySearchQueryDto extends CommunityPageQueryDto {
  q: string;
  kind: CommunitySearchKindDto;
}
export type CommunitySearchResultDto =
  | { kind: 'POST'; post: CommunityPostDto }
  | { kind: 'USER'; user: CommunityUserSummaryDto };
export type CommunitySearchResponseDto = CommunityPageResponseDto<CommunitySearchResultDto>;

// REPORTS — exactly one supported target; other domains belong to later phases.
// Runtime validation must enforce the discriminant and reject extra fields.
export type CommunityReportTargetDto =
  | { kind: 'POST'; postId: CommunityIdDto; commentId?: never }
  | { kind: 'COMMENT'; commentId: CommunityIdDto; postId?: never };
export interface CommunityCreateReportRequestDto {
  target: CommunityReportTargetDto;
  reason: string;
}
export interface CommunityCreateReportResponseDto {
  id: CommunityIdDto;
  status: CommunityInitialStatusDto;
  createdAt: CommunityDateTimeDto;
}

// B03.9 — proposed moderation HTTP contract (router not mounted).
export type CommunityModerationTargetKindDto = 'POST' | 'COMMENT' | 'MEDIA';
export type CommunityModerationStatusDto = 'PENDING' | 'APPROVED' | 'REJECTED' | 'HIDDEN';
export type CommunityModerationDecisionDto = 'APPROVE' | 'REJECT' | 'HIDE';
export interface CommunityModerationReviewRequestDto { kind: CommunityModerationTargetKindDto; id: CommunityIdDto; }
export type CommunityModerationReviewContentDto =
  | { kind: 'POST'; title: string; content: string; mediaCount: number; mediaIds: CommunityIdDto[]; mediaReady: boolean }
  | { kind: 'MEDIA'; purpose: CommunityMediaPurposeDto; mimeType: 'image/jpeg' | 'image/png'; imageBase64: string }
  | { kind: 'COMMENT'; content: string; postId: CommunityIdDto; postTitle: string; ancestors: { id: CommunityIdDto; content: string }[] };
export interface CommunityModerationReviewResponseDto {
  kind: CommunityModerationTargetKindDto;
  id: CommunityIdDto;
  status: CommunityModerationStatusDto;
  content: CommunityModerationReviewContentDto;
  allowedDecisions: CommunityModerationDecisionDto[];
  snapshotToken: string;
  expiresAt: CommunityDateTimeDto;
}
export interface CommunityModerationDecisionRequestDto extends CommunityModerationReviewRequestDto {
  decision: CommunityModerationDecisionDto;
  reason: string;
  snapshotToken: string;
}
export interface CommunityModerationDecisionResponseDto {
  kind: CommunityModerationTargetKindDto;
  id: CommunityIdDto;
  previousStatus: CommunityModerationStatusDto;
  status: CommunityModerationStatusDto;
}

// B04.11 — ADMIN MFA v1, Web only. All challenge and enrollment material
// is sensitive, short-lived, and must never be persisted by the Web client.
export type MfaHttpErrorCode = AuthHttpErrorCode | 'MFA_SERVICE_UNAVAILABLE' | 'NOT_FOUND';
export interface MfaEnrollmentStartRequestDto { email: string; password: string; bootstrapToken: string; }
export interface MfaEnrollmentStartResponseDto { enrollmentToken: string; expiresAt: string; secret: string; authenticatorUri: string; }
export interface MfaEnrollmentConfirmRequestDto { enrollmentToken: string; code: string; }
export interface MfaEnrollmentConfirmResponseDto { status: 'ENROLLED'; recoveryCodes: readonly string[]; signInRequired: true; }
export interface MfaLoginRequestDto { email: string; password: string; platform: 'WEB'; deviceName?: string | undefined; rememberMe?: false; }
export interface MfaLoginChallengeResponseDto { status: 'MFA_REQUIRED'; challengeToken: string; expiresAt: string; method: 'EMAIL_OTP'; }
export interface MfaLoginVerificationRequestDto { challengeToken: string; code: string; }
export type MfaLoginVerificationResponseDto = WebLoginResponseDto;
export interface MfaRecoveryStartRequestDto { email: string; password: string; }
export interface MfaRecoveryChallengeResponseDto { status: 'RECOVERY_REQUIRED'; challengeToken: string; expiresAt: string; method: 'RECOVERY_CODE'; }
export interface MfaRecoveryConfirmRequestDto { challengeToken: string; recoveryCode: string; }
export interface MfaRecoveryEnrollmentResponseDto extends MfaEnrollmentStartResponseDto { status: 'ENROLLMENT_REQUIRED'; }

/** Mutual Aid foundation. No HTTP endpoints are mounted by Task 9.2. */
export type MutualAidId = string;
export type MutualAidQuantity = string;
export type MutualAidPriority = 'NORMAL' | 'HIGH' | 'URGENT';
export interface MutualAidPublicSummary {
  id: MutualAidId;
  title: string;
  areaId: MutualAidId | null;
  status: string;
}
export interface MutualAidOwnerSummary extends MutualAidPublicSummary {
  ownerId: MutualAidId;
  updatedAt: string;
}
export interface MutualAidParticipantSummary {
  id: MutualAidId;
  status: string;
}
export interface MutualAidCoordinatorSummary extends MutualAidParticipantSummary {
  areaId: MutualAidId;
}
export interface MutualAidItemInput {
  name: string;
  unit: string;
  quantity: MutualAidQuantity;
}
export interface MutualAidAppointmentInput {
  startsAt: string;
  endsAt: string;
}

export interface DonationResourceInput {
  name:string; description?:string; conditionNote?:string; categoryId:MutualAidId; areaId:MutualAidId;
  unit:string; quantity:MutualAidQuantity; availableUntil?:string;
}
export interface ResourceRegistrationInput { quantity:MutualAidQuantity; message?:string }
export interface DonationResourcePublicDto {
  id:MutualAidId; categoryId:MutualAidId; areaId:MutualAidId|null; name:string; unit:string;
  status:string; availableUntil:string|null; available:MutualAidQuantity;
}

export interface HandoverSummaryDto {
 id:string; kind:'SUPPORT'|'RESOURCE'; sourceId:string; status:string; receiptCode:string|null;
 finalizedAt:string|null; createdAt:string;
}
export interface HandoverDetailDto extends HandoverSummaryDto {
  readonly sourceRecordId: string;
 role:'DONOR'|'RECEIVER'|null; appointmentsEnabled:false;
 items:{id:string;name:string;unit:string;expected:string;actual:string|null}[];
 confirmations:{role:'DONOR'|'RECEIVER'|'COORDINATOR';decision:'CONFIRMED'|'DISPUTED';confirmedAt:string}[];
}

// PROFILE.06 — extended profile contracts
export * from "./profile-details.js";
