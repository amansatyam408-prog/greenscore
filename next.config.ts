import type { NextConfig } from "next";

const previewHosts = (process.env.PREVIEW_HOSTS ?? "")
  .split(",")
  .map((host) => host.trim())
  .filter(Boolean);

const nextConfig: NextConfig = {
  poweredByHeader: false,
  typedRoutes: true,
  devIndicators: false,
  agentRules: false,
  allowedDevOrigins: previewHosts,
  experimental: {
    agentUpgrade: false,
    // Two compressed photos and the form. Vercel rejects requests above 4.5 MB.
    serverActions: { allowedOrigins: previewHosts, bodySizeLimit: "4mb" },
  },
};

export default nextConfig;
