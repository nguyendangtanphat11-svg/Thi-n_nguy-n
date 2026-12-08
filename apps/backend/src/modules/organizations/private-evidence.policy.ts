import { createHash } from 'node:crypto';
export const MAX_EVIDENCE_BYTES=16384;
export const MAX_EVIDENCE_DOCUMENTS=5;
export const EVIDENCE_PROVIDER='ORG_PRIVATE_LOCAL';
export const EVIDENCE_TYPES=['PUBLIC_CHARTER','PUBLIC_ACTIVITY_REPORT','ORGANIZATION_REGISTRATION'] as const;
export type EvidenceType=typeof EVIDENCE_TYPES[number];
export function validEvidenceType(value:string):value is EvidenceType {
  return EVIDENCE_TYPES.some(x=>x===value);
}
export function validEvidenceKey(key:string):boolean {
  return /^[0-9a-f]{32}\.txt$/.test(key);
}
export function evidenceBytes(text:string):Buffer {
  const bytes=Buffer.from(text,'utf8');
  if(!text.trim()||bytes.length>MAX_EVIDENCE_BYTES||/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f\ufffd]/u.test(text)) throw new Error('INVALID_EVIDENCE');
  return bytes;
}
export function sha256(bytes:Buffer|string):string {return createHash('sha256').update(bytes).digest('hex');}
export interface EvidenceSnapshotItem { id:string; documentType:string; digest:string; }
export function evidenceSnapshot(organizationId:string,verificationId:string,version:string,items:readonly EvidenceSnapshotItem[]):string {
  if(!items.length||items.length>MAX_EVIDENCE_DOCUMENTS||new Set(items.map(x=>x.id)).size!==items.length||items.some(x=>!validEvidenceType(x.documentType)||!/^\d+$/.test(x.id)||!/^[0-9a-f]{64}$/.test(x.digest))) throw new Error('INVALID_SNAPSHOT');
  return sha256(JSON.stringify([organizationId,verificationId,version,[...items].sort((a,b)=>a.id.localeCompare(b.id)).map(x=>[x.id,x.documentType,x.digest])]));
}


export function evidenceProvider(): string {
  return process.env.NODE_ENV === "production"
    ? "ORG_PRIVATE_R2"
    : EVIDENCE_PROVIDER;
}
