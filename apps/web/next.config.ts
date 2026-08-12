import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Cache Components. Gives us `use cache` / `cacheLife` / `cacheTag`, and makes Partial
  // Prerendering the default: the page shell renders from cached CMS data while the personalised
  // block streams in as a dynamic hole.
  //
  // The point worth remembering: "cached" here does not mean "stale until redeploy". Umbraco calls
  // /api/revalidate on publish, which invalidates by tag and the shell regenerates — the same
  // contract ISR always had, expressed through the cache directives.
  cacheComponents: true,
  experimental: {
    // Next caches Server Component `fetch` responses across HMR refreshes in development, and
    // per its own docs that cache "applies to all fetch requests, including those with the
    // cache: 'no-store' option". Our Delivery API calls differ only by request *headers*
    // (External-Visitor-Id, X-Member-Claims) and not by URL, so the first anonymous response
    // would be replayed for every signed-in member — personalisation looks broken in dev while
    // being correct in production. Turn it off so what you see locally is real.
    serverComponentsHmrCache: false,
  },
};

export default nextConfig;
