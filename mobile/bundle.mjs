import { build } from "esbuild";
import { resolve } from "node:path";
import { cp, copyFile, mkdir } from "node:fs/promises";
const local = (f) => resolve("mobile/offline", f);
const out = resolve("work/apk/assets");
await mkdir(out, { recursive: true });
await cp("apps/web/public", out, { recursive: true });
await copyFile(local("index.html"), out + "/index.html");
for (const file of ["pglite.data", "pglite.wasm", "initdb.wasm"])
  await copyFile(
    "node_modules/@electric-sql/pglite/dist/" + file,
    out + "/" + file,
  );
await build({
  entryPoints: [local("client.tsx")],
  outdir: out,
  bundle: true,
  external: ["node:*"],
  minify: true,
  platform: "browser",
  format: "esm",
  jsx: "automatic",
  target: "chrome107",
  define: {
    "process.env.NODE_ENV": '"production"',
    "process.env.OPENAI_API_KEY": "undefined",
    "process.env.ASSISTANT_MODEL": "undefined",
  },
  loader: { ".png": "file", ".woff2": "file", ".woff": "file" },
  inject: [local("media.ts")],
  plugins: [
    {
      name: "offline",
      setup(api) {
        api.onResolve(
          { filter: /^(express|express-rate-limit|sharp)$/ },
          (args) => ({
            path: local(args.path === "sharp" ? "media.ts" : "router.ts"),
          }),
        );
        api.onResolve(
          { filter: /^(\.\/(media|security)|\.\.\/\.\.\/packages\/database)$/ },
          (args) => {
            if (!args.importer.includes("apps/api/")) return;
            return {
              path: local(
                args.path.endsWith("database")
                  ? "db.ts"
                  : args.path === "./media"
                    ? "media.ts"
                    : "router.ts",
              ),
            };
          },
        );
        api.onResolve({ filter: /^\.\/index$/ }, (args) =>
          args.importer.endsWith("packages/database/schema.ts")
            ? { path: local("db.ts") }
            : undefined,
        );
      },
    },
  ],
});
