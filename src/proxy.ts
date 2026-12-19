import { NextResponse, type NextRequest } from "next/server";
import { verifySessionToken } from "@/lib/session-edge";
import { isPublicPath } from "@/lib/public-paths";

/**
 * Edge gate on the authenticated area. Named `proxy` and living in proxy.ts,
 * which is the Next 16 convention that replaced `middleware`.
 *
 * This is a redirect for convenience, not the security boundary: every page and
 * server action independently calls requireUser, so a bypass here still cannot
 * read another user's data.
 */
export default async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (isPublicPath(pathname)) {
    return NextResponse.next();
  }

  const token = request.cookies.get("satos_session")?.value;
  const session = token ? await verifySessionToken(token) : null;

  if (!session) {
    // An API caller wants a status code, not the login page's HTML.
    if (pathname.startsWith("/api/")) {
      return NextResponse.json({ error: "Sign in first." }, { status: 401 });
    }
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.search = "";
    url.searchParams.set("next", pathname + request.nextUrl.search);
    return NextResponse.redirect(url);
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    /*
     * Everything except Next internals and static assets.
     */
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
};
