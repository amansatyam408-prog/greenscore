import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

const resolvePath = (path: string) => fileURLToPath(new URL(path, import.meta.url));

/** Tests that need `npm run db:start`. They use their own database, so sample data stays as it is. */
export default defineConfig({
  resolve: {
    alias: {
      "@": resolvePath("./src"),
      // Its default entry throws outside of Next.js.
      "server-only": resolvePath("./node_modules/server-only/empty.js"),
    },
  },
  test: {
    include: ["tests/database/*.test.ts"],
    globalSetup: "tests/database/setup.ts",
    // The files share one database.
    fileParallelism: false,
  },
});
