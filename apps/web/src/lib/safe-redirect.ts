/** Returns `target` only if it is a path on this site; anything else could send a user to a fake page. */
export function safeInternalPath(target: string | null): string | null {
  if (!target?.startsWith('/')) return null;
  try {
    const url = new URL(target, window.location.origin);
    return url.origin === window.location.origin ? url.pathname + url.search + url.hash : null;
  } catch {
    return null;
  }
}
