import fs from "node:fs/promises";
import path from "node:path";
import { GetObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";

export const MAX_UPLOAD_BYTES = 20 * 1024 * 1024;

export function validUploadName(name: string): boolean {
  return name === path.basename(name) && !name.startsWith(".") &&
    !/[\\\x00-\x1f]/.test(name) && /\.(jpe?g|png|webp|gif)$/i.test(name);
}

function uploadsDir(): string {
  return process.env.PORTFOLIO_UPLOADS_PATH || path.resolve(process.cwd(), "public", "uploads");
}

async function garage() {
  const mode = process.env.PORTFOLIO_STORAGE || "local";
  if (mode === "local") return null;
  if (mode !== "garage") throw new Error("Invalid photo storage mode");
  const file = process.env.GARAGE_CONFIG_FILE;
  if (!file) throw new Error("Garage configuration file is required");
  const config = JSON.parse(await fs.readFile(file, "utf8"));
  for (const key of ["endpoint", "region", "bucket", "accessKeyId", "secretAccessKey"]) {
    if (typeof config[key] !== "string" || !config[key]) throw new Error("Incomplete Garage configuration");
  }
  return {
    bucket: config.bucket as string,
    client: new S3Client({
      endpoint: config.endpoint, region: config.region, forcePathStyle: true,
      credentials: { accessKeyId: config.accessKeyId, secretAccessKey: config.secretAccessKey },
      requestChecksumCalculation: "WHEN_REQUIRED", responseChecksumValidation: "WHEN_REQUIRED",
      requestHandler: { connectionTimeout: 5000, requestTimeout: 15000 },
      maxAttempts: 2
    })
  };
}

export async function saveUpload(name: string, bytes: Buffer, contentType: string): Promise<void> {
  if (!validUploadName(name)) throw new Error("Invalid photo filename");
  if (bytes.length > MAX_UPLOAD_BYTES) throw new Error("Photo exceeds size limit");
  const storage = await garage();
  if (storage) {
    try {
      await storage.client.send(new PutObjectCommand({
        Bucket: storage.bucket, Key: `uploads/${name}`, Body: bytes, ContentType: contentType,
        CacheControl: "public, max-age=31536000, immutable"
      }));
    } finally { storage.client.destroy(); }
    return;
  }
  await fs.mkdir(uploadsDir(), { recursive: true });
  await fs.writeFile(path.join(uploadsDir(), name), bytes);
}

export async function readUpload(name: string): Promise<Buffer | null> {
  if (!validUploadName(name)) return null;
  const storage = await garage();
  if (storage) {
    try {
      const object = await storage.client.send(new GetObjectCommand({ Bucket: storage.bucket, Key: `uploads/${name}` }));
      if (!object.Body) throw new Error("Empty Garage response");
      return Buffer.from(await object.Body.transformToByteArray());
    } catch (error) {
      // Only absent objects fall back to legacy files; authentication/outage errors must surface.
      if (!(error instanceof Error) || error.name !== "NoSuchKey") throw error;
    } finally { storage.client.destroy(); }
  }
  try { return await fs.readFile(path.join(uploadsDir(), name)); }
  catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return null;
    throw error;
  }
}
