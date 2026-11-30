import { formText } from "@/lib/form-text";
import type { ProjectInput } from "./schema";

function textValues(data: FormData, key: string): string[] {
  return data.getAll(key).filter((value): value is string => typeof value === "string");
}

function readScreenshots(data: FormData): ProjectInput["screenshots"] {
  const captions = textValues(data, "screenshotCaption");
  return textValues(data, "screenshotMediaId").map((mediaId, index) => ({
    mediaId,
    caption: captions[index] ?? "",
  }));
}

export function formDataToProjectInput(data: FormData): ProjectInput {
  return {
    title: formText(data, "title"),
    slug: formText(data, "slug"),
    tagline: formText(data, "tagline"),
    body: formText(data, "body"),
    githubRepo: formText(data, "githubRepo"),
    liveUrl: formText(data, "liveUrl"),
    demoVideoUrl: formText(data, "demoVideoUrl"),
    demoVideoMediaId: formText(data, "demoVideoMediaId") || null,
    thumbnailMediaId: formText(data, "thumbnailMediaId") || null,
    featured: data.get("featured") !== null,
    skillIds: textValues(data, "skillIds"),
    screenshots: readScreenshots(data),
  };
}
