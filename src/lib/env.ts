import { z } from "zod";

const optionalString = z
  .string()
  .optional()
  .transform((value) => value || undefined);

/** Vercel sets these hosts itself, so the address doesn't have to be configured by hand. */
function getVercelUrl(): string | undefined {
  const { VERCEL_ENV, VERCEL_PROJECT_PRODUCTION_URL, VERCEL_BRANCH_URL } = process.env;
  const host = VERCEL_ENV === "production" ? VERCEL_PROJECT_PRODUCTION_URL : VERCEL_BRANCH_URL;
  return host && `https://${host}`;
}

const schema = z.object({
  DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/, hostname: /.*/ }),
  BETTER_AUTH_SECRET: z.string().min(32, "must be at least 32 characters"),
  BETTER_AUTH_URL: optionalString.transform((url) => url ?? getVercelUrl()),
  GOOGLE_CLIENT_ID: optionalString,
  GOOGLE_CLIENT_SECRET: optionalString,
  ENABLE_PASSWORD_LOGIN: z
    .string()
    .optional()
    .transform((value) => value === "true"),
  AWS_ENDPOINT_URL_S3: optionalString,
  AWS_REGION: optionalString,
  AWS_ACCESS_KEY_ID: optionalString,
  AWS_SECRET_ACCESS_KEY: optionalString,
  PHOTO_BUCKET: optionalString.transform((name) => name ?? "evidence"),
  /** Shown on the privacy and terms pages, and used to report photos. */
  CONTACT_EMAIL: optionalString.pipe(z.email().optional()),
  PREVIEW_HOSTS: z
    .string()
    .default("")
    .transform((value) =>
      value
        .split(",")
        .map((host) => host.trim())
        .filter(Boolean),
    ),
});

const parsed = schema.safeParse(process.env);

if (!parsed.success) {
  throw new Error(`Invalid environment variables:\n${z.prettifyError(parsed.error)}`);
}

export const env = parsed.data;
