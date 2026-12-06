import assert from "node:assert/strict";
import { test } from "node:test";
import { createEmailDraft } from "../src/lib/email-draft";

test("builds a local draft only from the provided profile and startup facts", () => {
  const draft = createEmailDraft({
    company: "Example Labs",
    founderName: "Asha Rao",
    fullName: "Zaid Hasan",
    targetRoles: ["Frontend Engineer"],
    skills: ["React", "TypeScript"],
    experience: [
      {
        company: "Acme",
        role: "Intern",
        dates: "2023",
      },
    ],
    projects: [
      {
        name: "Portfolio",
        description: "A personal project site",
      },
    ],
    what: "Builds reporting dashboards.",
  });

  assert.equal(draft.subject, "Interest in opportunities at Example Labs");
  assert.match(draft.body, /Hi Asha Rao,/);
  assert.match(draft.body, /Frontend Engineer/);
  assert.match(draft.body, /Builds reporting dashboards\./);
  assert.match(draft.body, /Intern at Acme \(2023\)/);
  assert.match(draft.body, /React, TypeScript/);
  assert.match(draft.body, /Portfolio: A personal project site/);
  assert.doesNotMatch(draft.body, /award-winning|raised funding/i);
});

test("handles missing profile and founder names without inventing personal facts", () => {
  const draft = createEmailDraft({
    company: "Example Labs",
    founderName: null,
    fullName: null,
    targetRoles: [],
    skills: [],
    experience: [],
    projects: [],
    what: null,
  });

  assert.match(draft.body, /^Hi there,/);
  assert.match(draft.body, /reaching out about opportunities at Example Labs/);
  assert.doesNotMatch(draft.body, /My name is/);
});
