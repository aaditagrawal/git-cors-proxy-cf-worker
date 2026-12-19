export function extractTarget(workerUrl: string): string | null {
  const target = workerUrl.match(/^https?:\/\/[^/]+\/+([^/].*)$/i)?.[1];
  if (!target) return null;
  if (/^https?:\/\/[^/?#]/i.test(target)) return target;

  // Only default to HTTPS for isomorphic-git's host[:port] form. A broken
  // or unsupported scheme would otherwise become the upstream hostname.
  if (/^[a-z][a-z\d+.-]*:(?!\d)/i.test(target)) return null;
  return "https://" + target;
}

export function corsHeaders(requestedHeaders: string | null = null) {
  return {
    "access-control-allow-origin": "*",
    "access-control-allow-methods": "GET, HEAD, POST, OPTIONS",
    "access-control-allow-headers": requestedHeaders ?? "content-type, authorization, git-protocol",
    "access-control-expose-headers": "*",
  };
}
