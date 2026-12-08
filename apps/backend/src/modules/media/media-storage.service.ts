// COMMUNITY CONNECT V1.2 — TASK 8.4.5
// Internal facade. Future service must check action authorization and request budget
// before calling this module. No DB transactions or HTTP response here.
import { CommunityError } from "../../errors/community.error.js";
import { getStorageConfig } from "../../config/storage.js";
import { validateMediaFile } from "./media-file.validator.js";
import { createLocalStorageProvider } from "./media-local-storage.provider.js";
import type { MediaRepositoryCandidate } from "./media-repository.types.js";
import type { CommunityStorageProvider, StorageUploadReceipt } from "./media-storage.types.js";

let providerPromise: Promise<CommunityStorageProvider> | undefined;
function getProvider(): Promise<CommunityStorageProvider> {
  // Lazy opt-in: invalid/missing settings do not alter existing backend startup.
  // Cache initialization failure as well; correct configuration then restart.
  providerPromise ??= Promise.resolve().then(async () => {
    if (
      process.env.NODE_ENV === "production" &&
      process.env.PROD_R2_READ_ENABLED === "true"
    ) {
      const { createR2StorageProvider } =
        await import("./media-r2-storage.provider.js");

      return createR2StorageProvider();
    }

    return createLocalStorageProvider(getStorageConfig());
  });
  return providerPromise;
}

export async function persistCommunityUpload(ownerId: bigint, purpose: unknown, metadata: unknown,
  bytes: unknown, signal?: AbortSignal): Promise<StorageUploadReceipt> {
  const provider = await getProvider();
  if (signal?.aborted) throw new CommunityError("COMMUNITY_SERVICE_UNAVAILABLE");
  const validated = await validateMediaFile(purpose, metadata, bytes).catch((error: unknown) => {
    if (process.env.NODE_ENV === "development" && error instanceof CommunityError) {
      console.warn("[MEDIA_UPLOAD]", { stage: "file-validation", code: error.code });
    }
    throw error;
  });
  return provider.persist(ownerId, validated, signal);
}

// A successful check establishes local provenance/integrity, not authorization.
// Do not use the bytes for HTTP delivery until Task 8.4.7 policy AND B03 allow it.
export async function verifyCommunityStorageCandidate(candidate: MediaRepositoryCandidate): Promise<void> {
  const provider = await getProvider();
  await provider.readVerifiedCandidate(candidate);
}

export async function readVerifiedCommunityBytes(candidate: MediaRepositoryCandidate) {
  const provider = await getProvider();
  return provider.readVerifiedCandidate(candidate);
}

export async function discardUncommittedCommunityUpload(receipt: StorageUploadReceipt,
  outcome: "CONFIRMED_NOT_COMMITTED"): Promise<void> {
  const provider = await getProvider();
  return provider.discardUncommittedUpload(receipt, outcome);
}

// Call after confirmed commit or any uncertain outcome. Retain for reconciliation.
export async function retainCommunityUpload(receipt: StorageUploadReceipt): Promise<void> {
  const provider = await getProvider();
  provider.retainUpload(receipt);
}


// ADMIN-02C.3
// Call only after confirmed database deletion.
export async function deleteCommittedCommunityMedia(
  candidate: MediaRepositoryCandidate
): Promise<void> {
  const provider = await getProvider();
  await provider.deleteCommittedCandidate(candidate);
}
