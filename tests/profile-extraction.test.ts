import assert from "node:assert/strict";
import { test } from "node:test";
import {
  extractDeterministicProfile,
  mergeGroundedOllamaProfile,
} from "../src/lib/profile-extraction";
import {
  GET as getProfile,
  POST as saveProfile,
} from "../src/app/api/profile/route";
import { POST as parseProfile } from "../src/app/api/profile/parse/route";

const cv = [
  "Asha Rao",
  "asha.rao@example.com",
  "EDUCATION",
  "B.Tech Computer Science",
  "Indian Institute of Technology Bombay",
  "2020 - 2024",
  "EXPERIENCE",
  "Software Engineer at Acme Labs",
  "Jan 2024 - Present",
  "PROJECTS",
  "Reachr - Built a platform for organizing job outreach.",
  "SKILLS",
  "TypeScript, React, Python",
  "INTERESTS",
  "Climate tech, hiking",
].join("\n");

function makePdf(lines: string[]): Buffer {
  const escapePdfText = (text: string) =>
    text.replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");
  const textOperations = lines
    .map(
      (line, index) =>
        `${index === 0 ? "" : "0 -18 Td "}(${escapePdfText(line)}) Tj`,
    )
    .join("\n");
  const stream = `BT /F1 12 Tf 72 720 Td\n${textOperations}\nET`;
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
    `<< /Length ${Buffer.byteLength(stream)} >>\nstream\n${stream}\nendstream`,
  ];

  let pdf = "%PDF-1.4\n";
  const offsets = [0];
  for (let index = 0; index < objects.length; index += 1) {
    offsets.push(Buffer.byteLength(pdf));
    pdf += `${index + 1} 0 obj\n${objects[index]}\nendobj\n`;
  }
  const xrefOffset = Buffer.byteLength(pdf);
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  pdf += offsets
    .slice(1)
    .map((offset) => `${offset.toString().padStart(10, "0")} 00000 n \n`)
    .join("");
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;
  return Buffer.from(pdf, "ascii");
}

function validProfilePayload(): Record<string, unknown> {
  return {
    id: "00000000-0000-4000-8000-000000000001",
    full_name: "Test User",
    email: "test@example.com",
    education: [{ institution: "Example College", degree: "BSc", years: "2020" }],
    experience: [{ company: "Example Co", role: "Engineer", dates: "2021" }],
    projects: [{ name: "Example Project", description: "A test project." }],
    target_roles: ["Engineer"],
    preferred_sectors: ["Technology"],
    cities: ["Bengaluru"],
    skills: ["TypeScript"],
    interests: ["Startups"],
    raw_text: "CV text",
  };
}

function profileRequest(payload: unknown): Request {
  return new Request("http://localhost/api/profile", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(payload),
  });
}

test("extracts profile facts from CV sections without adding details", () => {
  const facts = extractDeterministicProfile(cv);

  assert.equal(facts.full_name, "Asha Rao");
  assert.equal(facts.email, "asha.rao@example.com");
  assert.deepEqual(facts.education[0], {
    institution: "Indian Institute of Technology Bombay",
    degree: "B.Tech Computer Science",
    years: "2020 - 2024",
  });
  assert.deepEqual(facts.experience[0], {
    company: "Acme Labs",
    role: "Software Engineer",
    dates: "Jan 2024 - Present",
  });
  assert.deepEqual(facts.projects[0], {
    name: "Reachr",
    description: "Built a platform for organizing job outreach.",
  });
  assert.deepEqual(facts.skills, ["TypeScript", "Python", "React"]);
  assert.deepEqual(facts.interests, ["Climate tech", "hiking"]);
});

test("profile API rejects invalid IDs and malformed profile fields", async () => {
  const invalidGet = await getProfile(
    new Request("http://localhost/api/profile?id=invalid"),
  );
  assert.equal(invalidGet.status, 400);

  const invalidId = await saveProfile(
    profileRequest({ ...validProfilePayload(), id: "invalid" }),
  );
  assert.equal(invalidId.status, 400);

  const invalidArray = await saveProfile(
    profileRequest({ ...validProfilePayload(), skills: ["TypeScript", 42] }),
  );
  assert.equal(invalidArray.status, 400);
  assert.deepEqual(await invalidArray.json(), {
    error: "skills[1] must be text.",
  });

  const overlongProject = await saveProfile(
    profileRequest({
      ...validProfilePayload(),
      projects: [{ name: "x".repeat(501), description: "" }],
    }),
  );
  assert.equal(overlongProject.status, 400);
  assert.deepEqual(await overlongProject.json(), {
    error: "projects[0].name must be 500 characters or fewer.",
  });
});

