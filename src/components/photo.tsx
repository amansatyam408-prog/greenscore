import type { PhotoSize } from "@/server/evidence/storage";

export const photoUrl = (id: string, size: PhotoSize = "full") => `/api/photos/${id}?size=${size}`;

export function Photo({
  id,
  size,
  alt,
  className,
}: {
  id: string;
  size: PhotoSize;
  alt: string;
  className?: string;
}) {
  return (
    // Photos need the viewer's session, which Next's image optimizer doesn't forward.
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={photoUrl(id, size)}
      alt={alt}
      loading={size === "thumbnail" ? "lazy" : "eager"}
      className={className}
    />
  );
}
