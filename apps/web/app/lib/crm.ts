import "server-only";

// Client for the mock D365 Customer Insights service (apps/mock-d365).
//
// D365 is the source of truth for member data and segment membership. Nothing here is
// persisted locally — every lookup goes to the CRM, so moving a member between segments
// in the CRM takes effect on their next request.

const CRM_BASE = process.env.CRM_BASE_URL ?? "http://localhost:3001";

export interface CrmSegment {
  code: string;
  description: string;
  name: string;
}

export interface CrmMember {
  dateOfRegistration: string;
  email: string;
  id: string;
  location: string;
  locationCategory: "metropolitan" | "regional" | "remote";
  name: string;
  segment: string;
}

async function crmFetch<T>(path: string): Promise<T | null> {
  try {
    const res = await fetch(`${CRM_BASE}${path}`, { cache: "no-store" });
    if (!res.ok) {
      return null;
    }
    return (await res.json()) as T;
  } catch {
    // The CRM being unreachable must degrade to "unknown member", never a 500 —
    // an anonymous visitor still gets the default (unpersonalised) content.
    return null;
  }
}

export function getMemberByEmail(email: string): Promise<CrmMember | null> {
  return crmFetch<CrmMember>(`/api/members/${encodeURIComponent(email)}`);
}

export function getMemberById(id: string): Promise<CrmMember | null> {
  return crmFetch<CrmMember>(`/api/members/id/${encodeURIComponent(id)}`);
}

export async function getSegments(): Promise<CrmSegment[]> {
  return (await crmFetch<CrmSegment[]>("/api/segments")) ?? [];
}

// Only used to list the demo accounts on the sign-in page.
export async function getMembers(): Promise<CrmMember[]> {
  return (await crmFetch<CrmMember[]>("/api/members")) ?? [];
}
