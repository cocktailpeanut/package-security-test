import fs from "node:fs";
import path from "node:path";

const targets = [
  path.resolve(process.cwd(), "npm", "node_modules"),
  path.resolve(process.cwd(), "npm", "package-lock.json"),
  path.resolve(process.cwd(), "npm", ".npm-cache"),
  path.resolve(process.cwd(), "python", "env"),
  path.resolve(process.cwd(), "python", ".uv-cache"),
];

for (const target of targets) {
  fs.rmSync(target, { recursive: true, force: true });
  console.log(`Removed ${target}`);
}
