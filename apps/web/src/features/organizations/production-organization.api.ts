import { request, isId } from "../community/workspace-api";
import { createInvalidResponseError } from "../../services/api-error";
import type { ReviewKey } from "./admin-organization-review.api";
import type { EvidenceInspection } from "./admin-evidence-inspection.api";

function fail(): never {
  throw createInvalidResponseError();
}

function record(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return fail();
  }

  return value as Record<string, unknown>;
}

function date(value: unknown): value is string {
  return (
    typeof value === "string" &&
    Number.isFinite(Date.parse(value)) &&
    new Date(value).toISOString() === value
  );
}

function requireProduction(scope: string) {
  if (!import.meta.env.PROD || !scope.trim()) {
    return fail();
  }
}

export const productionEvidenceTypes = [
  "PUBLIC_CHARTER",
  "PUBLIC_ACTIVITY_REPORT",
  "ORGANIZATION_REGISTRATION",
] as const;

export type ProductionEvidenceType =
  typeof productionEvidenceTypes[number];

export const productionEvidenceLabels:
  Record<ProductionEvidenceType, string> = {

  PUBLIC_CHARTER: "Điều lệ công khai",
  PUBLIC_ACTIVITY_REPORT: "Báo cáo hoạt động công khai",
  ORGANIZATION_REGISTRATION: "Giấy đăng ký tổ chức",
};

export async function submitProductionEvidence(
  scope: string,
  organizationId: string,
  verificationId: string,
  expectedUpdatedAt: string,
  documentType: ProductionEvidenceType,
  content: string,
  confirmed: boolean,
  signal?: AbortSignal
) {
  requireProduction(scope);

  if (
    !isId(organizationId) ||
    !isId(verificationId) ||
    !date(expectedUpdatedAt) ||
    !productionEvidenceTypes.includes(documentType) ||
    !content.trim() ||
    new TextEncoder().encode(content).length > 16384 ||
    /[\x00-\x08\x0b\x0c\x0e-\x1f\x7f\ufffd]/u.test(content) ||
    confirmed !== true
  ) return fail();

  const result = record(await request(
    `/me/organizations/${organizationId}/verifications/evidence`,
    scope,
    "POST",
    {
      verificationId,
      expectedUpdatedAt,
      documentType,
      content,
      publicInstitutionalMaterial: true,
    },
    signal
  ));

  if (
    result.organizationId !== organizationId ||
    result.verificationId !== verificationId ||
    !isId(result.documentId) ||
    !date(result.expectedUpdatedAt) ||
    Date.parse(result.expectedUpdatedAt) <=
      Date.parse(expectedUpdatedAt)
  ) return fail();

  return {
    documentId: result.documentId,
    expectedUpdatedAt: result.expectedUpdatedAt,
  };
}

export function canApproveProductionEvidence(
  key: ReviewKey,
  version: string,
  snapshot: EvidenceInspection
): boolean {
  return (
    key.kind === "organization" &&
    isId(key.organizationId) &&
    isId(key.verificationId) &&
    date(version) &&
    snapshot.organizationId === key.organizationId &&
    snapshot.verificationId === key.verificationId &&
    snapshot.expectedUpdatedAt === version &&
    /^[a-f0-9]{64}$/.test(snapshot.digest) &&
    snapshot.items.length >= 3 &&
    snapshot.items.length <= 5 &&
    productionEvidenceTypes.every(type =>
      snapshot.items.some(item => item.documentType === type)
    )
  );
}

export async function approveProductionOrganization(
  scope: string,
  key: ReviewKey,
  version: string,
  snapshot: EvidenceInspection,
  confirmed: boolean,
  signal?: AbortSignal
) {
  requireProduction(scope);

  if (
    key.kind !== "organization" ||
    confirmed !== true ||
    !canApproveProductionEvidence(key, version, snapshot)
  ) return fail();

  const result = record(await request(
    `/admin/organizations/review/${key.organizationId}/approve`,
    scope,
    "POST",
    {
      verificationId: key.verificationId,
      expectedUpdatedAt: version,
      evidenceDigest: snapshot.digest,
      independentlyVerified: true,
    },
    signal
  ));

  if (
    result.organizationId !== key.organizationId ||
    result.verificationId !== key.verificationId ||
    result.status !== "APPROVED" ||
    !date(result.expiresAt)
  ) return fail();

  return {
    status: "APPROVED" as const,
    expiresAt: result.expiresAt,
  };
}

export async function publishProductionCampaign(
  scope: string,
  organizationId: string,
  campaignId: string,
  expectedUpdatedAt: string,
  signal?: AbortSignal
) {
  requireProduction(scope);

  if (
    !isId(organizationId) ||
    !isId(campaignId) ||
    !date(expectedUpdatedAt)
  ) return fail();

  const result = record(await request(
    `/me/organizations/${organizationId}/campaigns/${campaignId}/publication`,
    scope,
    "POST",
    {
      action: "PUBLISH",
      expectedUpdatedAt,
    },
    signal
  ));

  if (
    result.campaignId !== campaignId ||
    result.published !== true ||
    result.simulation !== false ||
    !date(result.version) ||
    Date.parse(result.version) <= Date.parse(expectedUpdatedAt) ||
    (
      result.phase !== "UPCOMING" &&
      result.phase !== "RUNNING"
    )
  ) return fail();

  return {
    campaignId,
    published: true as const,
    simulation: false as const,
    version: result.version,
    phase: result.phase,
  };
}