import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  // npm sets npm_package_version for every script, so the UI shows the package.json version
  define: { __APP_VERSION__: JSON.stringify(process.env.npm_package_version ?? "dev") },
  clearScreen: false,
  server: {
    port: 1420,
    strictPort: true,
    // Rust build output is locked by the compiler; don't watch it.
    watch: { ignored: ["**/src-tauri/**"] },
  },
});
