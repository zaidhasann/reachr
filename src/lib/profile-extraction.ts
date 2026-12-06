import type {
  EducationFact,
  ExperienceFact,
  ProjectFact,
} from "@/types";
import { extractSkills } from "@/lib/skills";

export type ExtractedProfileFacts = {
  full_name: string;
  email: string;
  education: EducationFact[];
  experience: ExperienceFact[];
  projects: ProjectFact[];
  skills: string[];
  interests: string[];
  raw_text: string;
};

type SectionName = "education" | "experience" | "projects" | "skills" | "interests";

const SECTION_NAMES: Record<string, SectionName> = {
  education: "education",
  "academic background": "education",
  experience: "experience",
  "work experience": "experience",
  "professional experience": "experience",
  "work history": "experience",
  employment: "experience",
  projects: "projects",
  "personal projects": "projects",
  "technical skills": "skills",
  skills: "skills",
  interests: "interests",
  "areas of interest": "interests",
};

const OTHER_HEADINGS = new Set([
  "summary",
  "professional summary",
  "objective",
  "resume",
  "curriculum vitae",
  "cv",
  "certifications",
  "awards",
  "awards and honors",
  "achievements",
  "publications",
  "references",
  "languages",
  "volunteer experience",
  "leadership",
]);

const DATE_RANGE =
  /\b(?:(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\s+)?(?:19|20)\d{2}(?:\s*(?:-|–|—|to)\s*(?:(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\s+)?(?:(?:19|20)\d{2}|present|current))?/gi;
const DEGREE_PATTERN =
  /\b(?:bachelor|master|b\.?tech|b\.?e\.?|m\.?tech|m\.?s\.?|m\.?sc|b\.?sc|mba|ph\.?d|doctorate|diploma|associate)\b/i;
const ROLE_PATTERN =
  /\b(?:engineer|developer|analyst|manager|designer|intern|consultant|scientist|lead|director|founder|associate|specialist|architect|researcher|product|marketing|sales|operations|administrator|executive|teacher|professor)\b/i;
const INSTITUTION_PATTERN =
  /\b(?:university|college|institute|school|academy|polytechnic|iit|nit)\b/i;
const PROJECT_BULLET_PATTERN = /^\s*(?:[•·*]\s+|[-–—]\s+|\d+[\.)]\s+)/;
const PROJECT_LINK_LABEL_PATTERN = /\s+(?:live\s+demo|demo|github(?:\s+repo)?)$/i;

function stripBullet(line: string): string {
  return line.replace(/^\s*(?:[•·*]\s+|[-–—]\s+|\d+[\.)]\s+)/, "").trim();
}

function headingFor(line: string): SectionName | "other" | null {
  const normalized = stripBullet(line)
    .replace(/[:|]+$/, "")
    .trim()
    .toLowerCase();
  const sectionName = SECTION_NAMES[normalized];
  if (sectionName) return sectionName;
  if (OTHER_HEADINGS.has(normalized)) return "other";

  const trimmed = line.trim();
  if (
    trimmed.length <= 40 &&
    /^[A-Z][A-Z\s&/|()-]{2,}$/.test(trimmed) &&
    /[A-Z]/.test(trimmed)
  ) {
    return "other";
  }
  return null;
}

function collectSections(text: string): Record<SectionName, string[]> {
  const sections: Record<SectionName, string[]> = {
    education: [],
    experience: [],
    projects: [],
    skills: [],
    interests: [],
  };
  let currentSection: SectionName | null = null;

  for (const line of text.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed) continue;

    const heading = headingFor(trimmed);
    if (heading === "other") {
      currentSection = null;
    } else if (heading) {
      currentSection = heading;
    } else if (currentSection) {
      sections[currentSection].push(
        currentSection === "projects" ? trimmed : stripBullet(trimmed),
      );
    }
  }
  return sections;
}

function extractDateLabels(text: string): string {
  const labels: string[] = [];
  DATE_RANGE.lastIndex = 0;
  let match = DATE_RANGE.exec(text);
  while (match) {
    const label = match[0].trim();
    if (!labels.includes(label)) labels.push(label);
    match = DATE_RANGE.exec(text);
  }
  DATE_RANGE.lastIndex = 0;
  return labels.join(" – ");
}

function groupByDates(
  lines: string[],
  beginsRecord: (line: string) => boolean,
): string[][] {
  const groups: string[][] = [];
  for (const line of lines) {
    const hasDate = extractDateLabels(line).length > 0;
    const currentGroup = groups[groups.length - 1];
    const currentHasDate =
      currentGroup?.some((groupLine) => extractDateLabels(groupLine).length > 0) ??
      false;
    if (
      !currentGroup ||
      (currentHasDate && (hasDate || beginsRecord(line)))
    ) {
      groups.push([]);
    }
    groups[groups.length - 1].push(line);
  }
  return groups;
}

