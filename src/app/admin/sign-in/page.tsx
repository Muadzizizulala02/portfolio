import { signInErrorMessage } from "@/lib/auth/errors";
import { signInWithGithub } from "./actions";

export default async function SignInPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const message = signInErrorMessage((await searchParams).error);

  return (
    <main>
      <h1>Admin sign-in</h1>
      {message ? <p role="alert">{message}</p> : null}
      <form action={signInWithGithub}>
        <button type="submit">Sign in with GitHub</button>
      </form>
    </main>
  );
}
