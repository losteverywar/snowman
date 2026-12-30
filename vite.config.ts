import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import { fileURLToPath } from "node:url";

export default defineConfig({
    // Relative paths, so the built site works from any folder or host
    base: "./",
    plugins: [react()],
    resolve: {
        alias: { "@": fileURLToPath(new URL("./src/core", import.meta.url)) }
    },
    build: { chunkSizeWarningLimit: 1500 }
});
