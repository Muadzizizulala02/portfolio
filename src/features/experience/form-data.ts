import type { ExperienceInput } from "./schema";

function text(data: FormData, key: string): string {
  const value = data.get(key);
  return typeof value === "string" ? value : "";
}

export function formDataToExperienceInput(data: FormData): ExperienceInput {
  const isCurrent = data.get("current") !== null;
  return {
    company: text(data, "company"),
    companyUrl: text(data, "companyUrl"),
    logoMediaId: text(data, "logoMediaId") || null,
    role: text(data, "role"),
    startDate: text(data, "startDate"),
    endDate: isCurrent ? null : text(data, "endDate"),
    description: text(data, "description"),
  };
}
