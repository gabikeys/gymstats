import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    // A lógica de progressão é pura: roda em Node, sem DOM e sem banco.
    environment: "node",
    include: ["src/**/*.test.ts"],
  },
});
