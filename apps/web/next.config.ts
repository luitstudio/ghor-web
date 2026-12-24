import path from "node:path";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // On Vercel, npm workspaces hoist dependencies to the monorepo root, so tracing must start
  // there for the server functions to include them.
  outputFileTracingRoot: process.env.VERCEL ? path.join(process.cwd(), "../..") : process.cwd(),
  // lib/samplePreview.ts reads the fictional listings from apps/api/prisma/dev-sample.
  experimental: { externalDir: true },
  // Dev-only badge: in every corner it covers a real control of the app shell (the rail's
  // account button, the phone tab bar, the preview actions). Build/runtime error overlays
  // still appear in development; production never shows the badge.
  devIndicators: false,
  // Listing photos come from Cloudinary (apps/api only accepts res.cloudinary.com image
  // URLs). Routing them through next/image gives sized, AVIF/WebP-encoded variants — a
  // real bandwidth saving for budget phones on mobile data.
  images: {
    formats: ["image/avif", "image/webp"],
    remotePatterns: [{ protocol: "https", hostname: "res.cloudinary.com", pathname: "/**" }]
  },
  poweredByHeader: false,
  // The marketplace is the homepage (2026-12-22). /browse was its old address: send it,
  // query string included (search, filters, map view), to /, so bookmarks and shared
  // searches keep working and there is a single indexable marketplace URL.
  async redirects() {
    return [{ source: "/browse", destination: "/", permanent: true }];
  },
  // Baseline security headers (Phase 0 admin audit T-06/T-12). No Content-Security-Policy
  // yet: the marketplace loads map tiles, Cloudinary images and a socket connection, so a
  // CSP needs its own testing pass — the separate admin console ships a strict one.
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), payment=()" },
          ...(process.env.NODE_ENV === "production"
            ? [{ key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" }]
            : [])
        ]
      }
    ];
  }
};

export default nextConfig;
