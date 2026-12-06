import assert from "node:assert/strict";
import { test } from "node:test";
import { generateEmail, listUsedFacts } from "../src/lib/email";
import type { Profile, Startup } from "../src/types";

const profile: Profile = {
  id: "00000000-0000-4000-8000-000000000001",
  full_name: "Asha Rao",
  email: "asha@example.com",
  education: [],
  experience: [
    { company: "Banking Co", role: "Analyst", dates: "2021–2023" },
  ],
  projects: [
    {
      name: "Ledger Dashboard",
      description: "Built a React dashboard that reconciles transaction records",
    },
    {
      name: "Recipe Blog",
      description: "Created a food blog with recipe search",
    },
  ],
  target_roles: ["Frontend Engineer"],
  preferred_sectors: [],
  cities: [],
  skills: ["React"],
  interests: [],
  raw_text: null,
  created_at: null,
};

function makeStartup(overrides: Partial<Startup> = {}): Startup {
  return {
    id: "00000000-0000-4000-8000-000000000002",
    name: "Example Startup",
    email: "founder@example.com",
    company: "Example Startup",
    role: "Founder",
    hook: null,
    location: null,
    funding: "Seed round",
    what: "We build transaction dashboards for finance teams using React.",
    fit: null,
    domain: "example.com",
    website: "https://example.com",
    founder_full_name: "Ravi Kumar",
    founder_title: "Founder",
    email_type: "founder",
    email_source_url: null,
    email_confidence: null,
    mx_checked: null,
    smtp_status: null,
    other_contacts: null,
    linkedin_company_url: null,
    sector: "Fintech",
    stage: "Seed",
    funding_date: null,
    investors: null,
    founded_year: null,
    team_size: null,
    careers_url: null,
    company_source_url: null,
    notes: null,
    is_india: true,
    contact_quality: "founder",
    ...overrides,
  };
}

function countWords(value: string): number {
  return value.trim().split(/\s+/).filter(Boolean).length;
}

test("writes a short grounded draft with one startup-matched proof point", () => {
  const startup = makeStartup();
  const reasons = [
    "Your React skill appears in their product description as React.",
  ];
  const email = generateEmail(profile, startup, reasons);
  const usedFacts = listUsedFacts(profile, startup, reasons);

  assert.ok(countWords(email.body) >= 50);
  assert.ok(countWords(email.body) <= 120);
  assert.ok(email.subject.length <= 90);
  assert.match(email.body, /^Hi (team|there),|^Hi /);
  assert.doesNotMatch(email.body, /Ravi Kumar/);
  assert.match(email.body, /transaction dashboards for finance teams/);
  assert.match(email.body, /Ledger Dashboard/);
  assert.doesNotMatch(email.body, /recently built/i);
  assert.doesNotMatch(email.body, /Recipe Blog/);
  assert.doesNotMatch(email.body, /company description/);
  assert.equal(usedFacts.filter(({ label }) => label === "Project").length, 1);
  assert.ok(usedFacts.some(({ label }) => label === "Funding"));
});

test("is stable for one startup and varies across startups", () => {
  const first = generateEmail(profile, makeStartup(), []);
  const again = generateEmail(profile, makeStartup(), []);
  assert.deepEqual(first, again);

  const bodies = new Set(
    Array.from({ length: 12 }, (_, index) =>
      generateEmail(
        profile,
        makeStartup({ id: `00000000-0000-4000-8000-0000000001${index}0`, company: `Co ${index}` }),
        [],
      ).body.split("\n")[2],
    ),
  );
  assert.ok(bodies.size > 1);
});

test("uses a contact-quality-specific ask", () => {
  const teamEmail = generateEmail(profile, makeStartup({ contact_quality: "team" }), []);
  const genericEmail = generateEmail(
    profile,
    makeStartup({ contact_quality: "generic" }),
    [],
  );

  assert.match(teamEmail.body, /right contact|who should I write to/i);
  assert.match(genericEmail.body, /whoever handles hiring|right person/i);
  assert.match(genericEmail.body, /^Hi team,/);
  assert.doesNotMatch(genericEmail.body, /resume|GitHub/i);
});

test("never mentions unverified funding or invents facts when data is missing", () => {
  const startup = makeStartup({ what: null, funding: "seed (amount not stated)" });
  const email = generateEmail(profile, startup, ["This is a founder contact."]);
  const usedFacts = listUsedFacts(profile, startup, []);

  assert.doesNotMatch(email.body, /amount not stated|Congrats|saw the/);
  assert.doesNotMatch(email.body, /Ledger Dashboard|Recipe Blog/);
  assert.equal(usedFacts.some(({ label }) => label === "Project"), false);
});