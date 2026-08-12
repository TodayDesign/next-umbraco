import { join } from "node:path";
import { cpSync } from "node:fs";

const ROOT_DIR = '.';
const WEB_APP_PUBLIC_DIR = join(ROOT_DIR, "../../apps/web/public");

const registryDir = join(ROOT_DIR, "dist/public/r");
const targetDir = join(WEB_APP_PUBLIC_DIR, "r");
cpSync(registryDir, targetDir, { recursive: true, force: true });
