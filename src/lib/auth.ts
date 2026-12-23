import "server-only";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import { db } from "@/db";
import * as schema from "@/db/schema";
import { env } from "./env";
import { ROLES } from "./roles";

const isDevelopment = process.env.NODE_ENV === "development";
const isEmbeddedPreview = isDevelopment && env.PREVIEW_HOSTS.length > 0;

const google =
  env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET
    ? { clientId: env.GOOGLE_CLIENT_ID, clientSecret: env.GOOGLE_CLIENT_SECRET }
    : undefined;

export const isGoogleEnabled = Boolean(google);
export const isPasswordEnabled = env.ENABLE_PASSWORD_LOGIN;

export const auth = betterAuth({
  appName: "GreenScore",
  secret: env.BETTER_AUTH_SECRET,
  baseURL: env.BETTER_AUTH_URL,
  trustedOrigins: isDevelopment
    ? ["http://localhost:3000", ...env.PREVIEW_HOSTS.map((host) => `https://${host}`)]
    : [],
  database: drizzleAdapter(db, { provider: "pg", schema }),
  emailAndPassword: { enabled: isPasswordEnabled, minPasswordLength: 10 },
  socialProviders: { google },
  user: {
    additionalFields: {
      // `input: false` stops anyone from choosing their own role at sign-up.
      role: { type: [...ROLES], required: true, defaultValue: "citizen", input: false },
      city: { type: "string", required: true, defaultValue: "", input: false },
      isPublic: { type: "boolean", required: true, defaultValue: true, input: false },
    },
  },
  databaseHooks: {
    user: {
      create: {
        before: async (user) => ({ data: { ...user, name: user.name.trim().slice(0, 60) } }),
      },
    },
  },
  // Profile changes go through our own validated server action.
  disabledPaths: ["/update-user"],
  rateLimit: { enabled: !isDevelopment, storage: "database" },
  advanced: {
    // Browsers drop SameSite=Lax cookies inside a cross-site preview frame.
    defaultCookieAttributes: isEmbeddedPreview
      ? { sameSite: "none", secure: true, partitioned: true }
      : undefined,
  },
  plugins: [nextCookies()],
});
