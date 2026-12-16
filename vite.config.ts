import { configDefaults, defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
export default defineConfig({
  // Relative asset paths: the build works from any folder, e.g. GitHub Pages' /catacomb-cats2/.
  base: "./",
  plugins: [react()],
  // Seeded simulations are slow when several chats run checks at once.
  test: {
    include: ["src/**/*.test.ts", "scripts/**/*.test.mjs"],
    // The exploit simulations take ~20 minutes: CI runs them, locally only with SIM=1.
    exclude:
      process.env.CI || process.env.SIM
        ? configDefaults.exclude
        : [...configDefaults.exclude, "**/*.sim.test.ts"],
    testTimeout: 30000,
  },
});
