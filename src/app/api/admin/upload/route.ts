import { randomUUID } from "node:crypto";
import { MAX_UPLOAD_BYTES, saveUpload } from "@/lib/upload-storage";
import { NextRequest, NextResponse } from "next/server";
import { isAdminAuthenticated } from "@/lib/auth";

export const dynamic = "force-dynamic";

const typeToExtension: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif"
};

export async function POST(request: NextRequest) {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  }

  const data = await request.formData();
  const file = data.get("file");

  if (!(file instanceof File)) {
    return NextResponse.json({ message: "File is required" }, { status: 400 });
  }

  if (file.size > MAX_UPLOAD_BYTES) {
    return NextResponse.json({ message: "Photos must be 20 MB or smaller" }, { status: 413 });
  }

  const extension = typeToExtension[file.type];
  if (!extension) {
    return NextResponse.json({ message: "Only image uploads are allowed" }, { status: 400 });
  }

  const fileName = `art_${Date.now()}_${randomUUID().slice(0, 6)}.${extension}`;
  const bytes = Buffer.from(await file.arrayBuffer());

  try {
    await saveUpload(fileName, bytes, file.type);
  } catch {
    return NextResponse.json({ message: "Photo storage unavailable; please retry" }, { status: 503 });
  }

  return NextResponse.json({ path: `/uploads/${fileName}` });
}
