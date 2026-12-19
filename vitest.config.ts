import react from "@vitejs/plugin-react";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

// Tests for the compliance screens. They run in a simulated browser (jsdom) with the server mocked, so they need no backend and no
// network, and they check what a person would see and what each button asks the server to do.
export default defineConfig({
  plugins: [react()],
  resolve: { alias: { "@": fileURLToPath(new URL("./", import.meta.url)) } },
  test: {
    environment: "jsdom",
    setupFiles: ["./tests/setup.ts"],
    include: ["tests/**/*.test.{ts,tsx}"],
    css: false,
    restoreMocks: true,
    // The first test in a file also loads the screen and its imports, which is slow on a busy computer. A push check must not fail for that.
    testTimeout: 30_000,
    hookTimeout: 30_000,
  },
});
