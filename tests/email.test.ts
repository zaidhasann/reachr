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

test("generates a 90–120 word draft with one startup-matched proof point", () => {
  const startup = makeStartup();
  const reasons = [
    "Your React skill appears in their product description as React.",
  ];
  const email = generateEmail(profile, startup, reasons);
  const usedFacts = listUsedFacts(profile, startup, reasons);

  assert.ok(countWords(email.body) >= 90);
  assert.ok(countWords(email.body) <= 120);
  assert.equal(email.subject, "Interest in opportunities at Example Startup");
  assert.match(email.body, /^Hello,/);
  assert.doesNotMatch(email.body, /Ravi Kumar/);
  assert.match(email.body, /company description: We build transaction dashboards/);
  assert.match(email.body, /Ledger Dashboard/);
  assert.doesNotMatch(email.body, /Recipe Blog/);
  assert.equal(usedFacts.filter(({ label }) => label === "Project").length, 1);
  assert.ok(usedFacts.some(({ label }) => label === "Funding"));
});

test("uses a contact-quality-specific ask", () => {
  const teamEmail = generateEmail(profile, makeStartup({ contact_quality: "team" }), []);
  const genericEmail = generateEmail(
    profile,
    makeStartup({ contact_quality: "generic" }),
    [],
  );

  assert.match(teamEmail.body, /point me to the hiring contact/);
  assert.match(genericEmail.body, /forward this note to the person who handles hiring/);
});

test("omits a proof point when startup description is missing", () => {
  const startup = makeStartup({ what: null, funding: null });
  const reasons = ["This is a founder contact."];
  const email = generateEmail(profile, startup, reasons);
  const usedFacts = listUsedFacts(profile, startup, reasons);

  assert.ok(countWords(email.body) >= 90);
  assert.ok(countWords(email.body) <= 120);
  assert.doesNotMatch(email.body, /Ledger Dashboard|Recipe Blog/);
  assert.doesNotMatch(email.body, /work described/);
  assert.equal(usedFacts.some(({ label }) => label === "Project"), false);
  assert.equal(usedFacts.some(({ label }) => label === "Company description"), false);
});
