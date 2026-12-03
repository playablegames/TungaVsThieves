import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // (2026-12-03) one address for everyone: Google sign-in only accepts tunga.playablegames.in (origin_mismatch on
  // tunga-thieves.vercel.app, seen on the owner's phone), and a sign-in is kept per address. Old links and home-screen
  // shortcuts on Vercel's own addresses move to the real one. Preview deployments (other *.vercel.app names) are untouched.
  async redirects() {
    return ["tunga-thieves.vercel.app", "tunga-vs-thieves.vercel.app"].map((host) => ({
      source: "/:path*",
      has: [{ type: "host" as const, value: host }],
      destination: "https://tunga.playablegames.in/:path*",
      permanent: true,
    }));
  },
};

export default nextConfig;
