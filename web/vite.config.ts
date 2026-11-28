import { defineConfig } from "vitest/config";
import { viteSingleFile } from "vite-plugin-singlefile";

// Modo "single": genera un único index.html con todo dentro (incluido el wasm de Havok),
// que se abre con doble clic sin servidor. Modo normal: build estándar en dist/.
export default defineConfig(({ mode }) => ({
  base: "./",
  plugins: mode === "single" ? [viteSingleFile()] : [],
  build: {
    outDir: mode === "single" ? "dist-single" : "dist",
    assetsInlineLimit: mode === "single" ? 100_000_000 : 4096,
    chunkSizeWarningLimit: 8000,
    target: "es2022",
  },
  optimizeDeps: { exclude: ["@babylonjs/havok"] },
  test: { include: ["tests/sim/**/*.test.ts", "tests/anim/**/*.test.ts"] },
}));
