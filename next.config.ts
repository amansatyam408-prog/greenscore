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
    serverActions: { allowedOrigins: previewHosts },
  },
};

export default nextConfig;
