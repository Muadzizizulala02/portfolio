const ACCESS_DENIED_MESSAGE = "That GitHub account isn't allowed to manage this Portfolio.";
const GENERIC_MESSAGE = "Sign-in failed. Please try again.";

export function signInErrorMessage(code: string | string[] | undefined): string | undefined {
  if (code === undefined || code === "") return undefined;
  return code === "AccessDenied" ? ACCESS_DENIED_MESSAGE : GENERIC_MESSAGE;
}
