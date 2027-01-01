// Any address works here: it only gives the URL parser something to resolve against.
const HERE = "http://this-site.invalid";

/** Only allow same-site, path-only redirects after sign-in. */
export function safeNextPath(value: string | null | undefined, fallback: string) {
  if (!value || !value.startsWith("/") || value.includes("\\")) return fallback;
  let url: URL;
  try {
    url = new URL(value, HERE);
  } catch {
    return fallback;
  }
  // Read it the way a browser will: "/<tab>/other.site" and "/.//other.site"
  // both turn into an address on another site.
  const path = url.pathname + url.search + url.hash;
  return url.origin === HERE && !path.startsWith("//") ? path : fallback;
}

/**
 * Sends the browser to another page of this site, by path alone. Behind a
 * host's front server `request.nextUrl.origin` is the address the app listens
 * on (https://0.0.0.0:3000 at Liara), which no visitor can open. The browser
 * completes a bare path with the address it is really on.
 */
export function redirectToPath(path: string, status: 303 | 307 = 307) {
  return new Response(null, { status, headers: { Location: path } });
}
