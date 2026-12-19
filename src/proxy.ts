export function extractTarget(workerUrl: string): string | null {
  // isomorphic-git strips the protocol: /github.com/user/repo.git/...
  // but direct usage keeps it: /https://github.com/user/repo.git/...
  const withProto = workerUrl.match(/^https?:\/\/[^/]+(\/https?:\/\/.+)$/);
  if (withProto) return withProto[1].slice(1);

  const withoutProto = workerUrl.match(/^https?:\/\/[^/]+\/(.+)$/);
  if (withoutProto) return "https://" + withoutProto[1];

  return null;
}

export function corsHeaders(requestedHeaders: string | null = null) {
  return {
    "access-control-allow-origin": "*",
    "access-control-allow-methods": "GET, POST, OPTIONS",
    "access-control-allow-headers": requestedHeaders ?? "content-type, authorization, git-protocol",
    "access-control-expose-headers": "*",
  };
}
