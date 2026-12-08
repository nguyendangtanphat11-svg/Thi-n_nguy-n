// 11.4.4 — explicit deny-all boundary until a separately reviewed private
// attachment pipeline exists. No media lookup, storage access, URLs or routes.
export const MESSAGE_ATTACHMENT_POLICY = Object.freeze({
  enabled:false, upload:false, metadata:false, download:false, preview:false,
  link:false, unlink:false, moderatorDelivery:false,
} as const);
// All caller-supplied claims, roles, flags and identifiers are intentionally ignored.
export function canAccessPrivateMessageAttachment(_request:unknown):false {return false;}
export function requirePrivateMessageAttachmentAccess(_request:unknown):never {
  throw new Error('Message attachment unavailable');
}
