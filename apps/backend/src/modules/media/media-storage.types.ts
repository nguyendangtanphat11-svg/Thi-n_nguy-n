// COMMUNITY CONNECT V1.2 — TASK 8.4.5
// Internal types only. Never serialize receipts or candidates to HTTP.
import type { Buffer } from "node:buffer";
import type { ValidatedMediaFile } from "./media-file.validator.js";
import type { MediaRepositoryCandidate, PersistedCommunityUpload } from "./media-repository.types.js";

export interface StorageUploadReceipt {
  readonly ownerId: bigint;
  readonly upload: PersistedCommunityUpload;
}

export interface CommunityStorageProvider {
  readonly provider: string;
  persist(ownerId: bigint, file: ValidatedMediaFile, signal?: AbortSignal): Promise<StorageUploadReceipt>;
  // Internal bytes only; calling this does not authorize HTTP delivery.
  readVerifiedCandidate(candidate: MediaRepositoryCandidate): Promise<Buffer>;
  deleteCommittedCandidate(candidate: MediaRepositoryCandidate): Promise<void>;
  // ONLY before DB write starts or when rollback/non-commit is conclusively known.
  // No generic deletion by key. No deletion on ambiguous transaction outcome.
  // Seal on confirmed commit OR uncertain outcome: never allow later cleanup via this receipt.
  retainUpload(receipt: StorageUploadReceipt): void;
  discardUncommittedUpload(receipt: StorageUploadReceipt, outcome: "CONFIRMED_NOT_COMMITTED"): Promise<void>;
}
