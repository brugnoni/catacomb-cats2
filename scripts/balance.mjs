// Regenerates outputs/BALANCE_RESULTS.md: `pnpm balance` (SIM_SEEDS, SIM_TRYHARD_SEEDS tune the sweep).
import { spawnSync } from "node:child_process";
import process from "node:process";

const result = spawnSync(
  "pnpm",
  ["exec", "vitest", "run", "src/balanceReport.test.ts"],
  {
    stdio: "inherit",
    shell: process.platform === "win32",
    env: { ...process.env, BALANCE_OUT: "outputs/BALANCE_RESULTS.md" },
  },
);
process.exit(result.status ?? 1);
