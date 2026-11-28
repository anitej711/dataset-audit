/// <reference types="vitest/config" />
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";

const root = path.dirname(fileURLToPath(import.meta.url));
const CREST_DIR = path.join(root, "public", "crests");

/** slug → file name for every crest dropped into public/crests (SVG wins over PNG). */
export function readCrests(dir: string = CREST_DIR): Record<string, string> {
  if (!fs.existsSync(dir)) return {};
  const out: Record<string, string> = {};
  for (const file of fs.readdirSync(dir).sort()) {
    const m = /^([a-z0-9-]+)\.(svg|png)$/i.exec(file);
    if (!m) continue;
    const slug = m[1]!.toLowerCase();
    if (!out[slug] || m[2]!.toLowerCase() === "svg") out[slug] = file;
  }
  return out;
}

/**
 * `virtual:crests` — a build-time list of crest files, so the site only requests
 * crests that exist (no 404 probing) and falls back to the generated shield otherwise.
 * In dev, adding or removing a file reloads the page.
 */
function crestManifest(): Plugin {
  const id = "virtual:crests";
  const resolved = "\0" + id;
  return {
    name: "crest-manifest",
    resolveId: (source) => (source === id ? resolved : null),
    load: (moduleId) => (moduleId === resolved ? `export default ${JSON.stringify(readCrests())};` : null),
    configureServer(server) {
      server.watcher.add(CREST_DIR);
      const onChange = (file: string) => {
        if (path.dirname(path.resolve(file)) !== CREST_DIR) return;
        for (const env of Object.values(server.environments)) {
          const mod = env.moduleGraph.getModuleById(resolved);
          if (mod) env.moduleGraph.invalidateModule(mod);
        }
        server.ws.send({ type: "full-reload" });
      };
      server.watcher.on("add", onChange);
      server.watcher.on("unlink", onChange);
    },
  };
}

export default defineConfig({
  // Relative base: the build works from any sub-path (GitHub Pages project site or Vercel root).
  base: "./",
  plugins: [react(), crestManifest()],
  build: { target: "es2022", sourcemap: true },
  test: { environment: "node", include: ["test/**/*.test.{ts,tsx}"] },
});
