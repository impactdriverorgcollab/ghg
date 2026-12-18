import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  experimental: {
    agentFeedback: true,
  },
  cacheComponents: true,
  partialPrefetching: true,
  // The JV tool is suspended: its addresses lead to the compliance platform. Set NEXT_PUBLIC_JV_ENABLED=true to bring it back.
  async redirects() {
    if (process.env.NEXT_PUBLIC_JV_ENABLED === "true") return [];
    return [
      { source: "/", destination: "/uecs", permanent: false },
      { source: "/login", destination: "/uecs/sign-in", permanent: false },
      { source: "/register", destination: "/uecs/sign-up", permanent: false },
      { source: "/dashboard", destination: "/uecs", permanent: false },
      { source: "/dashboard/:path*", destination: "/uecs", permanent: false },
      { source: "/workspace", destination: "/uecs", permanent: false },
      { source: "/workspace/:path*", destination: "/uecs", permanent: false },
      { source: "/admin", destination: "/uecs", permanent: false },
      { source: "/admin/:path*", destination: "/uecs", permanent: false },
    ];
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
