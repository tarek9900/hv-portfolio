import { readUpload, validUploadName } from "@/lib/upload-storage";
import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

const mimeByExt: Record<string, string> = {
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  gif: "image/gif"
};

type Context = {
  params: Promise<{ filename: string }>;
};

export async function GET(_: NextRequest, context: Context) {
  const { filename } = await context.params;
  if (!validUploadName(filename)) return NextResponse.json({ message: "Not found" }, { status: 404 });
  const extension = filename.split(".").pop()?.toLowerCase() || "";

  try {
    const content = await readUpload(filename);
    if (!content) return NextResponse.json({ message: "Not found" }, { status: 404 });
    return new NextResponse(new Uint8Array(content), {
      status: 200,
      headers: {
        "Content-Type": mimeByExt[extension] || "application/octet-stream",
        "Cache-Control": "public, max-age=31536000, immutable"
      }
    });
  } catch {
    return NextResponse.json({ message: "Photo storage unavailable" }, { status: 503 });
  }
}

