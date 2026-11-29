// Bundles the server into one file, dist/server/index.js, so a deploy does not
// depend on what happens to be installed on the host. Only `sharp` (native code)
// is still loaded from the host's node_modules; `vite` is development-only.
import { build } from "esbuild";
import { rmSync } from "node:fs";

for (const stale of ["dist/server", "dist/shared", "dist/vite.config.js"]) {
  rmSync(stale, { recursive: true, force: true });
}

await build({
  entryPoints: ["server/index.ts"],
  outfile: "dist/server/index.js",
  bundle: true,
  platform: "node",
  target: "node20",
  format: "esm",
  external: ["sharp", "vite", "../vite.config.js", "lightningcss"],
  // Bundled CommonJS packages (express and friends) still call require()
  banner: { js: 'import { createRequire as __createRequire } from "node:module"; const require = __createRequire(import.meta.url);' },
  define: { "process.env.BUILD_COMMIT": JSON.stringify(process.env.GITHUB_SHA || "local") },
  logLevel: "info",
});
