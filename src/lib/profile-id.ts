const PROFILE_STORAGE_KEY = "reachr-profile-id";
const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function isUuid(value: string): boolean {
  return UUID_PATTERN.test(value);
}

export function isProfileId(value: string): boolean {
  return isUuid(value);
}

export function getOrCreateProfileId(): string {
  if (typeof window === "undefined") {
    throw new Error("A browser is required to access the local profile ID.");
  }

  const existing = window.localStorage.getItem(PROFILE_STORAGE_KEY);
  if (existing && isProfileId(existing)) return existing;

  const id = window.crypto.randomUUID();
  window.localStorage.setItem(PROFILE_STORAGE_KEY, id);
  return id;
}
