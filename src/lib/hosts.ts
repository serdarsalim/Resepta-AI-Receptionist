// The three hostnames this one deployment answers on, and the only place they
// are spelled out.
//
// One Vercel project serves all three. Which one a request arrived on decides
// what the proxy rewrites (src/proxy.ts), which sitemap gets built
// (src/app/sitemap.ts) and which origin robots.txt advertises
// (src/app/robots.ts). Those three files each used to carry their own copy of
// this table in a slightly different shape, which meant renaming a domain was
// three edits with no error if you missed one — robots.txt would just keep
// pointing crawlers at a sitemap that no longer existed.

export const APEX_HOST = "get.autotakt.dev";
export const DEMO_HOST = "try.autotakt.dev";

export const APEX_ORIGIN = `https://${APEX_HOST}`;
export const DEMO_ORIGIN = `https://${DEMO_HOST}`;
// The help center is a page of the app, not a host of its own: docs. and
// help.autotakt.dev belong to Nudge's help (2026-12-06).
export const DOCS_ORIGIN = `${APEX_ORIGIN}/help`;
// The company site, where "Start now" sends people in and sign-out sends
// them back.
export const MARKETING_ORIGIN = "https://autotakt.dev";

// The Host header carries the port in local development and nothing useful
// anywhere else, so it is cut before comparison.
export function hostFromHeader(value: string | null | undefined): string | null {
  return value?.split(":")[0] ?? null;
}

// Anything unrecognised is the apex: preview deployments, localhost, and a
// spoofed Host header all land here. Falling back rather than echoing the
// request's own host is deliberate — it means no request can talk this
// deployment into advertising a domain we do not own.
export function originForHost(host: string | null): string {
  if (host === DEMO_HOST) return DEMO_ORIGIN;
  return APEX_ORIGIN;
}

// Where signing out lands, and it is deliberately NOT a route in this app.
// Since the split (2026-08-24) this deployment is app.resepta.xyz and every
// page of it is behind auth, so a sign-out that stayed here bounced off
// /signin — the product asking you to come back in at the exact moment you
// said you were leaving. The marketing site is the door you came through, so
// it is the door you leave by.
//
// A demo visitor goes back to the demo instead. They never had an account to
// sign out OF; the anonymous session is the whole visit, and dropping them on
// a pricing page is a strange way to end a look around. demo.resepta.xyz/
// serves the demo's own entry to anyone signed out (src/proxy.ts).
export function signOutDestination(host: string | null): string {
  if (host === DEMO_HOST) return DEMO_ORIGIN;
  return MARKETING_ORIGIN;
}