function extractEducation(lines: string[]): EducationFact[] {
  return groupByDates(
    lines,
    (line) => INSTITUTION_PATTERN.test(line) || DEGREE_PATTERN.test(line),
  )
    .map((group) => {
      const institution =
        group.find((line) => INSTITUTION_PATTERN.test(line)) ??
        group.find((line) => !DEGREE_PATTERN.test(line) && !extractDateLabels(line)) ??
        "";
      const degree = group.find((line) => DEGREE_PATTERN.test(line)) ?? "";
      const years = extractDateLabels(group.join(" "));
      return { institution, degree, years };
    })
    .filter(({ institution, degree, years }) => institution || degree || years);
}

function extractExperience(lines: string[]): ExperienceFact[] {
  return groupByDates(lines, (line) => ROLE_PATTERN.test(line))
    .map((group) => {
      const roleLine = group.find((line) => ROLE_PATTERN.test(line)) ?? "";
      const atIndex = roleLine.toLowerCase().lastIndexOf(" at ");
      const role = atIndex >= 0 ? roleLine.slice(0, atIndex).trim() : roleLine;
      const dates = extractDateLabels(group.join(" "));
      let company =
        group.find(
          (line) =>
            line !== roleLine &&
            !extractDateLabels(line) &&
            !ROLE_PATTERN.test(line),
        ) ?? "";

      if (!company && roleLine) {
        if (atIndex >= 0) {
          company = roleLine.slice(atIndex + 4).replace(DATE_RANGE, "").trim();
        }
      }

      return { company, role, dates };
    })
    .filter(({ company, role, dates }) => company || role || dates);
}

function extractProjects(lines: string[]): ProjectFact[] {
  const projects: ProjectFact[] = [];
  let current: {
    name: string;
    titleDescription: string;
    bulletDescription: string;
    hasBulletDescription: boolean;
    capturingBullet: boolean;
  } | null = null;

  function finishProject() {
    if (!current) return;
    const name = current.name.trim();
    const description = (
      current.bulletDescription || current.titleDescription
    ).trim();
    if (name) projects.push({ name, description });
  }

  function isTechnologyStack(line: string): boolean {
    const technologies = line.split(",").map((part) => part.trim());
    return (
      technologies.length >= 3 &&
      technologies.every((technology) => technology.length > 0 && technology.length <= 45) &&
      !/[.!?]$/.test(line) &&
      extractSkills(line).length >= 2
    );
  }

  for (const rawLine of lines) {
    const hasBullet = PROJECT_BULLET_PATTERN.test(rawLine);
    const line = stripBullet(rawLine);
    if (!line) continue;

    const heading = line.match(/^(.{2,80}?)\s+(?:—|–|-|:|\|)\s+(.+)$/);
    if (heading) {
      finishProject();
      current = {
        name: heading[1].trim(),
        titleDescription: heading[2]
          .replace(PROJECT_LINK_LABEL_PATTERN, "")
          .trim(),
        bulletDescription: "",
        hasBulletDescription: false,
        capturingBullet: false,
      };
      continue;
    }

    if (isTechnologyStack(line)) continue;
    if (!current) {
      current = {
        name: line,
        titleDescription: "",
        bulletDescription: "",
        hasBulletDescription: false,
        capturingBullet: false,
      };
      continue;
    }

    if (hasBullet) {
      if (!current.hasBulletDescription) {
        current.bulletDescription = line;
        current.hasBulletDescription = true;
        current.capturingBullet = true;
      } else {
        current.capturingBullet = false;
      }
      continue;
    }

    if (current.capturingBullet) {
      current.bulletDescription = `${current.bulletDescription} ${line}`.trim();
    } else if (!current.hasBulletDescription && !current.titleDescription) {
      current.titleDescription = line;
    }
  }

  finishProject();
  return projects;
}

function extractInterests(lines: string[]): string[] {
  return lines
    .flatMap((line) => stripBullet(line).split(/[,;|]/))
    .map((interest) => interest.trim())
    .filter((interest, index, interests) => {
      return (
        interest.length > 0 &&
        interest.length <= 100 &&
        interests.indexOf(interest) === index
      );
    });
}

