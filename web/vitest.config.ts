import { defineConfig } from "vitest/config";
import path from "node:path";

export default defineConfig({
  test: {
    setupFiles: ["./vitest.setup.ts"],
    globals: true,
    // Component tests (.tsx) need a DOM. Logic and route tests (.ts) do not, and
    // building a happy-dom window for each of them cost more than the tests did.
    // A .ts file that needs a DOM says so with an @vitest-environment comment.
    projects: [
      {
        extends: true,
        test: {
          name: "dom",
          environment: "happy-dom",
          include: ["tests/unit/**/*.test.tsx"],
        },
      },
      {
        extends: true,
        test: {
          name: "node",
          environment: "node",
          include: ["tests/unit/**/*.test.ts"],
        },
      },
    ],
    coverage: {
      reporter: ["text", "html"],
      include: ["lib/**", "app/api/**"],
    },
  },
  resolve: {
    alias: { "@": path.resolve(__dirname, ".") },
  },
});
