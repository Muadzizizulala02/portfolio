import { revalidatePath } from "next/cache";

export function revalidateSite(): void {
  revalidatePath("/", "layout");
}
