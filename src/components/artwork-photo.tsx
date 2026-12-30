import { getImageProps } from "next/image";

type ArtworkPhotoProps = {
  src: string;
  alt: string;
  sizes?: string;
  className?: string;
  loading?: "eager" | "lazy";
};

export function ArtworkPhoto({
  src, alt, sizes = "200px", className, loading = "lazy"
}: ArtworkPhotoProps) {
  // Keep the gallery's natural image dimensions and let the browser choose a cached variant.
  const localPhoto = /^\/(uploads|images)\/.*\.(jpe?g|png|webp)$/i.test(src);
  const props = localPhoto
    ? getImageProps({ src, alt, sizes, fill: true, quality: 82 }).props
    : { src, srcSet: undefined, sizes: undefined };

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      className={className}
      alt={alt}
      loading={loading}
      decoding="async"
      sizes={props.sizes}
      srcSet={props.srcSet}
      src={props.src}
    />
  );
}
