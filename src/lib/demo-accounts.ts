/** Local test accounts created by `npm run db:seed`. They never exist in production. */
export const DEMO_PASSWORD = "greenscore-demo";

export const DEMO_ACCOUNTS = [
  { name: "Asha Kumari", email: "citizen@greenscore.test", role: "citizen", city: "Patna" },
  { name: "Imran Ali", email: "moderator@greenscore.test", role: "moderator", city: "Patna" },
  { name: "Neha Sinha", email: "admin@greenscore.test", role: "admin", city: "Gaya" },
] as const;
