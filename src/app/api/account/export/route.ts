import { todayInIndia } from "@/lib/dates";
import { getCurrentUser } from "@/lib/session";
import { getAccountExport } from "@/server/account/export";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return new Response("Not found", { status: 404 });

  return new Response(JSON.stringify(await getAccountExport(user.id), null, 2), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="greenscore-${todayInIndia()}.json"`,
      "Cache-Control": "no-store",
    },
  });
}
