import { afterEach, expect, spyOn, test } from "bun:test";
import worker from "./index";

afterEach(() => {
  fetchSpy?.mockRestore();
});

let fetchSpy;

test.each([
  ["HTTP://git.test", "http://git.test"],
  ["hTtPs://forge:8443", "https://forge:8443"],
  ["https://git.test", "https://git.test"],
  ["forge:8080", "https://forge:8080"],
  ["[::1]:8443", "https://[::1]:8443"],
])("routes %s to the requested Git server", async (input, expected) => {
  const path = "/a%20b/r.git/info/refs?service=git-upload-pack";
  fetchSpy = spyOn(globalThis, "fetch").mockResolvedValue(new Response("refs"));
  const response = await worker.fetch(new Request(`https://proxy.test/${input}${path}`));
  expect(fetchSpy).toHaveBeenCalledTimes(1);
  expect(new URL(fetchSpy.mock.calls[0][0]).href).toBe(expected + path);
  expect(await response.text()).toBe("refs");
});

test.each([
  "",
  "http://",
  "https://",
  "https:///r.git",
  "http:/r.git",
  "git://git.test/r.git",
  "ssh://git.test/r.git",
  "https://git.test:bad/r.git",
])("rejects /%s locally with a readable 400", async (input) => {
  fetchSpy = spyOn(globalThis, "fetch").mockResolvedValue(new Response(null));
  const response = await worker.fetch(new Request(`https://proxy.test/${input}`));
  expect(fetchSpy).not.toHaveBeenCalled();
  expect(response.status).toBe(400);
  expect(response.headers.get("access-control-allow-origin")).toBe("*");
});

test("advertises HEAD in preflight and forwards it without a body", async () => {
  const url = "https://proxy.test/git.test/r.git/info/refs";
  fetchSpy = spyOn(globalThis, "fetch").mockResolvedValue(new Response(null));
  const preflight = await worker.fetch(
    new Request(url, { method: "OPTIONS", headers: { "access-control-request-method": "HEAD" } }),
  );
  expect(fetchSpy).not.toHaveBeenCalled();
  expect(preflight.status).toBe(204);
  expect(preflight.headers.get("access-control-allow-methods").split(/\s*,\s*/)).toContain("HEAD");

  await worker.fetch(new Request(url, { method: "HEAD" }));
  expect(fetchSpy).toHaveBeenCalledTimes(1);
  const [, init] = fetchSpy.mock.calls[0];
  expect(init.method).toBe("HEAD");
  expect(init.body).toBeUndefined();
});

test("preserves the Git POST and upstream error while overriding CORS", async () => {
  fetchSpy = spyOn(globalThis, "fetch").mockResolvedValue(
    new Response("denied", {
      status: 401,
      headers: { "access-control-allow-origin": "https://git.test", "www-authenticate": "Basic" },
    }),
  );
  const request = new Request("https://proxy.test/http://git.test/r.git/git-upload-pack", {
    method: "POST",
    headers: {
      host: "proxy.test",
      origin: "https://client.test",
      referer: "https://client.test/",
      "git-protocol": "version=2",
    },
    body: "0000",
  });
  const response = await worker.fetch(request);
  const [target, init] = fetchSpy.mock.calls[0];
  expect(target).toBe("http://git.test/r.git/git-upload-pack");
  expect(init.method).toBe("POST");
  expect(await new Response(init.body).text()).toBe("0000");
  expect(init.headers.get("git-protocol")).toBe("version=2");
  for (const name of ["host", "origin", "referer"]) expect(init.headers.has(name)).toBe(false);
  expect(response.status).toBe(401);
  expect(response.headers.get("www-authenticate")).toBe("Basic");
  expect(response.headers.get("access-control-allow-origin")).toBe("*");
  expect(await response.text()).toBe("denied");
});

test("returns a readable CORS response when upstream fetch fails", async () => {
  fetchSpy = spyOn(globalThis, "fetch").mockRejectedValue(new Error("offline"));
  const response = await worker.fetch(new Request("https://proxy.test/github.com/user/repo.git"));
  expect(response.status).toBe(502);
  expect(response.headers.get("access-control-allow-origin")).toBe("*");
  expect(await response.text()).toBe("Upstream request failed");
});

test("permits protocol-v2 and custom headers requested by browser Git clients", async () => {
  const response = await worker.fetch(
    new Request("https://proxy.test/github.com/user/repo.git", {
      method: "OPTIONS",
      headers: { "access-control-request-headers": "git-protocol, x-git-client" },
    }),
  );
  expect(response.status).toBe(204);
  expect(response.headers.get("access-control-allow-headers")).toBe("git-protocol, x-git-client");
});
