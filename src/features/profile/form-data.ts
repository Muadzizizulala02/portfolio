import { formText } from "@/lib/form-text";
import type { ProfileInput } from "./schema";

function mediaId(data: FormData, key: string): string | null {
  return formText(data, key) || null;
}

export function formDataToProfileInput(data: FormData): ProfileInput {
  return {
    name: formText(data, "name"),
    headline: formText(data, "headline"),
    bio: formText(data, "bio"),
    currentFocus: formText(data, "currentFocus"),
    contactEmail: formText(data, "contactEmail"),
    avatarMediaId: mediaId(data, "avatarMediaId"),
    resumeMediaId: mediaId(data, "resumeMediaId"),
  };
}
