import type { Profile, ProjectFact, Startup } from "@/types";

export type UsedFact = {
  label: string;
  value: string;
};

type ProofPoint = {
  label: "Project" | "Experience";
  value: string;
  searchText: string;
};

type EmailFacts = {
  company: string | null;
  fullName: string | null;
  what: string | null;
  funding: string | null;
  proof: ProofPoint | null;
};

const STOP_WORDS = new Set([
  "and",
  "are",
  "at",
  "built",
  "for",
  "from",
  "have",
  "into",
  "my",
  "our",
  "the",
  "their",
  "this",
  "with",
  "your",
]);

const PADDING_SENTENCES = [
  "I would be glad to follow whichever next step is most convenient for you.",
  "A brief reply with the appropriate process or contact would also be helpful.",
  "If now is not a suitable time, I would appreciate guidance on when to reconnect.",
];

function present(value: string | null | undefined): string | null {
  const trimmed = value?.trim();
  return trimmed || null;
}

function shortExcerpt(value: string, maximumWords: number): string {
  const words = value.trim().split(/\s+/);
  return words.length > maximumWords
    ? `${words.slice(0, maximumWords).join(" ")}…`
    : value.trim();
}

function tokenize(value: string): Set<string> {
  return new Set(
    (value.toLowerCase().match(/[a-z0-9+#.]+/g) ?? []).filter(
      (token) => token.length > 2 && !STOP_WORDS.has(token),
    ),
  );
}

function overlapCount(left: string, right: string): number {
  const rightTokens = tokenize(right);
  return Array.from(tokenize(left)).filter((token) => rightTokens.has(token))
    .length;
}

function formatProject(project: ProjectFact): string {
  return [present(project.name), present(project.description)]
    .filter((value): value is string => value !== null)
    .join(": ");
}

function getProofPoint(
  profile: Profile,
  startup: Startup,
  reasons: string[],
): ProofPoint | null {
  const what = present(startup.what);
  if (!what) return null;

  const candidates: ProofPoint[] = [
    ...(profile.projects ?? [])
      .map((project) => ({
        label: "Project" as const,
        value: formatProject(project),
        searchText: `${project.name} ${project.description}`,
      }))
      .filter(({ value }) => value.length > 0),
    ...(profile.experience ?? [])
      .map((experience) => {
        const parts = [
          present(experience.role),
          present(experience.company),
          present(experience.dates),
        ].filter((value): value is string => value !== null);
        return {
          label: "Experience" as const,
          value: parts.join(" at "),
          searchText: parts.join(" "),
        };
      })
      .filter(({ value }) => value.length > 0),
  ];

  let best: ProofPoint | null = null;
  let bestDescriptionMatch = 0;
  let bestReasonMatch = 0;
  for (const candidate of candidates) {
    const descriptionMatch = overlapCount(candidate.searchText, what);
    if (descriptionMatch === 0) continue;

    const reasonMatch = overlapCount(candidate.searchText, reasons.join(" "));
    if (
      descriptionMatch > bestDescriptionMatch ||
      (descriptionMatch === bestDescriptionMatch &&
        reasonMatch > bestReasonMatch)
    ) {
      best = candidate;
      bestDescriptionMatch = descriptionMatch;
      bestReasonMatch = reasonMatch;
    }
  }
  return best;
}

function collectFacts(
  profile: Profile,
  startup: Startup,
  reasons: string[],
): EmailFacts {
  return {
    company: present(startup.company),
    fullName: present(profile.full_name),
    what: present(startup.what),
    funding: present(startup.funding),
    proof: getProofPoint(profile, startup, reasons),
  };
}

export function listUsedFacts(
  profile: Profile,
  startup: Startup,
  reasons: string[],
): UsedFact[] {
  const facts = collectFacts(profile, startup, reasons);
  const used: UsedFact[] = [];

  if (facts.company) used.push({ label: "Company", value: facts.company });
  if (facts.what) used.push({ label: "Company description", value: facts.what });
  if (facts.funding) used.push({ label: "Funding", value: facts.funding });
  if (facts.proof) {
    used.push({ label: facts.proof.label, value: facts.proof.value });
  }
  if (facts.fullName) used.push({ label: "Your name", value: facts.fullName });
  return used;
}

function wordCount(value: string): number {
  return value.trim().split(/\s+/).filter(Boolean).length;
}

export function generateEmail(
  profile: Profile,
  startup: Startup,
  reasons: string[],
): { subject: string; body: string } {
  const facts = collectFacts(profile, startup, reasons);
  const company = facts.company ? shortExcerpt(facts.company, 5) : null;
  const fullName = facts.fullName ? shortExcerpt(facts.fullName, 4) : null;
  const contactQuality = startup.contact_quality?.trim().toLowerCase();

  const bodyParts = [
    "Hello,",
    "",
    company
      ? `I am writing about opportunities at ${company}.`
      : "I am writing to ask about potential opportunities.",
  ];

  if (facts.what) {
    bodyParts.push(
      `I noticed this in the company description: ${shortExcerpt(facts.what, 10)}.`,
    );
  }
  if (facts.funding) {
    bodyParts.push(`The funding listed for the company is ${shortExcerpt(facts.funding, 8)}.`);
  }
  if (facts.proof) {
    bodyParts.push(
      `One relevant ${facts.proof.label.toLowerCase()} in my profile is ${shortExcerpt(facts.proof.value, 16)}.`,
    );
  }

  bodyParts.push(
    facts.what
      ? "I would value a brief conversation to learn whether my background could relate to the work described."
      : "I would value a brief conversation to learn whether my background could fit potential opportunities.",
  );
  if (contactQuality === "founder") {
    bodyParts.push(
      "Would you be open to a short conversation about potential roles at your company?",
    );
  } else if (contactQuality === "team") {
    bodyParts.push(
      "Could you let me know whether your team considers relevant roles, or point me to the hiring contact?",
    );
  } else {
    bodyParts.push(
      "Would you forward this note to the person who handles hiring, or share the best contact for role inquiries?",
    );
  }
  bodyParts.push(
    "Please let me know if any additional information would be useful.",
    "Thank you for taking the time to consider my note.",
    "",
    "Best,",
    ...(fullName ? [fullName] : []),
  );

  let paddingIndex = 0;
  while (
    wordCount(bodyParts.join("\n")) < 90 &&
    paddingIndex < PADDING_SENTENCES.length
  ) {
    bodyParts.splice(bodyParts.length - (fullName ? 5 : 4), 0, PADDING_SENTENCES[paddingIndex]);
    paddingIndex += 1;
  }

  const subject = company
    ? `Interest in opportunities at ${company}`
    : "Opportunity inquiry";
  return { subject, body: bodyParts.join("\n") };
}
