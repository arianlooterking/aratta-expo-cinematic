/**
 * How the server waits for the database. Without a limit, a connection that
 * goes silent (a cut line, a paused project) holds every staff page for ten
 * seconds or more. Pages wait this long once, then answer at once for a few
 * seconds before trying again.
 */
export const PATIENCE_MS = 4000;
const QUIET_MS = 5000;

let quietUntil = 0;

export class DatabaseQuiet extends Error {
  constructor() {
    super("The database is not answering");
    this.name = "DatabaseQuiet";
  }
}

export function databaseIsQuiet(now = Date.now()) {
  return quietUntil > now;
}

/** For tests, and after a call that did get through. */
export function databaseAnswered() {
  quietUntil = 0;
}

/** fetch for server-side Supabase clients, with the limit above. */
export async function patientFetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  if (databaseIsQuiet()) throw new DatabaseQuiet();
  const limit = AbortSignal.timeout(PATIENCE_MS);
  try {
    const response = await fetch(input, { ...init, signal: init?.signal ? AbortSignal.any([init.signal, limit]) : limit });
    databaseAnswered();
    return response;
  } catch (error) {
    // Only silence counts: a refused connection fails fast on its own.
    if (limit.aborted) quietUntil = Date.now() + QUIET_MS;
    throw error;
  }
}

/**
 * The client library retries a session refresh for up to half a minute. This
 * gives up after the same limit, and says so.
 */
export async function withinPatience<T>(work: PromiseLike<T>, ms = PATIENCE_MS + 500): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      work,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => {
          quietUntil = Date.now() + QUIET_MS;
          reject(new DatabaseQuiet());
        }, ms);
      }),
    ]);
  } finally {
    clearTimeout(timer);
  }
}

/** True when a Supabase call failed because nothing answered, not because of what was asked. */
export function isUnreachable(error: unknown) {
  if (!error || typeof error !== "object") return false;
  const { name, status, message } = error as { name?: unknown; status?: unknown; message?: unknown };
  if (name === "DatabaseQuiet" || name === "AuthRetryableFetchError") return true;
  if (typeof status === "number" && status >= 500) return true;
  return typeof message === "string" && /fetch failed|failed to fetch|not answering|aborted|timed? ?out/i.test(message);
}
