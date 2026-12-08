// Run inside the deployed website container; never prints storage credentials.
import fs from 'node:fs/promises';
import path from 'node:path';
import { createHash, randomUUID } from 'node:crypto';
import { S3Client, PutObjectCommand, GetObjectCommand, DeleteObjectCommand } from '@aws-sdk/client-s3';

const config = JSON.parse(await fs.readFile(process.env.GARAGE_CONFIG_FILE || '/data/.garage-storage.json', 'utf8'));
const client = new S3Client({ endpoint: config.endpoint, region: config.region,
  forcePathStyle: true, credentials: { accessKeyId: config.accessKeyId, secretAccessKey: config.secretAccessKey },
  requestChecksumCalculation: 'WHEN_REQUIRED', responseChecksumValidation: 'WHEN_REQUIRED', maxAttempts: 2 });
const bucket = config.bucket;
const hash = data => createHash('sha256').update(data).digest('hex');
async function read(key) {
  const object = await client.send(new GetObjectCommand({ Bucket: bucket, Key: key }));
  return Buffer.from(await object.Body.transformToByteArray());
}
try {
  if (process.argv[2] === 'migrate') {
    const dir = process.env.PORTFOLIO_UPLOADS_PATH || '/data/uploads';
    const types = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', gif: 'image/gif' };
    let copied = 0, existing = 0;
    for (const entry of await fs.readdir(dir, { withFileTypes: true })) {
      const ext = entry.name.split('.').pop().toLowerCase();
      if (!entry.isFile() || entry.name.startsWith('.') || !types[ext]) continue;
      const bytes = await fs.readFile(path.join(dir, entry.name));
      const key = `uploads/${entry.name}`;
      try {
        if (hash(await read(key)) !== hash(bytes)) throw new Error('Existing Garage object differs; refusing overwrite');
        existing++;
        continue;
      } catch (error) { if (error.name !== 'NoSuchKey') throw error; }
      await client.send(new PutObjectCommand({ Bucket: bucket, Key: key, Body: bytes,
        ContentType: types[ext], CacheControl: 'public, max-age=31536000, immutable' }));
      if (hash(await read(key)) !== hash(bytes)) throw new Error('Migration verification failed');
      copied++;
    }
    console.log(`Garage migration verified: ${copied} copied, ${existing} already present; local originals retained.`);
  } else if (process.argv[2] === 'check') {
    const key = `healthchecks/${randomUUID()}`;
    const bytes = Buffer.from(randomUUID());
    try {
      await client.send(new PutObjectCommand({ Bucket: bucket, Key: key, Body: bytes }));
      if (hash(await read(key)) !== hash(bytes)) throw new Error('Storage round-trip failed');
      console.log('Garage authenticated write/read and checksum verified.');
    } finally { await client.send(new DeleteObjectCommand({ Bucket: bucket, Key: key })); }
  } else { throw new Error('Expected migrate or check'); }
} catch {
  console.error('Garage operation failed; check private storage configuration and connectivity.');
  process.exitCode = 1;
} finally { client.destroy(); }
