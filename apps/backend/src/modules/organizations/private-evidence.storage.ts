import {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
} from "@aws-sdk/client-s3";

import {
  organizationEvidenceEnabled,
} from "./organization-http.config.js";

import { randomBytes } from 'node:crypto';
import { constants } from 'node:fs';
import { open, realpath, lstat } from 'node:fs/promises';
import { isAbsolute, relative, resolve, sep } from 'node:path';
import { MAX_EVIDENCE_BYTES, validEvidenceKey, evidenceBytes, sha256 } from './private-evidence.policy.js';
function inside(a:string,b:string){const r=relative(a,b);return r===''||(!r.startsWith('..'+sep)&&r!=='..'&&!isAbsolute(r));}
async function rootPath(){
  const raw=process.env.ORGANIZATION_EVIDENCE_ROOT;
  const media=process.env.STORAGE_LOCAL_ROOT;
  if(process.env.NODE_ENV!=='development'&&process.env.NODE_ENV!=='test') throw new Error('EVIDENCE_DISABLED');
  if(!raw||!media||!isAbsolute(raw)||!isAbsolute(media)) throw new Error('EVIDENCE_DISABLED');
  const root=await realpath(raw),shared=await realpath(media);
  if(inside(root,shared)||inside(shared,root)||inside(resolve(process.cwd()),root)) throw new Error('EVIDENCE_ROOT_UNSAFE');
  if(!(await lstat(raw)).isDirectory()||(await lstat(raw)).isSymbolicLink()) throw new Error('EVIDENCE_ROOT_UNSAFE');
  return root;
}
// The root must be created by the operator and writable only by the backend account.
export async function writePrivateEvidence(text:string){
  if (process.env.NODE_ENV === "production") {
    return writeR2Evidence(text);
  }
  const bytes=evidenceBytes(text),root=await rootPath(),key=randomBytes(16).toString('hex')+'.txt';
  const fd=await open(resolve(root,key),'wx',0o600);
  try{await fd.writeFile(bytes);await fd.sync();}finally{await fd.close();}
  return {key,size:BigInt(bytes.length)};
}
export async function readPrivateEvidence(key:string,expectedSize:bigint){
  if (process.env.NODE_ENV === "production") {
    return readR2Evidence(key, expectedSize);
  }
  if(!validEvidenceKey(key)||expectedSize<=0n||expectedSize>BigInt(MAX_EVIDENCE_BYTES)) throw new Error('INVALID_EVIDENCE');
  const root=await rootPath(),path=resolve(root,key),stat=await lstat(path);
  if(!stat.isFile()||stat.isSymbolicLink()||stat.nlink!==1||await realpath(path)!==path) throw new Error('INVALID_EVIDENCE');
  const fd=await open(path,constants.O_RDONLY|(constants.O_NOFOLLOW??0));
  try{
    const opened=await fd.stat();
    if(!opened.isFile()||opened.nlink!==1||opened.dev!==stat.dev||opened.ino!==stat.ino||BigInt(opened.size)!==expectedSize) throw new Error('INVALID_EVIDENCE');
    const buffer=Buffer.alloc(MAX_EVIDENCE_BYTES+1);
    let offset=0;while(offset<buffer.length){const {bytesRead}=await fd.read(buffer,offset,buffer.length-offset,offset);if(!bytesRead)break;offset+=bytesRead;}
    const bytes=buffer.subarray(0,offset);
    if(BigInt(bytes.length)!==expectedSize)throw new Error('INVALID_EVIDENCE');
    const content=new TextDecoder('utf-8',{fatal:true}).decode(bytes);evidenceBytes(content);
    return {content,digest:sha256(bytes)};
  }finally{await fd.close();}
}


// PROD-02.8D
// Private institutional evidence uses a separate object namespace.
// Do not expose these keys through community media routes.

function evidenceClient(write: boolean) {

  const account = process.env.R2_ACCOUNT_ID;
  const bucket = process.env.R2_BUCKET_NAME;

  const accessKeyId = write
    ? process.env.R2_WRITE_ACCESS_KEY_ID
    : process.env.R2_ACCESS_KEY_ID;

  const secretAccessKey = write
    ? process.env.R2_WRITE_SECRET_ACCESS_KEY
    : process.env.R2_SECRET_ACCESS_KEY;

  if (
    !account ||
    !/^[a-f0-9]{32}$/i.test(account) ||
    !bucket ||
    !accessKeyId ||
    !secretAccessKey
  ) {
    throw new Error("EVIDENCE_STORAGE_UNAVAILABLE");
  }

  const client = new S3Client({
    region: "auto",
    endpoint: `https://${account}.r2.cloudflarestorage.com`,
    credentials: { accessKeyId, secretAccessKey },
    forcePathStyle: true,
    maxAttempts: 1,
  });

  return { client, bucket };
}

function objectKey(key: string): string {

  if (!validEvidenceKey(key)) {
    throw new Error("INVALID_EVIDENCE");
  }

  return `private/organization-evidence/${key}`;
}

async function writeR2Evidence(text: string) {

  if (!organizationEvidenceEnabled(process.env, "submission")) {
    throw new Error("EVIDENCE_DISABLED");
  }

  const bytes = evidenceBytes(text);
  const key = randomBytes(16).toString("hex") + ".txt";
  const { client, bucket } = evidenceClient(true);

  try {

    await client.send(
      new PutObjectCommand({
        Bucket: bucket,
        Key: objectKey(key),
        Body: bytes,
        ContentType: "text/plain; charset=utf-8",
        CacheControl: "private, no-store",
        Metadata: { sha256: sha256(bytes) },
        IfNoneMatch: "*",
      }),
      { abortSignal: AbortSignal.timeout(3500) }
    );

    return {
      key,
      size: BigInt(bytes.length),
    };

  } finally {
    client.destroy();
  }
}

async function readR2Evidence(
  key: string,
  expectedSize: bigint
) {

  if (
    !organizationEvidenceEnabled(process.env, "inspection") ||
    !validEvidenceKey(key) ||
    expectedSize <= 0n ||
    expectedSize > BigInt(MAX_EVIDENCE_BYTES)
  ) {
    throw new Error("INVALID_EVIDENCE");
  }

  const { client, bucket } = evidenceClient(false);
  const signal = AbortSignal.timeout(3500);

  try {

    const response = await client.send(
      new GetObjectCommand({
        Bucket: bucket,
        Key: objectKey(key),
      }),
      { abortSignal: signal }
    );

    if (
      !response.Body ||
      response.ContentLength !== Number(expectedSize)
    ) {
      throw new Error("INVALID_EVIDENCE");
    }

    const chunks: Buffer[] = [];
    let size = 0;

    for await (
      const chunk of response.Body as AsyncIterable<Uint8Array>
    ) {

      signal.throwIfAborted();

      const bytes = Buffer.from(chunk);
      size += bytes.length;

      if (
        size > MAX_EVIDENCE_BYTES ||
        size > Number(expectedSize)
      ) {
        throw new Error("INVALID_EVIDENCE");
      }

      chunks.push(bytes);
    }

    const bytes = Buffer.concat(chunks);

    if (
      BigInt(bytes.length) !== expectedSize ||
      response.Metadata?.sha256 !== sha256(bytes)
    ) {
      throw new Error("INVALID_EVIDENCE");
    }

    const content = new TextDecoder(
      "utf-8",
      { fatal: true }
    ).decode(bytes);

    evidenceBytes(content);

    return {
      content,
      digest: sha256(bytes),
    };

  } finally {
    client.destroy();
  }
}
