import type { NextConfig } from "next";

const previewHosts = (process.env.PREVIEW_HOSTS ?? "")
  .split(",")
  .map((host) => host.trim())
  .filter(Boolean);

const photoCheckFiles = [
  "./models/photo-checks.onnx",
  `./node_modules/onnxruntime-node/bin/napi-v6/${process.platform}/${process.arch}/libonnxruntime.*`,
];

const securityHeaders = [
  { key: "Strict-Transport-Security", value: "max-age=63072000" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  // OpenStreetMap needs to know which site loads its map tiles.
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "geolocation=(self), camera=(), microphone=()" },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  typedRoutes: true,
  devIndicators: false,
  agentRules: false,
  allowedDevOrigins: previewHosts,
  // The build can't see that the photo checks open these files while running.
  outputFileTracingIncludes: { "/actions": photoCheckFiles, "/actions/*": photoCheckFiles },
  headers: async () => [{ source: "/:path*", headers: securityHeaders }],
  experimental: {
    agentUpgrade: false,
    // Two compressed photos and the form. Vercel rejects requests above 4.5 MB.
    serverActions: { allowedOrigins: previewHosts, bodySizeLimit: "4mb" },
  },
};

export default nextConfig;
