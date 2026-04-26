import type { AuthOptions } from "next-auth";
import { writeLoginAuditEvent } from "@/lib/audit/store";

type OidcProfile = {
  email?: string;
  name?: string;
  picture?: string;
  preferred_username?: string;
  sub?: string;
};

const OIDC_PROVIDER_ID = "oidc";

export const authOptions: AuthOptions = {
  pages: {
    signIn: "/auth/signin",
  },
  providers: [
    {
      id: OIDC_PROVIDER_ID,
      name: "OIDC",
      type: "oauth",
      clientId: process.env.OIDC_CLIENT_ID ?? "__missing_oidc_client_id__",
      clientSecret:
        process.env.OIDC_CLIENT_SECRET ?? "__missing_oidc_client_secret__",
      wellKnown: getWellKnownUrl(),
      authorization: {
        params: {
          scope: "openid email profile",
        },
      },
      checks: ["pkce", "state", "nonce"],
      idToken: true,
      profile(profile: OidcProfile) {
        return {
          id: profile.sub ?? profile.email ?? profile.preferred_username ?? "",
          name: profile.name ?? profile.preferred_username ?? profile.email ?? null,
          email: profile.email ?? null,
          image: profile.picture ?? null,
        };
      },
    },
  ],
  session: {
    strategy: "jwt",
  },
  callbacks: {
    async signIn({ user }) {
      try {
        await writeLoginAuditEvent({
          expires: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
          user: {
            email: user.email,
            image: user.image,
            name: user.name,
          },
        });
      } catch (error) {
        console.error("Failed to write login audit event", error);
      }

      return true;
    },
  },
  secret: process.env.NEXTAUTH_SECRET,
};

export function getAuthConfigError() {
  const missing = [
    "OIDC_ISSUER",
    "OIDC_CLIENT_ID",
    "OIDC_CLIENT_SECRET",
    "NEXTAUTH_SECRET",
  ].filter((key) => !process.env[key]);

  if (missing.length === 0) {
    return null;
  }

  return `Missing OIDC auth environment variables: ${missing.join(", ")}.`;
}

export function getSignInPath(callbackUrl: string) {
  return `/auth/signin?callbackUrl=${encodeURIComponent(
    callbackUrl,
  )}`;
}

function getWellKnownUrl() {
  const issuer = process.env.OIDC_ISSUER;

  if (!issuer) {
    return "https://issuer.invalid/.well-known/openid-configuration";
  }

  return `${issuer.replace(/\/$/, "")}/.well-known/openid-configuration`;
}
