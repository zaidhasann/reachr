export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type EducationFact = {
  institution: string;
  degree: string;
  years: string;
};

export type ExperienceFact = {
  company: string;
  role: string;
  dates: string;
};

export type ProjectFact = {
  name: string;
  description: string;
};

export type Startup = {
  id: string;
  name: string | null;
  email: string | null;
  company: string | null;
  role: string | null;
  hook: string | null;
  location: string | null;
  funding: string | null;
  what: string | null;
  fit: string | null;
  domain: string | null;
  website: string | null;
  founder_full_name: string | null;
  founder_title: string | null;
  email_type: string | null;
  email_source_url: string | null;
  email_confidence: string | null;
  mx_checked: boolean | null;
  smtp_status: string | null;
  other_contacts: string | null;
  linkedin_company_url: string | null;
  sector: string | null;
  stage: string | null;
  funding_date: string | null;
  investors: string | null;
  founded_year: number | null;
  team_size: string | null;
  careers_url: string | null;
  company_source_url: string | null;
  notes: string | null;
  is_india: boolean | null;
  contact_quality: string | null;
};

export type Profile = {
  id: string;
  full_name: string | null;
  email: string | null;
  education: EducationFact[] | null;
  experience: ExperienceFact[] | null;
  projects: ProjectFact[] | null;
  target_roles: string[] | null;
  preferred_sectors: string[] | null;
  cities: string[] | null;
  skills: string[] | null;
  interests: string[] | null;
  raw_text: string | null;
  created_at: string | null;
};

export type OutreachStatus =
  | "new"
  | "drafted"
  | "test_sent"
  | "sent"
  | "followed_up"
  | "replied"
  | "skip";

export type Outreach = {
  id: string;
  profile_id: string | null;
  startup_id: string | null;
  subject: string | null;
  body: string | null;
  status: OutreachStatus | null;
  sent_at: string | null;
  updated_at: string | null;
  score: number | null;
  reasons: Json | null;
  notes: string | null;
};

export type StartupInsert = Partial<Omit<Startup, "id">> & { id?: string };
export type StartupUpdate = Partial<Startup>;
export type ProfileInsert = Pick<Profile, "id"> & Partial<Omit<Profile, "id">>;
export type ProfileUpdate = Partial<Profile>;
export type OutreachInsert = Pick<Outreach, "id"> &
  Partial<Omit<Outreach, "id">>;
export type OutreachUpdate = Partial<Outreach>;

type Table<Row, Insert, Update, Relationships = []> = {
  Row: Row;
  Insert: Insert;
  Update: Update;
  Relationships: Relationships;
};

export type Database = {
  public: {
    Tables: {
      startups: Table<Startup, StartupInsert, StartupUpdate>;
      profile: Table<Profile, ProfileInsert, ProfileUpdate>;
      outreach: Table<
        Outreach,
        OutreachInsert,
        OutreachUpdate,
        [
          {
            foreignKeyName: "outreach_profile_id_fkey";
            columns: ["profile_id"];
            isOneToOne: false;
            referencedRelation: "profile";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "outreach_startup_id_fkey";
            columns: ["startup_id"];
            isOneToOne: false;
            referencedRelation: "startups";
            referencedColumns: ["id"];
          },
        ]
      >;
    };
    Views: Record<string, never>;
    Functions: Record<string, never>;
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
};
