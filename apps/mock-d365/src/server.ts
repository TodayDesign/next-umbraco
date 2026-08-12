import express from "express";
import {
  findMemberByEmail,
  findMemberById,
  getMembers,
  getSegments,
} from "./data.ts";

// Stand-in for D365 Customer Insights. Holds the member records and the segment
// definitions that Umbraco Engage personalises against.
//
// Consumed server-to-server only — the Next.js app calls it to resolve the signed-in
// member, and Umbraco calls it to populate the D365 segment picker in the Engage
// segment builder. Nothing in a browser talks to it directly, so there is no CORS
// configuration here by design.

const DEFAULT_PORT = 3001;
const port = Number(process.env.PORT ?? DEFAULT_PORT);

const app = express();
app.disable("x-powered-by");

app.get("/health", (_req, res) => {
  res.json({ status: "ok" });
});

// Every segment known to the CRM. Umbraco reads this through its own authenticated
// proxy so new segments appear in the Engage segment builder without a code change.
app.get("/api/segments", async (_req, res) => {
  res.json(await getSegments());
});

app.get("/api/members", async (_req, res) => {
  res.json(await getMembers());
});

// Keyed by id — used to resolve the signed-in member from the session cookie, which
// carries the member id rather than their email address.
app.get("/api/members/id/:id", async (req, res) => {
  const member = await findMemberById(req.params.id);
  if (!member) {
    res.status(404).json({ error: "Member not found" });
    return;
  }
  res.json(member);
});

// Keyed by email — the login lookup.
app.get("/api/members/:email", async (req, res) => {
  const member = await findMemberByEmail(req.params.email);
  if (!member) {
    res.status(404).json({ error: "Member not found" });
    return;
  }
  res.json(member);
});

app.listen(port, () => {
  process.stdout.write(`mock-d365 listening on http://localhost:${port}\n`);
});
