import type { ExperienceFact, ProjectFact } from "@/types";

export type EmailDraftFacts = {
  company: string;
  founderName: string | null;
  fullName: string | null;
  targetRoles: string[];
  skills: string[];
  experience: ExperienceFact[];
  projects: ProjectFact[];
  what: string | null;
};

export type EmailDraft = {
  subject: string;
  body: string;
};

function present(value: string | null | undefined): string | null {
  const trimmed = value?.trim();
  return trimmed || null;
}

export function createEmailDraft(facts: EmailDraftFacts): EmailDraft {
  const company = present(facts.company) ?? "the startup";
  const fullName = present(facts.fullName);
  const founderName = present(facts.founderName);
  const targetRoles = facts.targetRoles
    .map((role) => role.trim())
    .filter(Boolean);
  const skills = facts.skills.map((skill) => skill.trim()).filter(Boolean);
  const companyDescription = present(facts.what);
  const experience = facts.experience.filter(
    ({ company: employer, role, dates }) =>
      present(employer) || present(role) || present(dates),
  );
  const projects = facts.projects.filter(
    ({ name, description }) => present(name) || present(description),
  );

  const paragraphs = [
    fullName
      ? `My name is ${fullName}.`
      : `I am reaching out about opportunities at ${company}.`,
  ];

  if (targetRoles.length > 0) {
    paragraphs.push(`I am exploring ${targetRoles.join(", ")} roles.`);
  }
  if (companyDescription) {
    paragraphs.push(
      `I saw this description for ${company}: ${companyDescription}`,
    );
  }
  if (experience.length > 0) {
    const experienceText = experience
      .map(({ role, company: employer, dates }) => {
        const roleText = present(role) ?? "Experience";
        const employerText = present(employer);
        const datesText = present(dates);
        return `${roleText}${employerText ? ` at ${employerText}` : ""}${
          datesText ? ` (${datesText})` : ""
        }`;
      })
      .join("; ");
    paragraphs.push(`My profile lists this experience: ${experienceText}.`);
  }
  if (skills.length > 0) {
    paragraphs.push(`My profile lists these skills: ${skills.join(", ")}.`);
  }
  if (projects.length > 0) {
    const projectText = projects
      .map(({ name, description }) =>
        [present(name), present(description)].filter(Boolean).join(": "),
      )
      .join("; ");
    paragraphs.push(`My profile lists these projects: ${projectText}.`);
  }
  paragraphs.push(
    "Would you be open to a brief conversation about potential opportunities?",
  );

  const closing = fullName ? `Best,\n${fullName}` : "Best,";
  return {
    subject: `Interest in opportunities at ${company}`,
    body: [`Hi ${founderName ?? "there"},`, "", ...paragraphs, "", closing].join(
      "\n",
    ),
  };
}
