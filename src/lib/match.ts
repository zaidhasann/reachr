import type { Profile, Startup } from "@/types";

const CONTACT_QUALITY_POINTS: Record<string, number> = {
  founder: 25,
  team: 12,
  generic: 3,
};

const EMAIL_STATUS_POINTS: Record<string, number> = {
  valid: 15,
  catch_all: 6,
  unknown: 3,
  invalid: -50,
  no_mx: -50,
};

const TECH_SYNONYMS = [
  { canonical: "javascript", aliases: ["javascript", "java script", "js"] },
  { canonical: "typescript", aliases: ["typescript", "type script", "ts"] },
  { canonical: "react", aliases: ["react", "react.js", "reactjs"] },
  { canonical: "next.js", aliases: ["next.js", "nextjs", "next js"] },
  { canonical: "node.js", aliases: ["node.js", "nodejs", "node js"] },
  { canonical: "postgresql", aliases: ["postgresql", "postgres"] },
  { canonical: "tailwind css", aliases: ["tailwind css", "tailwind"] },
  { canonical: "machine learning", aliases: ["machine learning", "ml"] },
  { canonical: "aws", aliases: ["aws", "amazon web services"] },
] as const;

type EmailStatus = keyof typeof EMAIL_STATUS_POINTS;
type Reason = { points: number; text: string };

export type ScoreBreakdown = {
  contact_quality: number;
  email_status: number;
  india: number;
  skill_overlap: number;
  preferences: number;
  stage_and_funding: number;
};

export type DetailedStartupScore = {
  score: number;
  reasons: string[];
  breakdown: ScoreBreakdown;
};

function hasValue<T extends Record<string, number>>(
  values: T,
  key: string,
): key is keyof T & string {
  return Object.prototype.hasOwnProperty.call(values, key);
}

