import { ArtworkPhoto } from "@/components/artwork-photo";
import { artworkDetailPath, readHomePhotos, readPortfolioItems, normalizeImagePath } from "@/lib/portfolio-store";
import { LegacyFooter, LegacyHeader, LegacySearchPanel } from "@/components/legacy-shell";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function HomePage() {
  const items = await readPortfolioItems();
  const photos = await readHomePhotos(items);
  const projects = new Map(items.map((item) => [item.id, item]));

  return (
    <div className="wrapper site-shell">
      <LegacyHeader />
      <LegacySearchPanel />

      <main className="site-main">
        <div className="homepage-gallery">
          {photos.map(({ projectId, image }, index) => {
            const project = projects.get(projectId);
            if (!project) return null;
            return (
              <a key={index} href={artworkDetailPath(project)}>
                <ArtworkPhoto
                  sizes={index === 0 || index % 3 === 2 ? "100vw" : "(max-width: 575px) 100vw, 50vw"}
                  src={normalizeImagePath(image)} alt={project.title} loading={index === 0 ? "eager" : "lazy"}
                />
              </a>
            );
          })}
        </div>
      </main>

      <LegacyFooter />
    </div>
  );
}
