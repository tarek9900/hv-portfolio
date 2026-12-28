import { NextRequest, NextResponse } from "next/server";
import { isAdminAuthenticated } from "@/lib/auth";
import { readPortfolioItems, readHomePhotos, writeHomePhotos } from "@/lib/portfolio-store";
import { validPhoto, type HomePhoto } from "@/lib/home-photos";

export async function GET() {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  }
  const items = (await readPortfolioItems()).filter((item) => item.active);
  return NextResponse.json({ items, photos: await readHomePhotos(items) });
}

export async function PUT(request: NextRequest) {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  const photos: HomePhoto[] = Array.isArray(body) ? body : [body?.first, body?.second];
  const items = await readPortfolioItems();
  if (!photos.every((photo) => validPhoto(photo, items))) {
    return NextResponse.json({ message: "Choose a photo from a published project for each slot." }, { status: 400 });
  }
  await writeHomePhotos(photos.map(({ projectId, image }) => ({ projectId, image })));
  return NextResponse.json({ ok: true });
}
