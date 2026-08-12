# web

The Next.js front end. Renders content from Umbraco's Delivery API, owns identity and the member
session, and asserts member context to the CMS so Engage can personalise and Public Access can
gate.

**Start here instead:** the [repo README](../../README.md) covers setup, the architecture and the
reasoning. This app does not run usefully on its own — it needs the CMS (`pnpm cms:up`) and the
mock CRM, both started together from the repo root:

```bash
pnpm dev
```

## Layout

```
app/
  [[...slug]]/     Catch-all route — resolves any path against the Delivery API
  api/
    engage/track/  Pageview tracking, writes the Engage visitor cookie
    preview/       Back-office preview entry point; enables Draft Mode
    revalidate/    Umbraco calls this on publish to invalidate cache tags
  components/      App-specific components (the design system lives in packages/ui)
  draft/           Renders draft content by GUID, reached only from /api/preview
  lib/
    audience.ts    Who the CMS should answer as, for what is READABLE
    umbraco.ts     The single boundary between the app and the CMS
    engage.ts      Engage visitor tracking
    member-claims.ts  Mints the signed X-Member-Claims token
    session.ts     Signed-cookie session
    crm.ts / dal.ts   Mock D365 client and the member data-access layer
  login/ portal/   Sign-in and the member portal
```

## Things that will bite you

Read `app/lib/umbraco.ts` before changing how anything is fetched. It keeps three layers apart on
purpose — cached-and-audience-keyed, personalised-and-uncached, and preview — and collapsing them
is what makes a site uncacheable or, worse, serves one audience's content to another.

`cacheComponents` is enabled. A `use cache` scope cannot read cookies or headers, which is load
bearing rather than an inconvenience: it is why the audience has to be passed in as an argument
and so can never be silently left out of a cache key.

This is not the Next.js most references describe — check `node_modules/next/dist/docs/` for the
version actually installed here rather than trusting an older tutorial.
