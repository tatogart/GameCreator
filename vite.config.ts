import { defineConfig } from "vite";
export default defineConfig({
  base: "./",
  build: { chunkSizeWarningLimit: 1800 },
  server: { host: "0.0.0.0", port: 3000, strictPort: true },
});
