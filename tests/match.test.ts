import assert from "node:assert/strict";
import { test } from "node:test";
import {
  isInvalidStartupEmail,
  scoreStartup,
  scoreStartupDetailed,
} from "../src/lib/match";
import type { Profile, Startup } from "../src/types";

const profile: Profile = {
  id: "00000000-0000-4000-8000-000000000001",
  full_name: "Asha Rao",
  email: "asha@example.com",
  education: [],
  experience: [],
  projects: [],
  target_roles: ["Software Engineer Intern"],
  preferred_sectors: ["Fintech"],
  cities: ["Bengaluru"],
  skills: ["React", "Next.js", "Node.js", "TypeScript"],
  interests: [],
  raw_text: null,
  created_at: null,
};

function makeStartup(overrides: Partial<Startup> = {}): Startup {
  return {
    id: "00000000-0000-4000-8000-000000000002",
    name: "Example",
    email: "founder@example.com",
    company: "Example",
    role: "Founder",
    hook: null,
    location: null,
    funding: null,
    what: null,
    fit: null,
    domain: "example.com",
    website: null,
    founder_full_name: null,
    founder_title: null,
    email_type: null,
    email_source_url: null,
    email_confidence: null,
    mx_checked: null,
    smtp_status: null,
    other_contacts: null,
    linkedin_company_url: null,
    sector: null,
    stage: null,
    funding_date: null,
    investors: null,
    founded_year: null,
    team_size: null,
    careers_url: null,
    company_source_url: null,
    notes: null,
    is_india: false,
    contact_quality: null,
    ...overrides,
  };
}

test("scores a startup from verified contact, fit, preferences, and recent funding", () => {
  const startup = makeStartup({
    contact_quality: "founder",
    smtp_status: "valid",
    is_india: true,
    what: "Build React, Next.js, Node.js and TypeScript dashboards",
    sector: "Fintech",
    location: "Bengaluru, India",
    stage: "Seed",
    funding_date: new Date(Date.now() - 24 * 60 * 60 * 1000)
      .toISOString()
      .slice(0, 10),
  });

  const result = scoreStartup(profile, startup);

  assert.equal(result.score, 100);
  assert.ok(result.reasons.includes("This is a founder contact."));
  assert.ok(result.reasons.some((reason) => reason.includes("Next.js")));
  assert.ok(result.reasons.some((reason) => reason.includes("Bengaluru")));
  assert.ok(result.reasons.some((reason) => reason.includes("Seed")));

  assert.deepEqual(scoreStartupDetailed(profile, startup).breakdown, {
    contact_quality: 25,
    email_status: 15,
    india: 15,
    skill_overlap: 25,
    preferences: 15,
    stage_and_funding: 5,
  });
});

test("penalizes invalid addresses and marks no-MX addresses as invalid", () => {
  const invalid = makeStartup({
    contact_quality: "founder",
    smtp_status: "invalid",
    is_india: true,
    sector: "Fintech",
    location: "Bengaluru, India",
  });
  const noMx = makeStartup({ smtp_status: "no_mx" });
  const preferenceProfile = {
    ...profile,
    skills: [],
    target_roles: [],
    preferred_sectors: ["Fintech"],
    cities: ["Bengaluru"],
  };

  const invalidScore = scoreStartupDetailed(preferenceProfile, invalid);
  assert.equal(invalidScore.score, 5);
  assert.equal(invalidScore.breakdown.email_status, -50);
  assert.ok(
    scoreStartup(preferenceProfile, invalid).reasons.includes(
      "The email is marked invalid.",
    ),
  );
  assert.equal(isInvalidStartupEmail(noMx), true);
});

test("uses explicit email confidence when SMTP status is absent", () => {
  const result = scoreStartup(
    { ...profile, skills: [], target_roles: [], preferred_sectors: [], cities: [] },
    makeStartup({
      contact_quality: null,
      role: null,
      email_confidence: "catch_all",
    }),
  );

  assert.equal(result.score, 6);
  assert.deepEqual(result.reasons, ["The email domain is marked catch-all."]);
});

test("scores unknown email status and generic contact quality at their stated weights", () => {
  const minimalProfile = {
    ...profile,
    skills: [],
    target_roles: [],
    preferred_sectors: [],
    cities: [],
  };
  const teamUnknown = scoreStartup(
    minimalProfile,
    makeStartup({ contact_quality: "team", smtp_status: "unknown" }),
  );
  const generic = scoreStartup(
    minimalProfile,
    makeStartup({ contact_quality: "generic", smtp_status: null }),
  );

  assert.equal(teamUnknown.score, 15);
  assert.equal(generic.score, 3);
});

test("matches technology tokens without matching substrings", () => {
  const result = scoreStartup(
    { ...profile, skills: ["Java"], target_roles: [], preferred_sectors: [], cities: [] },
    makeStartup({
      contact_quality: null,
      role: null,
      what: "JavaScript platform",
    }),
  );

  assert.equal(result.score, 0);
  assert.deepEqual(result.reasons, []);
});
