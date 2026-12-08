export const MAX_MESSENGER_FILE=20*1024*1024;
export const MESSENGER_MEDIA_PROVIDER='MESSENGER_LOCAL';
export const mediaMime=['image/jpeg','image/png','video/mp4','application/pdf'] as const;
export type MessengerMime=typeof mediaMime[number];
export function isMessengerMime(v:unknown):v is MessengerMime{return typeof v==='string'&&(mediaMime as readonly string[]).includes(v);}
export function validMessengerKey(v:unknown):v is string{return typeof v==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\.[0-9a-f]{64}(?![\s\S])/u.test(v);}
export function validMediaName(v:unknown):v is string{return typeof v==='string'&&v.length>0&&[...v].length<=255&&v.trim()===v&&v!=='.'&&v!=='..'&&!/[\x00-\x1f\x7f-\x9f/\\\u202a-\u202e\u2066-\u2069\uD800-\uDFFF]/u.test(v);}
