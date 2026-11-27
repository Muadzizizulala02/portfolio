import type { ProfileInput } from "./schema";

function text(data: FormData, key: string): string {
  const value = data.get(key);
  return typeof value === "string" ? value : "";
}

function mediaId(data: FormData, key: string): string | null {
  return text(data, key) || null;
}

export function formDataToProfileInput(data: FormData): ProfileInput {
  return {
    name: text(data, "name"),
    headline: text(data, "headline"),
    bio: text(data, "bio"),
    currentFocus: text(data, "currentFocus"),
    contactEmail: text(data, "contactEmail"),
    avatarMediaId: mediaId(data, "avatarMediaId"),
    resumeMediaId: mediaId(data, "resumeMediaId"),
  };
}
