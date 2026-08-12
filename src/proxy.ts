import { NextResponse } from "next/server";
import { auth } from "@/auth";

/**
 * Next.js 16 renamed `middleware` → `proxy` (BLUEPRINT.md notes: this app was built
 * against Next.js 16, whose file-convention docs were read before writing this file).
 *
 * This is a UX-layer redirect only — every protected route also re-checks
 * authorization server-side (see src/lib/authz.ts). Never rely on this alone.
 *
 * Auth.js v5's `auth` export doubles as a middleware/proxy wrapper: it populates
 * `req.auth` with the session before invoking the handler below.
 */
export const proxy = auth((req) => {
  const { pathname } = req.nextUrl;

  const requiresAuth =
    pathname.startsWith("/dashboard") ||
    pathname === "/tournaments/new" ||
    /^\/tournaments\/[^/]+\/manage/.test(pathname);

  if (requiresAuth && !req.auth?.user) {
    const url = req.nextUrl.clone();
    url.pathname = "/login";
    url.searchParams.set("callbackUrl", pathname);
    return NextResponse.redirect(url);
  }

  return NextResponse.next();
});

export const config = {
  matcher: ["/dashboard/:path*", "/tournaments/new", "/tournaments/:slug/manage"],
};
