import "server-only";
import NextAuth, { type DefaultSession } from "next-auth";
import GitHub from "next-auth/providers/github";
import { env } from "@/env";
import { allowSignIn, applyProfileToToken, applyTokenToSession } from "./policy";

declare module "next-auth" {
  interface Session {
    user: { githubId: string } & DefaultSession["user"];
  }
}

const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 7;

export const { handlers, auth, signIn, signOut } = NextAuth({
  providers: [GitHub],
  // The app runs behind Caddy, so the Host header is proxy-controlled
  trustHost: true,
  session: { strategy: "jwt", maxAge: SESSION_MAX_AGE_SECONDS },
  pages: { signIn: "/admin/sign-in", error: "/admin/sign-in" },
  callbacks: {
    signIn: ({ account, profile }) =>
      allowSignIn(account?.provider, profile?.id, env.OWNER_GITHUB_ID),
    jwt: ({ token, account, profile }) => applyProfileToToken(token, account?.provider, profile),
    session: ({ session, token }) => applyTokenToSession(session, token),
  },
});