test("groups project headings, technology stacks, and wrapped bullet descriptions", () => {
  const facts = extractDeterministicProfile(
    [
      "PROJECTS",
      "Skill Swap – Skill Exchange Platform Live Demo",
      "React.js, Vite, Node.js, Express, MongoDB Atlas, Socket.io, JWT",
      "• Built a full-stack MERN platform where users exchange skills without monetary transactions, with skill listings",
      "and request management.",
      "• Implemented secure JWT authentication and RESTful APIs for scalable data handling.",
      "• Added real-time one-to-one chat with Socket.io.",
      "CivicFix – AI Agent for Civic Issue Reporting Live Demo",
      "Python, FastAPI, LangGraph, RAG, Next.js, Node.js/Express, MongoDB Atlas, Docker, GitHub Actions",
      "Club Manch – Club & Event Management Platform Live Demo",
      "Next.js, TypeScript, REST APIs, Server-Side Rendering",
      "• Built a full-stack platform with role-based access control and admin",
      "dashboards.",
      "EDUCATION",
    ].join("\n"),
  );

  assert.deepEqual(facts.projects, [
    {
      name: "Skill Swap",
      description:
        "Built a full-stack MERN platform where users exchange skills without monetary transactions, with skill listings and request management.",
    },
    {
      name: "CivicFix",
      description: "AI Agent for Civic Issue Reporting",
    },
    {
      name: "Club Manch",
      description:
        "Built a full-stack platform with role-based access control and admin dashboards.",
    },
  ]);
});

test("rejects Ollama facts that are not present in the CV", () => {
  const facts = extractDeterministicProfile(cv);
  const improved = mergeGroundedOllamaProfile(
    {
      full_name: "Asha Rao",
      email: "asha.rao@example.com",
      education: [
        {
          institution: "Harvard University",
          degree: "B.Tech Computer Science",
          years: "2020 - 2024",
        },
      ],
      experience: [
        {
          company: "Acme Labs",
          role: "Software Engineer",
          dates: "Jan 2024 - Present",
        },
      ],
      projects: [
        {
          name: "Reachr",
          description: "Built a platform for organizing job outreach.",
        },
      ],
      interests: ["Climate tech", "hiking", "venture capital"],
    },
    cv,
    facts,
  );

  assert.deepEqual(improved.education, facts.education);
  assert.deepEqual(improved.experience, facts.experience);
  assert.deepEqual(improved.projects, facts.projects);
  assert.deepEqual(improved.interests, facts.interests);
});

test("keeps consecutive education and experience entries separate", () => {
  const facts = extractDeterministicProfile(
    [
      "Resume",
      "Asha Rao",
      "EDUCATION",
      "State University",
      "Bachelor of Arts",
      "2018 - 2022",
      "National Institute of Technology",
      "Master of Science",
      "2022 - 2024",
      "EXPERIENCE",
      "Software Engineer",
      "Acme Labs",
      "2020 - 2022",
      "Product Analyst",
      "Beta Analytics",
      "2022 - 2024",
    ].join("\n"),
  );

  assert.equal(facts.full_name, "Asha Rao");
  assert.equal(facts.education.length, 2);
  assert.equal(facts.education[1].institution, "National Institute of Technology");
  assert.equal(facts.education[1].degree, "Master of Science");
  assert.equal(facts.experience.length, 2);
  assert.equal(facts.experience[1].company, "Beta Analytics");
  assert.equal(facts.experience[1].role, "Product Analyst");
});

test("parses a PDF upload through the profile API", async () => {
  const previousOllamaUrl = process.env.OLLAMA_URL;
  delete process.env.OLLAMA_URL;

  try {
    const formData = new FormData();
    formData.set(
      "file",
      new File(
        [
          makePdf([
            "Asha Rao",
            "asha.rao@example.com",
            "SKILLS",
            "TypeScript, React",
          ]).toString("ascii"),
        ],
        "cv.pdf",
        { type: "application/pdf" },
      ),
    );
    const response = await parseProfile(
      new Request("http://localhost/api/profile/parse", {
        method: "POST",
        body: formData,
      }),
    );
    const result = (await response.json()) as {
      facts?: { full_name?: string; email?: string };
      extraction?: string;
      error?: string;
    };

    assert.equal(response.status, 200, result.error);
    assert.equal(result.facts?.full_name, "Asha Rao");
    assert.equal(result.facts?.email, "asha.rao@example.com");
    assert.equal(result.extraction, "deterministic");
  } finally {
    if (previousOllamaUrl === undefined) {
      delete process.env.OLLAMA_URL;
    } else {
      process.env.OLLAMA_URL = previousOllamaUrl;
    }
  }
});
