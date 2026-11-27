import { formText } from "@/lib/form-text";
import type { ExperienceInput } from "./schema";

export function formDataToExperienceInput(data: FormData): ExperienceInput {
  const isCurrent = data.get("current") !== null;
  return {
    company: formText(data, "company"),
    companyUrl: formText(data, "companyUrl"),
    logoMediaId: formText(data, "logoMediaId") || null,
    role: formText(data, "role"),
    startDate: formText(data, "startDate"),
    endDate: isCurrent ? null : formText(data, "endDate"),
    description: formText(data, "description"),
  };
}
