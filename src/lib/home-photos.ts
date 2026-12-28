import type { ArtworkItem } from "./types";

export type HomePhoto = { projectId: string; image: string };

export function uniqueImages(item?: ArtworkItem) {
  if (!item) return [];
  const images = [item.hero_image, item.thumbnail, ...item.media, ...item.detail_images, item.home_image];
  return Array.from(new Set(images.filter(Boolean)));
}

export function validPhoto(photo: HomePhoto, items: ArtworkItem[]) {
  const project = items.find((item) => item.active && item.id === photo?.projectId);
  return !!project && uniqueImages(project).includes(photo.image);
}

export function defaultPhotos(items: ArtworkItem[]) {
  const selected: HomePhoto[] = [];
  const seen = new Set<string>();
  function add(item: ArtworkItem, image: string) {
    const key = image?.replace(/^\//, "");
    if (!key || seen.has(key) || selected.length >= 6) return;
    selected.push({ projectId: item.id, image });
    seen.add(key);
  }

  const featured = items.filter((item) => item.active && item.show_on_home)
    .sort((a, b) => a.home_order - b.home_order);
  for (const item of featured) add(item, item.home_image || uniqueImages(item)[0]);

  const projects = items.filter((item) => item.active && (item.show_in_portfolio || item.show_on_home));
  for (const item of projects) {
    if (!item.show_on_home) add(item, uniqueImages(item)[0]);
  }
  for (const item of projects) {
    for (const image of uniqueImages(item)) add(item, image);
  }
  return selected;
}
