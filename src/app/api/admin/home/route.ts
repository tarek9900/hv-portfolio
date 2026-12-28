import { NextRequest, NextResponse } from "next/server";
import { isAdminAuthenticated } from "@/lib/auth";
import { readPortfolioItems, writePortfolioItems } from "@/lib/portfolio-store";

export async function PUT(request: NextRequest) {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  }

  const home = await request.json().catch(() => null);
  const slots = [home?.first, home?.second];
  const items = await readPortfolioItems();
  const valid = slots.every((slot) => {
    const item = items.find((entry) => entry.id === slot?.projectId);
    if (!item || typeof slot.image !== "string" || !slot.image) return false;
    return [item.hero_image, item.thumbnail, ...(item.media ?? []), ...item.detail_images].includes(slot.image);
  });
  if (!valid || slots[0].projectId === slots[1].projectId) {
    return NextResponse.json({ message: "Select photos from two different projects" }, { status: 400 });
  }

  for (const item of items) {
    const index = slots.findIndex((slot) => slot.projectId === item.id);
    item.show_on_home = index >= 0;
    item.home_order = index + 1;
    if (index >= 0) item.home_image = slots[index].image;
  }
  await writePortfolioItems(items);
  return NextResponse.json({ ok: true });
}
