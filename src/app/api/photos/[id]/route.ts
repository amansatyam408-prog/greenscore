import { z } from "zod";
import type { Role } from "@/lib/roles";
import { getCurrentUser } from "@/lib/session";
import { readPhotoFile } from "@/server/evidence/storage";
import { getPhotoForViewer } from "@/server/queries/actions";

const notFound = () => new Response("Not found", { status: 404 });

export async function GET(request: Request, { params }: RouteContext<"/api/photos/[id]">) {
  const user = await getCurrentUser();
  const id = z.uuid().safeParse((await params).id);
  if (!user || !id.success) return notFound();

  const photo = await getPhotoForViewer(id.data, { id: user.id, role: user.role as Role });
  if (!photo) return notFound();

  const size = new URL(request.url).searchParams.get("size") === "thumbnail" ? "thumbnail" : "full";
  const file = await readPhotoFile(photo.storageKey, size);
  if (!file) return notFound();

  return new Response(file, {
    headers: {
      "Content-Type": "image/webp",
      // `private` keeps shared caches from storing a photo that needs permission.
      "Cache-Control": "private, max-age=3600",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
