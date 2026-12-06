const SKILL_KEYWORDS = [
  { name: "TypeScript", keywords: ["typescript"] },
  { name: "JavaScript", keywords: ["javascript"] },
  { name: "Python", keywords: ["python"] },
  { name: "Java", keywords: ["java"] },
  { name: "C#", keywords: ["c#"] },
  { name: "C++", keywords: ["c++"] },
  { name: "SQL", keywords: ["sql"] },
  { name: "PostgreSQL", keywords: ["postgresql", "postgres"] },
  { name: "Supabase", keywords: ["supabase"] },
  { name: "Next.js", keywords: ["next.js", "nextjs"] },
  { name: "React", keywords: ["react"] },
  { name: "Node.js", keywords: ["node.js", "nodejs"] },
  { name: "Express", keywords: ["express.js", "express"] },
  { name: "HTML", keywords: ["html"] },
  { name: "CSS", keywords: ["css"] },
  { name: "Tailwind CSS", keywords: ["tailwind css", "tailwind"] },
  { name: "AWS", keywords: ["aws", "amazon web services"] },
  { name: "Azure", keywords: ["azure"] },
  { name: "Google Cloud", keywords: ["google cloud", "gcp"] },
  { name: "Docker", keywords: ["docker"] },
  { name: "Kubernetes", keywords: ["kubernetes"] },
  { name: "Git", keywords: ["git"] },
  { name: "REST APIs", keywords: ["rest api", "rest apis"] },
  { name: "GraphQL", keywords: ["graphql"] },
  { name: "Machine Learning", keywords: ["machine learning"] },
  { name: "TensorFlow", keywords: ["tensorflow"] },
  { name: "PyTorch", keywords: ["pytorch"] },
  { name: "Pandas", keywords: ["pandas"] },
  { name: "NumPy", keywords: ["numpy"] },
  { name: "Figma", keywords: ["figma"] },
  { name: "Excel", keywords: ["excel", "microsoft excel"] },
  { name: "Tableau", keywords: ["tableau"] },
  { name: "Power BI", keywords: ["power bi"] },
  { name: "Agile", keywords: ["agile"] },
  { name: "Scrum", keywords: ["scrum"] },
] as const;

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function containsKeyword(text: string, keyword: string): boolean {
  const expression = new RegExp(
    `(^|[^A-Za-z0-9])${escapeRegExp(keyword)}($|[^A-Za-z0-9])`,
    "i",
  );
  return expression.test(text);
}

export function extractSkills(text: string): string[] {
  return SKILL_KEYWORDS.filter(({ keywords }) =>
    keywords.some((keyword) => containsKeyword(text, keyword)),
  ).map(({ name }) => name);
}
