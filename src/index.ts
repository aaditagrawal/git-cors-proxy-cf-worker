import { corsHeaders, extractTarget } from "./proxy";

export default {
  async fetch(request: Request): Promise<Response> {
    if (request.method === "OPTIONS") {
      return new Response(null, {
        status: 204,
        headers: corsHeaders(request.headers.get("access-control-request-headers")),
      });
    }

    const target = extractTarget(request.url);
    if (!target) {
      return new Response("Usage: /<target-url>", {
        status: 400,
        headers: corsHeaders(),
      });
    }

    try {
      new URL(target);
    } catch {
      return new Response("Invalid target URL", {
        status: 400,
        headers: corsHeaders(),
      });
    }

    const proxyHeaders = new Headers(request.headers);
    proxyHeaders.delete("host");
    proxyHeaders.delete("origin");
    proxyHeaders.delete("referer");

    let resp: Response;
    try {
      resp = await fetch(target, {
        method: request.method,
        headers: proxyHeaders,
        body: request.method !== "GET" && request.method !== "HEAD" ? request.body : undefined,
        redirect: "follow",
      });
    } catch {
      return new Response("Upstream request failed", {
        status: 502,
        headers: corsHeaders(),
      });
    }

    const responseHeaders = new Headers(resp.headers);
    for (const [k, v] of Object.entries(corsHeaders())) {
      responseHeaders.set(k, v);
    }

    return new Response(resp.body, {
      status: resp.status,
      headers: responseHeaders,
    });
  },
} satisfies ExportedHandler;
