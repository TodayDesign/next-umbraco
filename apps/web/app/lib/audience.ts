import "server-only";
import { SignJWT } from "jose";
import { cache } from "react";
import { getCurrentMember } from "./dal";

// Who the CMS should answer as, for the purposes of what content is READABLE.
//
// Gated content is resolved by Umbraco against the D365 segments on the request (see
// MyDockerProject/Authorization), so two visitors holding the same segments can be served the same
// bytes. That is what keeps gating compatible with caching: the audience, not the person, is the
// cache key.
//
// WHY THIS IS AN ARGUMENT AND NOT AN AMBIENT READ
//
// Every cached fetch in lib/umbraco.ts takes an Audience as its first parameter. It would be more
// convenient to read the session inside those functions — and it is exactly the mistake that
// would serve one audience's content to another. A `use cache` scope cannot touch cookies or
// headers, so the audience physically cannot be read in there; passing it in is the only option,
// which means the cache key can never be silently omitted. The compiler enforces the security
// property.

const CLAIMS_TTL_SECONDS = 120;

const secret = new TextEncoder().encode(
  process.env.MEMBER_CLAIMS_SECRET ?? "dev-only-claims-secret-change-me"
);

/**
 * The visitor's D365 segments, sorted and joined — `""` for anonymous.
 *
 * Sorted so that a member holding the same segments in a different order shares one cache entry
 * rather than minting a second identical one.
 */
export type Audience = string & { readonly __brand: "Audience" };

export const ANONYMOUS = "" as Audience;

/** Read once per render: several components ask, and each ask reads the session. */
export const getAudience = cache(async (): Promise<Audience> => {
  const member = await getCurrentMember();
  if (!member) {
    return ANONYMOUS;
  }

  // An array even though the mock CRM assigns one segment per member — D365 membership is
  // genuinely many-to-many, and holding two segments must widen what a member can read.
  return toAudience([member.segment]);
});

export function toAudience(segments: readonly string[]): Audience {
  return [...new Set(segments.filter(Boolean))].sort().join("|") as Audience;
}

function segmentsOf(audience: Audience): string[] {
  return audience.length > 0 ? audience.split("|") : [];
}

/**
 * A signed token asserting the AUDIENCE, for cached requests.
 *
 * Deliberately not the same thing as `getMemberClaimsToken()`, which asserts a specific member and
 * is used for the uncached personalisation fetch. This one carries only what a cached response may
 * legitimately depend on: the segments that decide readability. Nothing member-specific goes in,
 * because whatever comes back is shared with every other member of the same audience.
 *
 * Derived purely from the audience — which is itself derived from the verified session before the
 * cached scope is entered — so it is safe to mint in here, where the session is unreachable.
 */
export async function getAudienceToken(
  audience: Audience
): Promise<string | null> {
  const segments = segmentsOf(audience);
  if (segments.length === 0) {
    return null;
  }

  return await new SignJWT({ segments })
    .setProtectedHeader({ alg: "HS256" })
    // Umbraco rejects a token with no subject. There is no member here by design, so this names
    // the audience rather than pretending to be a person.
    .setSubject(`audience:${audience}`)
    .setIssuedAt()
    .setExpirationTime(`${CLAIMS_TTL_SECONDS}s`)
    .sign(secret);
}
