import { defineConfig } from "vitest/config";

export default defineConfig({
  base: "./",
  test: {
    include: ["test/**/*.test.ts"],
    coverage: {
      include: ["src/**/*.ts"],
      // Browser and WebGL wiring is covered by the Playwright test instead.
      exclude: ["src/main.ts", "src/map.ts", "src/aircraft.ts", "src/panel.ts"],
      thresholds: { lines: 90, branches: 80, functions: 90, statements: 90 },
    },
  },
});
