import { corsHeaders, extractTarget } from "./proxy";

// The Worker has no shared request state. Each action observes one independent input.
let result:
  | { kind: "git"; expected: string; target: string | null }
  | { kind: "invalid"; input: string; target: string | null }
  | { kind: "preflight"; requested: string | null; headers: ReturnType<typeof corsHeaders> }
  | null = null;

export function git(
  scheme: "" | "http://" | "https://" | "HTTP://" | "hTtPs://",
  host: "git.test" | "forge:8080" | "[::1]:8443",
  path: "/r.git/info/refs?service=git-upload-pack" | "/a%20b/r.git/git-upload-pack",
) {
  if (result) return;
  result = {
    kind: "git",
    expected: (scheme || "https://") + host + path,
    target: extractTarget("https://proxy.test/" + scheme + host + path),
  };
}

export function invalid(
  input:
    | ""
    | "https://"
    | "http://"
    | "https:///r.git"
    | "http:/r.git"
    | "git://git.test/r.git"
    | "ssh://git.test/r.git",
) {
  if (result) return;
  result = { kind: "invalid", input, target: extractTarget("https://proxy.test/" + input) };
}

export function preflight(requested: null | "authorization" | "git-protocol, x-git-client") {
  if (result) return;
  result = { kind: "preflight", requested, headers: corsHeaders(requested) };
}

export const preservesGitTarget = () => result?.kind !== "git" || result.target === result.expected;
export const rejectsInvalidTarget = () => result?.kind !== "invalid" || result.target === null;

export function advertisesGitMethods() {
  if (result?.kind !== "preflight") return true;
  const methods = result.headers["access-control-allow-methods"].split(/\s*,\s*/);
  return ["GET", "HEAD", "POST", "OPTIONS"].every((method) => methods.includes(method));
}

export function allowsGitHeaders() {
  if (result?.kind !== "preflight") return true;
  return (
    result.headers["access-control-allow-origin"] === "*" &&
    result.headers["access-control-expose-headers"] === "*" &&
    result.headers["access-control-allow-headers"] ===
      (result.requested ?? "content-type, authorization, git-protocol")
  );
}
