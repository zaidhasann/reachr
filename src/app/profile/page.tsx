"use client";

import { useEffect, useState } from "react";
import Toast from "@/components/toast";
import { getOrCreateProfileId } from "@/lib/profile-id";
import type {
  EducationFact,
  ExperienceFact,
  Profile,
  ProjectFact,
} from "@/types";
import type { ExtractedProfileFacts } from "@/lib/profile-extraction";

type ProfileForm = {
  full_name: string;
  email: string;
  education: EducationFact[];
  experience: ExperienceFact[];
  projects: ProjectFact[];
  target_roles: string[];
  preferred_sectors: string[];
  cities: string[];
  skills: string[];
  interests: string[];
  raw_text: string;
};

const EMPTY_FORM: ProfileForm = {
  full_name: "",
  email: "",
  education: [],
  experience: [],
  projects: [],
  target_roles: [],
  preferred_sectors: [],
  cities: [],
  skills: [],
  interests: [],
  raw_text: "",
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isEducationFact(value: unknown): value is EducationFact {
  return (
    isRecord(value) &&
    typeof value.institution === "string" &&
    typeof value.degree === "string" &&
    typeof value.years === "string"
  );
}

function isExperienceFact(value: unknown): value is ExperienceFact {
  return (
    isRecord(value) &&
    typeof value.company === "string" &&
    typeof value.role === "string" &&
    typeof value.dates === "string"
  );
}

function isProjectFact(value: unknown): value is ProjectFact {
  return (
    isRecord(value) &&
    typeof value.name === "string" &&
    typeof value.description === "string"
  );
}

function hasProjectContent(project: ProjectFact): boolean {
  return Boolean(project.name.trim() || project.description.trim());
}

function isString(value: unknown): value is string {
  return typeof value === "string";
}

function readArray<T>(
  value: unknown,
  isItem: (item: unknown) => item is T,
): T[] {
  return Array.isArray(value) ? value.filter(isItem) : [];
}

function profileToForm(profile: Profile): ProfileForm {
  return {
    full_name: profile.full_name ?? "",
    email: profile.email ?? "",
    education: readArray(profile.education, isEducationFact),
    experience: readArray(profile.experience, isExperienceFact),
    projects: readArray(profile.projects, isProjectFact).filter(hasProjectContent),
    target_roles: readArray(profile.target_roles, isString),
    preferred_sectors: readArray(profile.preferred_sectors, isString),
    cities: readArray(profile.cities, isString),
    skills: readArray(profile.skills, isString),
    interests: readArray(profile.interests, isString),
    raw_text: profile.raw_text ?? "",
  };
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === "string");
}

function isNullableString(value: unknown): value is string | null {
  return value === null || typeof value === "string";
}

function isNullableArray(value: unknown): boolean {
  return value === null || Array.isArray(value);
}

function isProfile(value: unknown): value is Profile {
  return (
    isRecord(value) &&
    typeof value.id === "string" &&
    isNullableString(value.full_name) &&
    isNullableString(value.email) &&
    isNullableArray(value.education) &&
    isNullableArray(value.experience) &&
    isNullableArray(value.projects) &&
    isNullableArray(value.target_roles) &&
    isNullableArray(value.preferred_sectors) &&
    isNullableArray(value.cities) &&
    isNullableArray(value.skills) &&
    isNullableArray(value.interests) &&
    isNullableString(value.raw_text) &&
    isNullableString(value.created_at)
  );
}

function isExtractedFacts(value: unknown): value is ExtractedProfileFacts {
  if (!isRecord(value)) return false;
  const isFactArray = (items: unknown, keys: string[]) =>
    Array.isArray(items) &&
    items.every(
      (item) =>
        isRecord(item) && keys.every((key) => typeof item[key] === "string"),
    );

  return (
    typeof value.full_name === "string" &&
    typeof value.email === "string" &&
    typeof value.raw_text === "string" &&
    isFactArray(value.education, ["institution", "degree", "years"]) &&
    isFactArray(value.experience, ["company", "role", "dates"]) &&
    isFactArray(value.projects, ["name", "description"]) &&
    isStringArray(value.skills) &&
    isStringArray(value.interests)
  );
}

function readError(error: unknown, fallback: string): string {
  return error instanceof Error ? error.message : fallback;
}

function splitList(value: string): string[] {
  return value
    .split(/[,\n]/)
    .map((item) => item.trim())
    .filter((item) => item.length > 0);
}

