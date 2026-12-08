// COMMUNITY CONNECT V1.2 — TASK 8.4.5
// Local-only filesystem boundary. Requires a private, trusted-writer root.
import path from "node:path";
import { lstat, mkdir, realpath } from "node:fs/promises";
import { getCommunityStoragePurpose } from "./media-storage-key.js";

export function storageFailure(): never { throw new Error("Storage integrity or filesystem failure."); }

function equalPath(a: string, b: string): boolean { return path.relative(a, b) === ""; }
function assertPrivateMode(info: Awaited<ReturnType<typeof lstat>>): void {
  if (process.platform !== "win32" && ((Number(info.mode) & 0o077) !== 0 ||
      (process.getuid !== undefined && Number(info.uid) !== process.getuid()))) storageFailure();
}

// Reject symlinks/junctions in each existing component. Node does not provide
// a portable dirfd/reparse-point sandbox; an untrusted OS writer is out of scope.
async function canonicalDirectory(directory: string, privateDirectory = false): Promise<void> {
  const absolute = path.resolve(directory);
  const base = path.parse(absolute).root;
  let current = base;
  const parts = path.relative(base, absolute).split(path.sep).filter(Boolean);
  for (const part of ["", ...parts]) {
    if (part) current = path.join(current, part);
    const info = await lstat(current);
    if (!info.isDirectory() || info.isSymbolicLink() || !equalPath(await realpath(current), current)) storageFailure();
    if (privateDirectory && equalPath(current, absolute)) assertPrivateMode(info);
  }
}

async function ensurePrivateDirectory(directory: string): Promise<void> {
  await canonicalDirectory(path.dirname(directory));
  try { await mkdir(directory, { mode: 0o700 }); }
  catch (error) { if ((error as NodeJS.ErrnoException).code !== "EEXIST") throw error; }
  await canonicalDirectory(directory, true);
}

export async function initializeStorageDirectories(root: string): Promise<void> {
  // The configured root's parent must already exist; do not mkdir arbitrary ancestors.
  await ensurePrivateDirectory(root);
  for (const relative of ["media", "media/community", "media/community/avatar", "media/community/cover", "media/community/post", "tmp"]) {
    await ensurePrivateDirectory(path.join(root, ...relative.split("/")));
  }
}

export async function resolveStoragePaths(root: string, key: string): Promise<Readonly<{ data: string; manifest: string; tmp: string }>> {
  if (getCommunityStoragePurpose(key) === null) storageFailure();
  const data = path.join(root, ...key.split("/"));
  const relative = path.relative(root, data);
  if (!relative || path.isAbsolute(relative) || relative === ".." || relative.startsWith(`..${path.sep}`)) storageFailure();
  for (const directory of [root, path.join(root, "media"), path.join(root, "media", "community"), path.dirname(data), path.join(root, "tmp")]) {
    await canonicalDirectory(directory, true);
  }
  return Object.freeze({ data, manifest: `${data}.manifest.json`, tmp: path.join(root, "tmp") });
}

export function assertPrivateRegularFile(info: Awaited<ReturnType<typeof lstat>>): void {
  if (!info.isFile() || info.isSymbolicLink() || Number(info.nlink) !== 1) storageFailure();
  assertPrivateMode(info);
}