function extractFullName(lines: string[]): string {
  for (const line of lines.slice(0, 12)) {
    const candidate = line.trim();
    if (
      candidate.length <= 60 &&
      /^[A-Za-z\u00C0-\u024F][A-Za-z\u00C0-\u024F .'-]{1,59}$/.test(candidate) &&
      !headingFor(candidate) &&
      !DEGREE_PATTERN.test(candidate)
    ) {
      return candidate;
    }
  }
  return "";
}

export function extractDeterministicProfile(text: string): ExtractedProfileFacts {
  const lines = text.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
  const sections = collectSections(text);
  const email = text.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i)?.[0] ?? "";

  return {
    full_name: extractFullName(lines),
    email: email.toLowerCase(),
    education: extractEducation(sections.education),
    experience: extractExperience(sections.experience),
    projects: extractProjects(sections.projects),
    skills: extractSkills(text),
    interests: extractInterests(sections.interests),
    raw_text: text,
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function readString(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function normalizeText(value: string): string {
  return value.toLowerCase().replace(/\s+/g, " ").trim();
}

function areGroundedValues(source: string, values: string[]): boolean {
  const normalizedSource = normalizeText(source);
  const facts = values.filter(Boolean);
  return (
    facts.length > 0 &&
    facts.every((fact) => normalizedSource.includes(normalizeText(fact)))
  );
}

function readEducation(value: unknown): EducationFact[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item): EducationFact[] => {
    if (!isRecord(item)) return [];
    return [
      {
        institution: readString(item.institution),
        degree: readString(item.degree),
        years: readString(item.years),
      },
    ];
  });
}

function readExperience(value: unknown): ExperienceFact[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item): ExperienceFact[] => {
    if (!isRecord(item)) return [];
    return [
      {
        company: readString(item.company),
        role: readString(item.role),
        dates: readString(item.dates),
      },
    ];
  });
}

function readProjects(value: unknown): ProjectFact[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item): ProjectFact[] => {
    if (!isRecord(item)) return [];
    return [
      {
        name: readString(item.name),
        description: readString(item.description),
      },
    ];
  });
}

function readInterests(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item): string[] => {
    const interest = readString(item);
    return interest ? [interest] : [];
  });
}

export function mergeGroundedOllamaProfile(
  candidate: unknown,
  sourceText: string,
  fallback: ExtractedProfileFacts,
): ExtractedProfileFacts {
  if (!isRecord(candidate)) return fallback;
  const candidateName = readString(candidate.full_name);
  const candidateEmail = readString(candidate.email);
  const education = readEducation(candidate.education).filter((fact) =>
    areGroundedValues(sourceText, [
      fact.institution,
      fact.degree,
      fact.years,
    ]),
  );
  const experience = readExperience(candidate.experience).filter((fact) =>
    areGroundedValues(sourceText, [fact.company, fact.role, fact.dates]),
  );
  const projects = readProjects(candidate.projects).filter((fact) =>
    areGroundedValues(sourceText, [fact.name, fact.description]),
  );
  const interests = readInterests(candidate.interests).filter((interest) =>
    normalizeText(sourceText).includes(normalizeText(interest)),
  );
  const normalizedSource = normalizeText(sourceText);

  return {
    ...fallback,
    full_name:
      candidateName && normalizedSource.includes(normalizeText(candidateName))
        ? candidateName
        : fallback.full_name,
    email:
      candidateEmail &&
      normalizedSource.includes(normalizeText(candidateEmail))
        ? candidateEmail.toLowerCase()
        : fallback.email,
    education: education.length ? education : fallback.education,
    experience: experience.length ? experience : fallback.experience,
    projects: projects.length ? projects : fallback.projects,
    interests: interests.length ? interests : fallback.interests,
  };
}

export async function extractWithOllama(
  sourceText: string,
  fallback: ExtractedProfileFacts,
  ollamaUrl: string,
  model: string,
): Promise<ExtractedProfileFacts> {
  const endpoint = new URL("/api/generate", ollamaUrl);
  const response = await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    signal: AbortSignal.timeout(20_000),
    body: JSON.stringify({
      model,
      stream: false,
      format: "json",
      options: { temperature: 0 },
      prompt: [
        "Extract profile facts from the CV below. Use only facts explicitly stated in the CV; do not infer missing facts.",
        "Return a JSON object with full_name, email, education [{institution,degree,years}], experience [{company,role,dates}], projects [{name,description}], skills [], and interests []. Use empty strings or arrays when a fact is absent.",
        "Keep extracted phrases close to the source wording.",
        "CV text begins:",
        sourceText,
        "CV text ends.",
      ].join("\n\n"),
    }),
  });
  if (!response.ok) {
    throw new Error(`Ollama returned HTTP ${response.status}`);
  }

  const responseBody: unknown = await response.json();
  if (!isRecord(responseBody) || typeof responseBody.response !== "string") {
    throw new Error("Ollama response did not contain generated JSON");
  }

  let candidate: unknown;
  try {
    candidate = JSON.parse(responseBody.response) as unknown;
  } catch {
    throw new Error("Ollama returned invalid JSON");
  }

  return mergeGroundedOllamaProfile(candidate, sourceText, fallback);
}
