// Points git at the checks in .githooks, so they run on every push. It never fails an install: where there is no git (a deployment
// build, for example) it does nothing.
import { execSync } from "node:child_process";
import { existsSync } from "node:fs";

try {
  if (existsSync(".git")) execSync("git config core.hooksPath .githooks", { stdio: "ignore" });
} catch {
  // not a git checkout, or git is not installed: nothing to set up
}
