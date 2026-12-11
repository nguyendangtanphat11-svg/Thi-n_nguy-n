// COMMUNITY CONNECT V1.2 — TASK 8.4.5
// Explicit opt-in only. No changes to the global env schema or server startup.
import path from "node:path";
import { fileURLToPath } from "node:url";
import { env } from "./env.js";
import { CommunityError } from "../errors/community.error.js";

export interface LocalStorageConfig {
  readonly provider: "LOCAL";
  readonly root: string;
}

export function getR2ReadConfig(settings: NodeJS.ProcessEnv = process.env) {
  const accountId = settings.R2_ACCOUNT_ID ?? "";
  const bucket = settings.R2_BUCKET_NAME ?? "";
  const accessKeyId = settings.R2_ACCESS_KEY_ID ?? "";
  const secretAccessKey = settings.R2_SECRET_ACCESS_KEY ?? "";
  if (settings.NODE_ENV !== "production" || settings.PROD_R2_READ_ENABLED !== "true" ||
      !/^[a-f0-9]{32}$/i.test(accountId) || !/^[a-z0-9][a-z0-9-]{1,61}[a-z0-9]$/.test(bucket) ||
      !accessKeyId || !secretAccessKey) return null;
  return { accountId, bucket, accessKeyId, secretAccessKey };
}

function unavailable(): never {
  throw new CommunityError("COMMUNITY_SERVICE_UNAVAILABLE");
}

function within(parent: string, child: string): boolean {
  const relative = path.relative(parent, child);
  return relative === "" || (!path.isAbsolute(relative) && relative !== ".." && !relative.startsWith(`..${path.sep}`));
}

export function getStorageConfig(): LocalStorageConfig {
  if (env.NODE_ENV !== "development" && env.NODE_ENV !== "test") unavailable();
  if (process.env.STORAGE_PROVIDER !== "LOCAL") unavailable();
  const raw = process.env.STORAGE_LOCAL_ROOT;
  if (!raw || raw.trim() !== raw || /[\x00-\x1f\x7f]/u.test(raw) || !path.isAbsolute(raw)) unavailable();
  // Local Windows drive only, not UNC/device paths or alternate data streams.
  if (process.platform === "win32" && (!/^[A-Za-z]:[\\/]/u.test(raw) || /[:*?"<>|]/u.test(raw.slice(2)))) unavailable();
  // Do not silently normalize traversal components or ambiguous Windows names.
  const parts = raw.split(/[\\/]/u);
  if (parts.some(part => part === "." || part === ".." || (process.platform === "win32" && /[. ]$/u.test(part)))) unavailable();
  const root = path.resolve(raw);
  const project = path.resolve(fileURLToPath(new URL("../../../../", import.meta.url)));
  if (root === path.parse(root).root || within(root, project)) unavailable();
  if (env.NODE_ENV === "test" && within(project, root)) unavailable();
  // Within the repository, only the designated private storage subtree is allowed.
  if (within(project, root) && !within(path.join(project, "storage"), root)) unavailable();
  return Object.freeze({ provider: "LOCAL", root });
}
