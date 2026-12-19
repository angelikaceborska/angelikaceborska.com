import type { NextConfig } from "next";
import { PHASE_DEVELOPMENT_SERVER } from "next/constants";
import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";

// Every file under public/playground, by its URL, with a hash of its content
// in a production build ("" in dev). The Playground's code reaches its files
// through components/playground/assets.ts, which adds the hash to each URL as
// ?v=, and the headers below let browsers keep those for good: a changed
// file gets a new hash, so a new URL. Without it Vercel serves public files
// with max-age=0, must-revalidate, so every visit asked the server about each
// of the collage's hundred-odd files again before a tile could show.
function playgroundAssets(hashed: boolean): Record<string, string> {
  const pub = path.join(__dirname, "public");
  const files: Record<string, string> = {};
  const walk = (dir: string) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      if (entry.name.startsWith(".")) continue;
      const file = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(file);
      else
        files["/" + path.relative(pub, file).split(path.sep).join("/")] = hashed
          ? createHash("sha256").update(readFileSync(file)).digest("hex").slice(0, 12)
          : "";
    }
  };
  walk(path.join(pub, "playground"));
  return files;
}

export default function config(phase: string): NextConfig {
  return {
    // Pin the workspace root to this repo. A stray lockfile in a parent
    // directory (e.g. ~) otherwise makes Turbopack infer that as the root and
    // fail to resolve `tailwindcss` from globals.css.
    turbopack: {
      root: __dirname,
    },
    env: {
      PLAYGROUND_ASSETS: JSON.stringify(playgroundAssets(phase !== PHASE_DEVELOPMENT_SERVER)),
    },
    async headers() {
      return [
        {
          source: "/playground/:path*",
          has: [{ type: "query", key: "v" }],
          headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }],
        },
      ];
    },
  };
}
