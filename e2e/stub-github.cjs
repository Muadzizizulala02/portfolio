// Preloaded into the server so e2e runs never reach api.github.com: Next wraps whatever
// globalThis.fetch is at startup, so a stub installed first sits beneath its data cache.
const realFetch = globalThis.fetch;

globalThis.fetch = (input, init) => {
  const url = typeof input === "string" ? input : (input.url ?? String(input));
  if (new URL(url).hostname.endsWith("github.com")) {
    return Promise.resolve(new Response("{}", { status: 503 }));
  }
  return realFetch(input, init);
};
