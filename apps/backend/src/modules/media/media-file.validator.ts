// COMMUNITY CONNECT V1.2 — TASK 8.4.3
// Validates a bounded, complete buffer produced by a trusted future parser.
// Call only after authorization/rate limiting. Never expose decoder errors.
import { Buffer } from "node:buffer";
import sharp from "sharp";
import { CommunityError } from "../../errors/community.error.js";
import type { CommunityMediaPurpose } from "./media.types.js";
import { mediaDeclaredFileMetadataSchema, mediaPurposeSchema } from "./media.validator.js";
import { getMediaFileLimits, MEDIA_UPLOAD_LIMITS, type MediaFileLimits, type MediaStoredMimeType, videoUploadEnabled } from "./media-file.limits.js";
import { detectMediaImageMimeType, requireMediaImageStructure } from "./media-file.signature.js";

export interface ValidatedMediaFile {
  readonly purpose: CommunityMediaPurpose;
  readonly originalName: string;
  readonly mimeType: MediaStoredMimeType;
  readonly fileSize: bigint;
  readonly width: number;
  readonly height: number;
  // Owned canonical bytes; caller must not mutate or substitute them.
  readonly bytes: Buffer;
}

let activeDecodes = 0;

function requireDimensions(width: number | undefined, height: number | undefined, limits: MediaFileLimits): void {
  if (width === undefined || height === undefined || !Number.isSafeInteger(width) ||
      !Number.isSafeInteger(height) || width < 1 || height < 1) {
    throw new CommunityError("INVALID_REQUEST_BODY");
  }
  if (width > limits.maxWidth || height > limits.maxHeight || width * height > limits.maxPixels) {
    throw new CommunityError("PAYLOAD_TOO_LARGE");
  }
}

export async function validateMediaFile(purposeInput: unknown, metadataInput: unknown, input: unknown): Promise<ValidatedMediaFile> {
  const purpose = mediaPurposeSchema.safeParse(purposeInput);
  const metadata = mediaDeclaredFileMetadataSchema.safeParse(metadataInput);
  if (!purpose.success || !metadata.success || !Buffer.isBuffer(input) || input.length === 0) {
    throw new CommunityError("INVALID_REQUEST_BODY");
  }
  const declared=metadata.data.declaredMimeType;
  if(declared.startsWith("video/")){
    if(purpose.data!=="POST"||!videoUploadEnabled()||!["video/mp4","video/webm"].includes(declared))throw new CommunityError("UNSUPPORTED_MEDIA_TYPE");
    const {canonicalVideo}=await import("./media-video.validator.js");
    const result=await canonicalVideo(input,declared);
    return Object.freeze({purpose:purpose.data,originalName:metadata.data.originalName,mimeType:"video/mp4" as const,fileSize:BigInt(result.bytes.length),width:result.width,height:result.height,bytes:result.bytes});
  }
  const limits = getMediaFileLimits(purpose.data);
  if (input.length > limits.maxBytes) throw new CommunityError("PAYLOAD_TOO_LARGE");
  if (activeDecodes >= MEDIA_UPLOAD_LIMITS.MAX_ACTIVE_DECODES) throw new CommunityError("RATE_LIMIT_EXCEEDED");

  activeDecodes += 1;
  try {
    // Snapshot once to prevent mutation of the original across asynchronous work.
    const source = Buffer.from(input);
    const mime = detectMediaImageMimeType(source);
    if (metadata.data.declaredMimeType !== mime) throw new CommunityError("UNSUPPORTED_MEDIA_TYPE");
    requireMediaImageStructure(source, mime);
    const image = sharp(source, { failOn: "warning", limitInputPixels: limits.maxPixels, limitInputChannels: 4, pages: 1 });
    image.timeout({ seconds: MEDIA_UPLOAD_LIMITS.DECODE_TIMEOUT_SECONDS });
    const expectedFormat = mime === "image/jpeg" ? "jpeg" : "png";
    const info = await image.metadata();
    if (info.format !== expectedFormat || (info.pages !== undefined && info.pages !== 1)) {
      throw new CommunityError("UNSUPPORTED_MEDIA_TYPE");
    }
    requireDimensions(info.width, info.height, limits);

    // Decode pixels, honor EXIF orientation, emit fresh JPEG/PNG. Do not call
    // keepMetadata/withMetadata. The original byte stream is never returned.
    const pipeline = image.autoOrient().toColourspace("srgb");
    const encoder = mime === "image/jpeg"
      ? pipeline.jpeg({ quality: 85, progressive: false })
      : pipeline.png({ compressionLevel: 6, palette: false });
    const result = await encoder.toBuffer({ resolveWithObject: true });
    if (result.info.format !== expectedFormat || result.data.length === 0 || result.info.size !== result.data.length) {
      throw new CommunityError("INVALID_REQUEST_BODY");
    }
    requireDimensions(result.info.width, result.info.height, limits);
    if (result.data.length > limits.maxBytes) throw new CommunityError("PAYLOAD_TOO_LARGE");
    return Object.freeze({ purpose: purpose.data, originalName: metadata.data.originalName,
      mimeType: mime, fileSize: BigInt(result.data.length), width: result.info.width,
      height: result.info.height, bytes: result.data });
  } catch (error) {
    if (error instanceof CommunityError) throw error;
    // Native parse/decode errors are deliberately generic. Infrastructure
    // health/decoder availability must be checked separately before activation.
    throw new CommunityError("INVALID_REQUEST_BODY");
  } finally {
    activeDecodes -= 1;
  }
}
