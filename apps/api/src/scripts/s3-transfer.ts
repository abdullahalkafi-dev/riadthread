import { GetObjectCommand, ListObjectsV2Command, PutObjectCommand, S3Client, type _Object } from '@aws-sdk/client-s3';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { env } from '../config/env';
import { storage } from '../lib/storage';

/**
 * Copies every photo between two storage servers by way of a folder:
 *   export <dir>   reads both buckets of the storage in the environment into <dir>
 *   import <dir>   writes <dir> into the storage in the environment (creating buckets first)
 * Keys and content types are kept, so database records keep pointing at the right files.
 */
const s3 = new S3Client({
  endpoint: env.S3_ENDPOINT,
  region: env.S3_REGION,
  forcePathStyle: true,
  credentials: { accessKeyId: env.S3_ACCESS_KEY, secretAccessKey: env.S3_SECRET_KEY },
  requestChecksumCalculation: 'WHEN_REQUIRED',
  responseChecksumValidation: 'WHEN_REQUIRED',
});
const buckets = [env.S3_BUCKET_PRIVATE, env.S3_BUCKET_PUBLIC];
type Entry = { bucket: string; key: string; contentType: string; cacheControl?: string };

async function listAll(bucket: string): Promise<_Object[]> {
  const out: _Object[] = [];
  let token: string | undefined;
  do {
    const page = await s3.send(new ListObjectsV2Command({ Bucket: bucket, ContinuationToken: token }));
    out.push(...(page.Contents ?? []));
    token = page.NextContinuationToken;
  } while (token);
  return out;
}

async function exportAll(dir: string) {
  const manifest: Entry[] = [];
  for (const bucket of buckets) {
    for (const obj of await listAll(bucket)) {
      const key = obj.Key!;
      const res = await s3.send(new GetObjectCommand({ Bucket: bucket, Key: key }));
      const file = join(dir, bucket, key);
      await mkdir(dirname(file), { recursive: true });
      await writeFile(file, Buffer.from(await res.Body!.transformToByteArray()));
      manifest.push({ bucket, key, contentType: res.ContentType ?? 'application/octet-stream', cacheControl: res.CacheControl });
    }
  }
  await writeFile(join(dir, 'manifest.json'), JSON.stringify(manifest, null, 1));
  console.log(`Exported ${manifest.length} files to ${dir}`);
}

async function importAll(dir: string) {
  await storage.ensureBuckets();
  const manifest = JSON.parse(await readFile(join(dir, 'manifest.json'), 'utf8')) as Entry[];
  let n = 0;
  for (const e of manifest) {
    await s3.send(
      new PutObjectCommand({
        Bucket: e.bucket,
        Key: e.key,
        Body: await readFile(join(dir, e.bucket, e.key)),
        ContentType: e.contentType,
        ...(e.cacheControl ? { CacheControl: e.cacheControl } : {}),
      }),
    );
    n++;
  }
  console.log(`Imported ${n} files from ${dir}`);
  for (const bucket of buckets) console.log(`  ${bucket}: ${(await listAll(bucket)).length} files now stored`);
}

const [mode, dir] = process.argv.slice(2);
if (!dir || (mode !== 'export' && mode !== 'import')) {
  console.error('Usage: s3-transfer.ts export|import <dir>');
  process.exit(1);
}
(mode === 'export' ? exportAll(dir) : importAll(dir)).then(
  () => process.exit(0),
  (err) => {
    console.error(err);
    process.exit(1);
  },
);
