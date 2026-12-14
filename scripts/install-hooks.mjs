import { existsSync, chmodSync } from "node:fs";
import { execFileSync } from "node:child_process";
if (existsSync(".git")) {
  execFileSync("git", ["config", "core.hooksPath", ".githooks"]);
  if (existsSync(".githooks/pre-commit"))
    chmodSync(".githooks/pre-commit", 0o755);
}
