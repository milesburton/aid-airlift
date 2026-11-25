import { defineConfig } from "vitest/config";

export default defineConfig({
  base: "./",
  test: {
    include: ["test/**/*.test.ts"],
    coverage: {
      include: ["src/facts.ts", "src/geo.ts", "src/timeline.ts"],
      thresholds: { lines: 90, branches: 80, functions: 90, statements: 90 },
    },
  },
});
