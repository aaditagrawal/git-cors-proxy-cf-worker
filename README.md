# git-cors-proxy-cf-worker

A lightweight Cloudflare Worker that proxies git HTTP requests with CORS headers. Built for [dgit](https://github.com/aaditagrawal/dgit) to enable browser-based git clones via isomorphic-git.

(I got rate limited by a third party proxy, so I rolled my own since it's easy with CF Workers.)

## How it works

Browsers block cross-origin git HTTP requests. This worker sits in between, forwarding requests to the target git server and adding the necessary CORS headers to the response.

Supports any git host — GitHub, GitLab, Bitbucket, Forgejo, Gitea, self-hosted, etc.

## URL format

```
https://<worker-domain>/<target-url>
```

isomorphic-git strips the protocol, so both formats work:

```
https://worker.dev/https://github.com/user/repo.git/info/refs
https://worker.dev/github.com/user/repo.git/info/refs
```

Use an HTTP or HTTPS URL with a host, or omit the scheme for HTTPS. A port is optional in either form. The Worker returns 400 for an empty host, a malformed HTTP prefix, or another scheme such as `ssh://`.

## Deploy

```bash
bun install
bunx wrangler login   # first time only
bun run deploy
```

## Develop locally

```bash
bun run dev
# runs at http://localhost:8787
```

## Verify changes

After `bun install --frozen-lockfile`, run `bun test` for the Worker with a stubbed upstream and `bun run verify` for the bounded [TLA-ts](https://tla-ts.com/) check.

[The model](src/proxy.tla.ts) calls the same target and CORS helpers as the Worker. It checks one independent input per trace: 30 Git URLs (5 scheme forms × 3 hosts × 2 paths), 7 invalid inputs and 3 preflight header lists. It checks the destination, explicit method list, allowed headers and wildcard origin and exposure. The asynchronous handler, URL parser and network are outside the model.

## Usage with isomorphic-git

```js
await git.clone({
  corsProxy: 'https://your-worker.workers.dev',
  url: 'https://github.com/user/repo.git',
  // ...
})
```
