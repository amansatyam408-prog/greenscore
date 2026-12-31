import { NextResponse, type NextRequest } from "next/server";
import { PATH_HEADER } from "@/lib/redirect";
import { createContentSecurityPolicy } from "@/lib/security-headers";

export function proxy(request: NextRequest) {
  const headers = new Headers(request.headers);
  // Tells pages their own address, so a shared link still works after signing in.
  headers.set(PATH_HEADER, request.nextUrl.pathname + request.nextUrl.search);

  // The development server needs `eval` and is shown inside a preview frame.
  if (process.env.NODE_ENV === "development") return NextResponse.next({ request: { headers } });

  const policy = createContentSecurityPolicy(btoa(crypto.randomUUID()));
  // Next.js reads the nonce from here and adds it to its own scripts.
  headers.set("Content-Security-Policy", policy);
  const response = NextResponse.next({ request: { headers } });
  response.headers.set("Content-Security-Policy", policy);
  return response;
}

export const config = { matcher: "/((?!api/|_next/|icon.svg|favicon.ico|robots.txt).*)" };
