import type { NextConfig } from "next";

// The pet twin as an open agentic website (public/agent/). Every shared link is also an agent site:
// /a/<token>/chat is the twin's page and /a/<token>/pet_twin its network URL. The files are the same
// for every link; the token stays in the address so the twin's reads know which pet to load.
const PUBLIC_AGENT_FILES = ["agent-manifest.json", "pet_twin.network.json", "links.json", "agent-mcp.json", ".well-known/:file*"];

const nextConfig: NextConfig = {
  async rewrites() {
    return [
      { source: "/a/:token/chat", destination: "/agent/index.html" },
      { source: "/a/:token/:path*", destination: "/agent/:path*" },
    ];
  },
  async headers() {
    return [
      ...PUBLIC_AGENT_FILES.map((file) => ({ source: `/a/:token/${file}`, headers: [{ key: "Access-Control-Allow-Origin", value: "*" }] })),
      {
        source: "/a/:token/runtime/sandbox-worker.js",
        headers: [{ key: "Content-Security-Policy", value: "default-src 'none'; script-src blob:; connect-src 'none'; worker-src 'none'" }],
      },
    ];
  },
};

export default nextConfig;
