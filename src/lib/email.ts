import type { Profile, ProjectFact, Startup } from "@/types";

export type UsedFact = {
  label: string;
  value: string;
};

type ProofPoint = {
  label: "Project" | "Experience";
  value: string;
  searchText: string;
  title: string;
  detail: string | null;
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
        title: present(project.name) ?? present(project.description) ?? "",
        detail: present(project.name) ? present(project.description) : null,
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
          title: [present(experience.role), present(experience.company)]
            .filter((value): value is string => value !== null)
            .join(" at "),
          detail: null,
        };
      })
      .filter(({ value, title }) => value.length > 0 && title.length > 0),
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

// Stable per startup, so a draft does not change on every page load,
// but different startups get different wording.
function pick<T>(options: T[], seed: string, salt: number): T {
  let hash = 2166136261 + salt;
  for (let index = 0; index < seed.length; index += 1) {
    hash ^= seed.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return options[Math.abs(hash) % options.length];
}

function describeWhat(what: string): string {
  let text = what
    .trim()
    .replace(/^(we|they)\s+(are\s+building|build|make|offer|provide)\s+/i, "")
    .replace(/[.!\s]+$/, "");
  const words = text.split(/\s+/);
  if (words.length > 16) {
    const clause = text.split(/[,;—]|\.\s/)[0].trim();
    const clauseWords = clause.split(/\s+/).length;
    text =
      clauseWords >= 4 && clauseWords <= 16
        ? clause
        : words.slice(0, 12).join(" ");
  }
  // Read naturally mid-sentence, but keep acronyms like "AI" or "B2B" intact.
  if (/^[A-Z][a-z]/.test(text)) text = text[0].toLowerCase() + text.slice(1);
  return text;
}

function usableFunding(funding: string | null): string | null {
  if (!funding) return null;
  if (/not (stated|verified)|unknown|unverified|listed/i.test(funding)) {
    return null;
  }
  if (!/\d|seed|series|pre-seed|angel/i.test(funding)) return null;
  return wordCount(funding) <= 8 ? funding.trim() : null;
}

function firstNameOf(startup: Startup, company: string | null): string | null {
  const name = present(startup.name);
  if (!name) return null;
  if (/^(team|hr|hiring|careers?)$/i.test(name)) return null;
  if (company && name.toLowerCase() === company.toLowerCase()) return null;
  const first = name.split(/\s+/)[0];
  return /^[A-Za-z][A-Za-z.'-]{1,20}$/.test(first) ? first : null;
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
  const seed = startup.id || company || "startup";
  const what = facts.what ? describeWhat(facts.what) : null;
  const funding = usableFunding(facts.funding);
  const contact = firstNameOf(startup, company);

  const greeting =
    contactQuality === "generic" || !contact ? "Hi team," : `Hi ${contact},`;

  // Opening: one short, specific line about the company.
  let opener: string;
  if (company && what) {
    opener = pick(
      [
        `I came across ${company} and the work on ${what} stood out.`,
        `${company}'s work on ${what} is what made me write this note.`,
        `${company} caught my attention: ${what}.`,
      ],
      seed,
      1,
    );
  } else if (company) {
    opener = pick(
      [
        `I am reaching out because ${company} looks like a place where I could contribute.`,
        `${company} caught my attention, so I wanted to write directly.`,
      ],
      seed,
      1,
    );
  } else {
    opener = "I am reaching out to ask about opportunities on your team.";
  }

  const fundingLine = funding
    ? pick(
        [
          `Congrats on the ${funding}.`,
          `I saw the ${funding}, which makes this a good time to reach out.`,
        ],
        seed,
        2,
      )
    : null;

  // Proof: one real project or experience, matched to what the startup does.
  let proofLine: string | null = null;
  if (facts.proof) {
    const { label, title, detail } = facts.proof;
    if (label === "Project") {
      const described = detail ? `${title} (${shortExcerpt(detail, 14)})` : title;
      proofLine = pick(
        [
          `I built ${described}, which is close to what you work on.`,
          `On my side, I built ${described}, so the overlap with your product felt real.`,
        ],
        seed,
        3,
      );
    } else {
      proofLine = pick(
        [
          `My experience as ${title} feels relevant to what you are doing.`,
          `I have worked as ${title}, which connects to your work.`,
        ],
        seed,
        3,
      );
    }
  }

  let ask: string;
  if (contactQuality === "founder") {
    ask = pick(
      [
        "Would you be open to a short chat about whether I could help?",
        "If there is a small task or role where I could be useful, I would love to hear about it.",
      ],
      seed,
      4,
    );
  } else if (contactQuality === "team") {
    ask = pick(
      [
        "Are you considering applicants for a relevant role? If not, could you point me to the right contact?",
        "If this role or a similar one is open, I would like to apply. If not, who should I write to?",
      ],
      seed,
      4,
    );
  } else {
    ask = pick(
      [
        "Could you pass this note to whoever handles hiring?",
        "If you are open to it, could you forward this note to the right person?",
      ],
      seed,
      4,
    );
  }

  const signoff = pick(["Thanks for reading,", "Best,", "Appreciate your time,"], seed, 5);

  const body = [
    greeting,
    "",
    [opener, fundingLine].filter(Boolean).join(" "),
    ...(proofLine ? ["", proofLine] : []),
    "",
    ask,
    "",
    signoff,
    ...(fullName ? [fullName] : []),
  ].join("\n");

  const subjectOptions: string[] = [];
  if (company) {
    subjectOptions.push(
      `Quick note about ${company}`,
      `Interested in building at ${company}`,
    );
    if (facts.proof?.label === "Project") {
      subjectOptions.push(`${facts.proof.title}, and why I am writing to ${company}`);
    }
  } else {
    subjectOptions.push("Quick note about opportunities");
  }
  const subject = pick(subjectOptions, seed, 6).slice(0, 90);

  return { subject, body };
}