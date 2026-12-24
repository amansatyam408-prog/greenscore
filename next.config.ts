import type { NextConfig } from "next";

const previewHosts = (process.env.PREVIEW_HOSTS ?? "")
  .split(",")
  .map((host) => host.trim())
  .filter(Boolean);

const photoCheckFiles = [
  "./models/photo-checks.onnx",
  `./node_modules/onnxruntime-node/bin/napi-v6/${process.platform}/${process.arch}/libonnxruntime.*`,
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  typedRoutes: true,
  devIndicators: false,
  agentRules: false,
  allowedDevOrigins: previewHosts,
  // The build can't see that the photo checks open these files while running.
  outputFileTracingIncludes: { "/actions": photoCheckFiles, "/actions/*": photoCheckFiles },
  experimental: {
    agentUpgrade: false,
    // Two compressed photos and the form. Vercel rejects requests above 4.5 MB.
    serverActions: { allowedOrigins: previewHosts, bodySizeLimit: "4mb" },
  },
};

export default nextConfig;
