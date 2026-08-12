import "server-only";
import { SignJWT } from "jose";
import { getCurrentMember } from "./dal";

// Mints the `X-Member-Claims` token that tells Umbraco Engage who the visitor is.
//
// Engage's PersonalizationVisitorProfile has no slot for custom data, so member context
// cannot be stored on the visitor profile — it has to be presented on the request and read
// by the segment rule at evaluation time. That is deliberate as well as necessary: member
// data is never persisted in the CMS, only asserted per request.
//
// A standard HS256 JWT rather than a bespoke HMAC scheme, so the Umbraco side validates it
// with off-the-shelf token handling. The TTL is short because the token is minted fresh for
// each content request; it only needs to survive the hop to Umbraco.

const CLAIMS_TTL_SECONDS = 120;

const secret = new TextEncoder().encode(
  process.env.MEMBER_CLAIMS_SECRET ?? "dev-only-claims-secret-change-me"
);

export async function getMemberClaimsToken(): Promise<string | null> {
  const member = await getCurrentMember();
  if (!member) {
    return null;
  }

  return await new SignJWT({
    location: member.location,
    locationCategory: member.locationCategory,
    registeredAt: member.dateOfRegistration,
    // An array even though the mock CRM assigns one segment per member: D365 segment
    // membership is genuinely many-to-one, and the Engage rule matches by intersection.
    segments: [member.segment],
  })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(member.id)
    .setIssuedAt()
    .setExpirationTime(`${CLAIMS_TTL_SECONDS}s`)
    .sign(secret);
}
