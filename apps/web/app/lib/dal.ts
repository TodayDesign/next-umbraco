import "server-only";
import { cache } from "react";
import { type CrmMember, getMemberById } from "./crm";
import { getSession } from "./session";

// Data access layer for the signed-in member, as Next's authentication guide recommends.
// Memoised with React's `cache` so a single render pass hits the CRM once, however many
// components ask who the member is.
export const getCurrentMember = cache(async (): Promise<CrmMember | null> => {
  const session = await getSession();
  if (!session) {
    return null;
  }
  return await getMemberById(session.memberId);
});