function TextField({
  label,
  value,
  onChange,
  type = "text",
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  type?: string;
}) {
  return (
    <label className="block text-sm font-medium text-slate-700">
      {label}
      <input
        className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none transition focus:border-accent focus:ring-2 focus:ring-accent/15"
        type={type}
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
    </label>
  );
}

function ListFieldEditor({
  label,
  value,
  hint,
  onChange,
}: {
  label: string;
  value: string[];
  hint?: string;
  onChange: (value: string[]) => void;
}) {
  return (
    <label className="block text-sm font-medium text-slate-700">
      {label}
      {hint ? (
        <span className="mt-1 block text-xs font-normal text-slate-500">
          {hint}
        </span>
      ) : null}
      <textarea
        className="mt-2 min-h-20 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none transition focus:border-accent focus:ring-2 focus:ring-accent/15"
        value={value.join(", ")}
        onChange={(event) => onChange(splitList(event.target.value))}
      />
    </label>
  );
}

export default function ProfilePage() {
  const [form, setForm] = useState<ProfileForm>(EMPTY_FORM);
  const [loadingProfile, setLoadingProfile] = useState(true);
  const [parsing, setParsing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [extraction, setExtraction] = useState("");
  const [selectedFile, setSelectedFile] = useState("");

  useEffect(() => {
    let active = true;

    async function loadProfile() {
      try {
        const id = getOrCreateProfileId();
        const response = await fetch(
          `/api/profile?id=${encodeURIComponent(id)}`,
          { cache: "no-store" },
        );
        const result: unknown = await response.json();
        if (!response.ok) {
          throw new Error(
            isRecord(result) && typeof result.error === "string"
              ? result.error
              : "Could not load your saved profile. You can still add facts and try again.",
          );
        }
        if (
          !isRecord(result) ||
          !("profile" in result) ||
          (result.profile !== null && !isProfile(result.profile))
        ) {
          throw new Error("The profile API returned an unexpected response.");
        }
        if (active && result.profile) setForm(profileToForm(result.profile));
      } catch (loadError) {
        if (active) {
          setError(
            readError(
              loadError,
              "Could not load your saved profile. You can still add facts and try again.",
            ),
          );
        }
      } finally {
        if (active) setLoadingProfile(false);
      }
    }

    void loadProfile();
    return () => {
      active = false;
    };
  }, []);

  function updateForm<K extends keyof ProfileForm>(
    key: K,
    value: ProfileForm[K],
  ) {
    setForm((current) => ({ ...current, [key]: value }));
    setConfirmed(false);
    setSuccess("");
  }

  function updateEducation(
    index: number,
    key: keyof EducationFact,
    value: string,
  ) {
    updateForm(
      "education",
      form.education.map((fact, factIndex) =>
        factIndex === index ? { ...fact, [key]: value } : fact,
      ),
    );
  }

  function updateExperience(
    index: number,
    key: keyof ExperienceFact,
    value: string,
  ) {
    updateForm(
      "experience",
      form.experience.map((fact, factIndex) =>
        factIndex === index ? { ...fact, [key]: value } : fact,
      ),
    );
  }

  function updateProject(index: number, key: keyof ProjectFact, value: string) {
    updateForm(
      "projects",
      form.projects.map((fact, factIndex) =>
        factIndex === index ? { ...fact, [key]: value } : fact,
      ),
    );
  }

  async function parsePdf(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSuccess("");

    const formElement = event.currentTarget;
    const fileInput = formElement.elements.namedItem("cv");
    const file =
      fileInput instanceof HTMLInputElement ? fileInput.files?.[0] : undefined;
    if (!file) {
      setError("Choose a PDF CV before starting extraction.");
      return;
    }

    const payload = new FormData();
    payload.append("file", file);
    setParsing(true);
    try {
      const response = await fetch("/api/profile/parse", {
        method: "POST",
        body: payload,
      });
      const result: unknown = await response.json();
      if (!response.ok) {
        const message =
          isRecord(result) && typeof result.error === "string"
            ? result.error
            : "Could not extract facts from this PDF.";
        throw new Error(message);
      }
      if (
        !isRecord(result) ||
        !isExtractedFacts(result.facts) ||
        (result.extraction !== "ollama" &&
          result.extraction !== "deterministic")
      ) {
        throw new Error("The profile parser returned an unexpected response.");
      }

      const facts = result.facts;
      if (!isExtractedFacts(facts)) {
        throw new Error("The profile parser returned invalid profile facts.");
      }
      setForm((current) => ({ ...current, ...facts }));
      setExtraction(result.extraction);
      setConfirmed(false);
      setSuccess("CV facts extracted. Review and edit them before saving.");
    } catch (parseError) {
      setError(readError(parseError, "Could not extract facts from this PDF."));
    } finally {
      setParsing(false);
    }
  }

  async function saveProfile() {
    if (!confirmed) return;
    setError("");
    setSuccess("");
    setSaving(true);
    try {
      const id = getOrCreateProfileId();
      const response = await fetch("/api/profile", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          id,
          full_name: form.full_name.trim() || null,
          email: form.email.trim().toLowerCase() || null,
          education: form.education,
          experience: form.experience,
          projects: form.projects.filter(hasProjectContent),
          target_roles: form.target_roles,
          preferred_sectors: form.preferred_sectors,
          cities: form.cities,
          skills: form.skills,
          interests: form.interests,
          raw_text: form.raw_text || null,
        }),
      });
      const result: unknown = await response.json();
      if (!response.ok) {
        throw new Error(
          isRecord(result) && typeof result.error === "string"
            ? result.error
            : "Could not save your profile.",
        );
      }
      if (!isRecord(result) || result.ok !== true) {
        throw new Error("The profile API returned an unexpected response.");
      }
      setSuccess("Your confirmed profile has been saved.");
    } catch (saveError) {
      setError(readError(saveError, "Could not save your profile."));
    } finally {
      setSaving(false);
    }
  }

  function addEducation() {
    updateForm("education", [
      ...form.education,
      { institution: "", degree: "", years: "" },
    ]);
  }

  function addExperience() {
    updateForm("experience", [
      ...form.experience,
      { company: "", role: "", dates: "" },
    ]);
  }

  function addProject() {
    updateForm("projects", [
      ...form.projects,
      { name: "", description: "" },
    ]);
  }

  function removeEntry(
    key: "education" | "experience" | "projects",
    index: number,
  ) {
    if (key === "education") {
      updateForm(
        "education",
        form.education.filter((_, itemIndex) => itemIndex !== index),
      );
    } else if (key === "experience") {
      updateForm(
        "experience",
        form.experience.filter((_, itemIndex) => itemIndex !== index),
      );
    } else {
      updateForm(
        "projects",
        form.projects.filter((_, itemIndex) => itemIndex !== index),
      );
    }
  }

  return (
    <div className="mx-auto max-w-7xl px-5 pb-20 pt-10 sm:px-8 sm:pt-14">
      <header className="mb-8 max-w-3xl">
        <p className="text-sm font-semibold tracking-wide text-fire">
          Your profile
        </p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight text-slate-900 sm:text-4xl">
          Start with facts that are yours.
        </h1>
        <p className="mt-3 text-base leading-7 text-slate-600">
          Add a CV, review the extracted details, and confirm what you want to
          use in future outreach.
        </p>
      </header>

      {error || success ? (
        <div className="fixed bottom-5 right-5 z-50 flex w-[min(100%-2.5rem,28rem)] flex-col gap-2">
          {error ? (
            <Toast kind="error" message={error} onDismiss={() => setError("")} />
          ) : null}
          {success ? (
            <Toast
              kind="success"
              message={success}
              onDismiss={() => setSuccess("")}
            />
          ) : null}
        </div>
      ) : null}

      <div className="grid items-start gap-6 lg:grid-cols-[0.8fr_1.2fr]">
        <aside className="space-y-5">
          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Step 1
            </p>
            <h2 className="mt-2 text-lg font-semibold text-slate-900">
              Upload your CV
            </h2>
            <p className="mt-2 text-sm leading-6 text-slate-600">
              Text-based PDF only, up to 10 MB. Your CV is processed by this
              app; scanned PDFs are not supported.
            </p>
            <form className="mt-5 space-y-4" onSubmit={parsePdf}>
              <label className="block text-sm font-medium text-slate-700">
                PDF file
                <input
                  className="mt-2 block w-full cursor-pointer rounded-xl border border-slate-200 bg-slate-50 text-sm text-slate-600 file:mr-4 file:border-0 file:bg-slate-100 file:px-4 file:py-3 file:text-sm file:font-medium file:text-slate-700 hover:file:bg-slate-200"
                  type="file"
                  name="cv"
                  accept="application/pdf,.pdf"
                  onChange={(event) =>
                    setSelectedFile(event.target.files?.[0]?.name ?? "")
                  }
                />
              </label>
              {selectedFile ? (
                <p className="truncate text-xs text-slate-500">{selectedFile}</p>
              ) : null}
              <button
                className="inline-flex w-full items-center justify-center rounded-xl bg-fire-button px-4 py-3 text-sm font-semibold text-slate-900 transition hover:brightness-95 disabled:cursor-not-allowed disabled:opacity-60"
                type="submit"
                disabled={parsing}
              >
                {parsing ? "Reading your CV…" : "Extract profile facts"}
              </button>
            </form>
            {extraction ? (
              <p className="mt-3 text-xs text-slate-500">
                Extraction method: {extraction === "ollama" ? "local Ollama" : "deterministic"}
              </p>
            ) : null}
          </section>

          <section className="rounded-2xl border border-slate-200 bg-slate-100/70 p-5">
            <h2 className="text-sm font-semibold text-slate-800">
              Your CV stays factual
            </h2>
            <p className="mt-2 text-sm leading-6 text-slate-600">
              Extraction uses text in your file. Optional Ollama processing is
              available only when you configure a local endpoint; if it is
              unavailable, the deterministic extractor is used.
            </p>
          </section>
        </aside>

        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-5">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Step 2
              </p>
              <h2 className="mt-2 text-xl font-semibold text-slate-900">
                Edit your profile
              </h2>
            </div>
          </div>

          {loadingProfile ? (
            <div
              className="space-y-5 pt-6"
              aria-label="Loading saved profile"
              role="status"
            >
              <span className="sr-only">Loading saved profile…</span>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="h-20 animate-pulse rounded-xl bg-slate-100" />
                <div className="h-20 animate-pulse rounded-xl bg-slate-100" />
              </div>
              {[0, 1, 2].map((item) => (
                <div
                  key={item}
                  className="h-28 animate-pulse rounded-xl bg-slate-100"
                />
              ))}
            </div>
          ) : (
          <div className="space-y-7 pt-6">
            <div className="grid gap-4 sm:grid-cols-2">
              <TextField
                label="Full name"
                value={form.full_name}
                onChange={(value) => updateForm("full_name", value)}
              />
              <TextField
                label="Email"
                type="email"
                value={form.email}
                onChange={(value) => updateForm("email", value)}
              />
            </div>

            <section>
              <div className="mb-3 flex items-center justify-between gap-3">
                <h3 className="text-sm font-semibold text-slate-900">Education</h3>
                <button
                  className="text-sm font-medium text-fire hover:underline"
                  type="button"
                  onClick={addEducation}
                >
                  Add education
                </button>
              </div>
              {form.education.length ? (
                <div className="space-y-3">
                  {form.education.map((fact, index) => (
                    <div
                      className="grid gap-3 rounded-xl bg-slate-50 p-4 sm:grid-cols-2"
                      key={`education-${index}`}
                    >
                      <TextField
                        label="Institution"
                        value={fact.institution}
                        onChange={(value) =>
                          updateEducation(index, "institution", value)
                        }
                      />
                      <TextField
                        label="Degree"
                        value={fact.degree}
                        onChange={(value) =>
                          updateEducation(index, "degree", value)
                        }
                      />
                      <div className="sm:col-span-2">
                        <TextField
                          label="Years"
                          value={fact.years}
                          onChange={(value) =>
                            updateEducation(index, "years", value)
                          }
                        />
                      </div>
                      <button
                        className="justify-self-start text-xs font-medium text-slate-500 hover:text-red-700 sm:col-span-2"
                        type="button"
                        onClick={() => removeEntry("education", index)}
                      >
                        Remove
                      </button>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-slate-500">
                  No education extracted yet. Add details you want to include.
                </p>
              )}
            </section>

            <section>
              <div className="mb-3 flex items-center justify-between gap-3">
                <h3 className="text-sm font-semibold text-slate-900">Experience</h3>
                <button
                  className="text-sm font-medium text-fire hover:underline"
                  type="button"
                  onClick={addExperience}
                >
                  Add experience
                </button>
              </div>
              {form.experience.length ? (
                <div className="space-y-3">
                  {form.experience.map((fact, index) => (
                    <div
                      className="grid gap-3 rounded-xl bg-slate-50 p-4 sm:grid-cols-2"
                      key={`experience-${index}`}
                    >
                      <TextField
                        label="Company"
                        value={fact.company}
                        onChange={(value) =>
                          updateExperience(index, "company", value)
                        }
                      />
                      <TextField
                        label="Role"
                        value={fact.role}
                        onChange={(value) =>
                          updateExperience(index, "role", value)
                        }
                      />
                      <div className="sm:col-span-2">
                        <TextField
                          label="Dates"
                          value={fact.dates}
                          onChange={(value) =>
                            updateExperience(index, "dates", value)
                          }
                        />
                      </div>
                      <button
                        className="justify-self-start text-xs font-medium text-slate-500 hover:text-red-700 sm:col-span-2"
                        type="button"
                        onClick={() => removeEntry("experience", index)}
                      >
                        Remove
                      </button>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-slate-500">
                  No experience extracted yet. Add details you want to include.
                </p>
              )}
            </section>

            <section>
              <div className="mb-3 flex items-center justify-between gap-3">
                <h3 className="text-sm font-semibold text-slate-900">Projects</h3>
                <button
                  className="text-sm font-medium text-fire hover:underline"
                  type="button"
                  onClick={addProject}
                >
                  Add project
                </button>
              </div>
              {form.projects.length ? (
                <div className="space-y-3">
                  {form.projects.map((fact, index) => (
                    <div
                      className="grid gap-3 rounded-xl bg-slate-50 p-4 sm:grid-cols-2"
                      key={`project-${index}`}
                    >
                      <TextField
                        label="Project name"
                        value={fact.name}
                        onChange={(value) => updateProject(index, "name", value)}
                      />
                      <TextField
                        label="One-line description"
                        value={fact.description}
                        onChange={(value) =>
                          updateProject(index, "description", value)
                        }
                      />
                      <button
                        className="justify-self-start text-xs font-medium text-slate-500 hover:text-red-700 sm:col-span-2"
                        type="button"
                        onClick={() => removeEntry("projects", index)}
                      >
                        Remove
                      </button>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-slate-500">
                  No projects extracted yet. Add details you want to include.
                </p>
              )}
            </section>

            <div className="grid gap-4 sm:grid-cols-2">
              <ListFieldEditor
                label="Skills"
                value={form.skills}
                hint="Separate items with commas."
                onChange={(value) => updateForm("skills", value)}
              />
              <ListFieldEditor
                label="Interests"
                value={form.interests}
                hint="Separate items with commas."
                onChange={(value) => updateForm("interests", value)}
              />
            </div>

            <section className="space-y-4 border-t border-slate-100 pt-6">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  A few preferences
                </p>
                <h3 className="mt-1 text-sm font-semibold text-slate-900">
                  What are you looking for?
                </h3>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <ListFieldEditor
                  label="Target roles"
                  value={form.target_roles}
                  hint="For example: frontend engineer, data analyst."
                  onChange={(value) => updateForm("target_roles", value)}
                />
                <ListFieldEditor
                  label="Preferred sectors"
                  value={form.preferred_sectors}
                  hint="For example: climate tech, fintech."
                  onChange={(value) => updateForm("preferred_sectors", value)}
                />
                <ListFieldEditor
                  label="Preferred cities"
                  value={form.cities}
                  hint="For example: Bengaluru, Mumbai, remote."
                  onChange={(value) => updateForm("cities", value)}
                />
              </div>
            </section>

            {form.raw_text ? (
              <details className="rounded-xl border border-slate-200 px-4 py-3">
                <summary className="cursor-pointer text-sm font-medium text-slate-700">
                  View source text from your CV
                </summary>
                <pre className="mt-3 max-h-72 overflow-auto whitespace-pre-wrap break-words text-xs leading-5 text-slate-600">
                  {form.raw_text}
                </pre>
              </details>
            ) : null}

            <section className="rounded-xl border border-fuchsia-200 bg-fire-soft p-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-fire">
                Step 3
              </p>
              <h3 className="mt-1 text-base font-semibold text-slate-900">
                Confirm your facts
              </h3>
              <p className="mt-1 text-sm leading-6 text-slate-600">
                Review every field above. Only the details you confirm here
                should be used in future email drafts.
              </p>
              <label className="mt-4 flex items-start gap-2.5 text-sm text-slate-700">
                <input
                  className="mt-1 accent-accent"
                  type="checkbox"
                  checked={confirmed}
                  onChange={(event) => setConfirmed(event.target.checked)}
                />
                <span>I reviewed these facts and confirm they are accurate.</span>
              </label>
              <button
                className="mt-4 inline-flex items-center justify-center rounded-xl bg-fire-button px-5 py-2.5 text-sm font-semibold text-slate-900 transition hover:brightness-95 disabled:cursor-not-allowed disabled:opacity-50"
                type="button"
                disabled={!confirmed || saving}
                onClick={() => void saveProfile()}
              >
                {saving ? "Saving profile…" : "Save confirmed profile"}
              </button>
            </section>
          </div>
          )}
        </section>
      </div>
    </div>
  );
}