function normalize(value: string | null | undefined): string {
  return value?.trim().toLowerCase() ?? "";
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function findToken(text: string, terms: readonly string[]): string | null {
  for (const term of terms) {
    const expression = new RegExp(
      `(^|[^A-Za-z0-9])(${escapeRegExp(term)})(?=$|[^A-Za-z0-9])`,
      "i",
    );
    const match = expression.exec(text);
    if (match) return match[2];
  }
  return null;
}

function getEmailStatus(
  startup: Pick<Startup, "smtp_status" | "email_confidence">,
): EmailStatus | null {
  const smtpStatus = normalize(startup.smtp_status);
  if (hasValue(EMAIL_STATUS_POINTS, smtpStatus)) return smtpStatus;

  const confidence = normalize(startup.email_confidence);
  return hasValue(EMAIL_STATUS_POINTS, confidence) ? confidence : null;
}

export function isInvalidStartupEmail(
  startup: Pick<Startup, "smtp_status" | "email_confidence">,
): boolean {
  const status = getEmailStatus(startup);
  return status === "invalid" || status === "no_mx";
}

function getContactQuality(
  startup: Pick<Startup, "contact_quality" | "role">,
): string {
  const quality = normalize(startup.contact_quality);
  if (hasValue(CONTACT_QUALITY_POINTS, quality)) return quality;

  const role = normalize(startup.role);
  if (/\bco[- ]?founder\b|\bfounder\b/.test(role)) return "founder";
  if (role.includes("team member")) return "team";
  return "";
}

export function isFounderContact(
  startup: Pick<Startup, "contact_quality" | "role">,
): boolean {
  return getContactQuality(startup) === "founder";
}

function getSkillAliases(skill: string): readonly string[] {
  const group = TECH_SYNONYMS.find(({ aliases }) =>
    aliases.some((alias) => findToken(skill, [alias]) !== null),
  );
  return group?.aliases ?? [skill];
}

function getSkillMatches(
  profile: Profile,
  startup: Startup,
): Array<{ skill: string; evidence: string; source: string }> {
  const description = startup.what ?? "";
  const sector = startup.sector ?? "";
  const seen = new Set<string>();
  const matches: Array<{ skill: string; evidence: string; source: string }> = [];

  for (const skill of profile.skills ?? []) {
    const trimmedSkill = skill.trim();
    if (!trimmedSkill) continue;

    const aliases = getSkillAliases(trimmedSkill);
    const canonical =
      TECH_SYNONYMS.find(({ aliases: candidates }) =>
        candidates.some((alias) => findToken(trimmedSkill, [alias]) !== null),
      )?.canonical ?? normalize(trimmedSkill);
    if (seen.has(canonical)) continue;

    const descriptionMatch = findToken(description, aliases);
    const sectorMatch = descriptionMatch ? null : findToken(sector, aliases);
    const evidence = descriptionMatch ?? sectorMatch;
    if (!evidence) continue;

    seen.add(canonical);
    matches.push({
      skill: trimmedSkill,
      evidence,
      source: descriptionMatch ? "product description" : "sector",
    });
  }
  return matches;
}

function getPreferenceMatch(
  preferences: string[] | null,
  values: Array<string | null>,
): { preference: string; evidence: string } | null {
  for (const preference of preferences ?? []) {
    const trimmedPreference = preference.trim();
    if (!trimmedPreference) continue;
    for (const value of values) {
      if (!value) continue;
      const evidence = findToken(value, [trimmedPreference]);
      if (evidence) return { preference: trimmedPreference, evidence };
    }
  }
  return null;
}

function getStageFit(profile: Profile, startup: Startup): string | null {
  const normalizedStage = normalize(startup.stage).replace(/[-_]/g, " ");
  const earlyStage =
    /\b(?:pre seed|seed|series a|early stage)\b/.test(normalizedStage);
  const growthStage =
    /\b(?:series [b-z]|growth|late stage)\b/.test(normalizedStage);
  if (!earlyStage && !growthStage) return null;

  const roles = profile.target_roles ?? [];
  const targetRole = roles.find((role) => {
    const normalizedRole = normalize(role).replace(/[-_]/g, " ");
    return earlyStage
      ? /\b(?:intern|graduate|junior|entry level|new grad|student)\b/.test(
          normalizedRole,
        )
      : /\b(?:senior|lead|staff|principal|director)\b/.test(normalizedRole);
  });
  return targetRole ?? null;
}

function isRecentFunding(fundingDate: string | null): boolean {
  if (!fundingDate?.trim()) return false;
  const timestamp = Date.parse(fundingDate);
  if (Number.isNaN(timestamp)) return false;

  const age = Date.now() - timestamp;
  return age >= 0 && age <= 2 * 365 * 24 * 60 * 60 * 1000;
}

export function scoreStartup(
  profile: Profile,
  startup: Startup,
): { score: number; reasons: string[] } {
  const { score, reasons } = scoreStartupDetailed(profile, startup);
  return { score, reasons };
}

export function scoreStartupDetailed(
  profile: Profile,
  startup: Startup,
): DetailedStartupScore {
  const reasons: Reason[] = [];
  const breakdown: ScoreBreakdown = {
    contact_quality: 0,
    email_status: 0,
    india: 0,
    skill_overlap: 0,
    preferences: 0,
    stage_and_funding: 0,
  };
  const add = (
    category: keyof ScoreBreakdown,
    points: number,
    text: string,
  ) => {
    breakdown[category] += points;
    reasons.push({ points, text });
  };

  const contactQuality = getContactQuality(startup);
  const contactPoints = CONTACT_QUALITY_POINTS[contactQuality];
  if (contactPoints !== undefined) {
    const contactReason =
      contactQuality === "founder"
        ? "This is a founder contact."
        : contactQuality === "team"
          ? "This contact is listed as a team member."
          : "This is a general contact.";
    add("contact_quality", contactPoints, contactReason);
  }

  const emailStatus = getEmailStatus(startup);
  if (emailStatus) {
    const statusReasons: Record<EmailStatus, string> = {
      valid: "The email is marked valid.",
      catch_all: "The email domain is marked catch-all.",
      unknown: "The email status is unknown.",
      invalid: "The email is marked invalid.",
      no_mx: "The email domain has no MX record.",
    };
    add(
      "email_status",
      EMAIL_STATUS_POINTS[emailStatus],
      statusReasons[emailStatus],
    );
  }

  if (startup.is_india === true) {
    add("india", 15, "The startup is marked as based in India.");
  }

  const skillMatches = getSkillMatches(profile, startup);
  const skillPoints = Math.min(25, skillMatches.length * 9);
  if (skillPoints > 0) {
    const listedMatches = skillMatches.slice(0, 3);
    for (const match of listedMatches) {
      reasons.push({
        points: 9,
        text: `Your ${match.skill} skill appears in their ${match.source} as ${match.evidence}.`,
      });
    }
    breakdown.skill_overlap += skillPoints;
    reasons[reasons.length - 1].points += skillPoints - listedMatches.length * 9;
  }

  const sectorMatch = getPreferenceMatch(profile.preferred_sectors, [
    startup.sector,
    startup.what,
  ]);
  if (sectorMatch) {
    add(
      "preferences",
      10,
      `Your preferred sector ${sectorMatch.preference} appears in their startup details as ${sectorMatch.evidence}.`,
    );
  }

  const cityMatch = getPreferenceMatch(profile.cities, [startup.location]);
  if (cityMatch) {
    add(
      "preferences",
      5,
      `${cityMatch.evidence} matches one of your preferred cities.`,
    );
  }

  const stageFit = getStageFit(profile, startup);
  if (stageFit && startup.stage) {
    add(
      "stage_and_funding",
      2,
      `Your target role ${stageFit} may suit a ${startup.stage}-stage startup.`,
    );
  }
  if (isRecentFunding(startup.funding_date)) {
    add(
      "stage_and_funding",
      3,
      `Their listed funding date, ${startup.funding_date?.trim()}, is within the last two years.`,
    );
  }

  const orderedReasons = reasons
    .sort((left, right) => Math.abs(right.points) - Math.abs(left.points))
    .map(({ text }) => text);
  return {
    score: Math.max(
      0,
      Math.min(
        100,
        Math.round(
          Object.values(breakdown).reduce((total, points) => total + points, 0),
        ),
      ),
    ),
    reasons: orderedReasons,
    breakdown,
  };
}
