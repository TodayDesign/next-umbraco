// Stages the registry into dist/ so `shadcn build` can run against it.
//
// Sources are written for this monorepo and import through the package alias
// (`@repo/ui/components/button`). Consumers of the published registry use the
// shadcn convention instead (`@/components/button`), so every staged file gets
// its imports rewritten on the way into dist/.
import { cpSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const PACKAGE_DIR = join(dirname(fileURLToPath(import.meta.url)), "..");
const SRC_DIR = join(PACKAGE_DIR, "src");
const DIST_DIR = join(PACKAGE_DIR, "dist");

// Transform: @repo/ui/components/button → @/components/button
const IMPORT_PATTERN = /@repo\/ui\/(blocks|components|hooks|lib|types|styles)/g;
const TRANSFORMABLE = /\.(ts|tsx|js|jsx|css)$/;
// Stories and tests are dev-only and never shipped in a registry item.
const EXCLUDED = /\.(stories|test|spec)\.[jt]sx?$/;

// @ts-ignore
function transform(content) {
  return content.replace(IMPORT_PATTERN, "@/$1");
}

// @ts-ignore
function stage(dir) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const source = join(dir, entry.name);

    if (entry.isDirectory()) {
      stage(source);
      continue;
    }
    if (EXCLUDED.test(entry.name)) {
      continue;
    }

    const target = join(DIST_DIR, "src", relative(SRC_DIR, source));
    mkdirSync(dirname(target), { recursive: true });

    if (TRANSFORMABLE.test(entry.name)) {
      writeFileSync(target, transform(readFileSync(source, "utf8")));
    } else {
      cpSync(source, target);
    }
  }
}

rmSync(DIST_DIR, { recursive: true, force: true });
mkdirSync(DIST_DIR, { recursive: true });

stage(SRC_DIR);

// registry.json sits next to src/, and its file paths are relative to it, so
// the same layout has to exist inside dist/.
cpSync(join(PACKAGE_DIR, "registry.json"), join(DIST_DIR, "registry.json"));

const count = statSync(join(DIST_DIR, "src")) && readdirSync(join(DIST_DIR, "src")).length;
console.log(`Staged registry into ${relative(process.cwd(), DIST_DIR)} (${count} source dirs)`);
