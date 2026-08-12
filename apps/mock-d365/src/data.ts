import { readFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const DATA_DIR = join(dirname(fileURLToPath(import.meta.url)), "data");

/** A CRM segment. `code` is the stable identifier Engage segment rules are configured against. */
export interface Segment {
  code: string;
  description: string;
  name: string;
}

/** A College member as D365 Customer Insights would hold them. */
export interface Member {
  dateOfRegistration: string;
  email: string;
  id: string;
  location: string;
  locationCategory: "metropolitan" | "regional" | "remote";
  name: string;
  segment: string;
}

// Read from disk on every call rather than importing once at startup. This is what
// makes the demo work: editing members.json to move someone between segments, or
// adding a segment to segments.json, takes effect on the very next request with no
// restart. Trivially cheap for four records; do not copy this into anything real.
async function readJson<T>(file: string): Promise<T> {
  return JSON.parse(await readFile(join(DATA_DIR, file), "utf8")) as T;
}

export function getSegments(): Promise<Segment[]> {
  return readJson<Segment[]>("segments.json");
}

export function getMembers(): Promise<Member[]> {
  return readJson<Member[]>("members.json");
}

export async function findMemberByEmail(
  email: string
): Promise<Member | undefined> {
  const target = email.trim().toLowerCase();
  const members = await getMembers();
  return members.find((member) => member.email.toLowerCase() === target);
}

export async function findMemberById(id: string): Promise<Member | undefined> {
  const target = id.trim();
  const members = await getMembers();
  return members.find((member) => member.id === target);
}
