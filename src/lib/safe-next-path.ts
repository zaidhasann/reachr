const LOCAL_ORIGIN = "https://reachr.invalid";

export function safeNextPath(value: string | null | undefined): string {
  if (!value?.startsWith("/")) return "/";

  try {
    const destination = new URL(value, LOCAL_ORIGIN);
    if (destination.origin !== LOCAL_ORIGIN) return "/";
    return `${destination.pathname}${destination.search}${destination.hash}`;
  } catch {
    return "/";
  }
}
