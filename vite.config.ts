import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { fileURLToPath, URL } from "node:url";

// Tauri runs a real dev server, so the port must be fixed.
// `TAURI_DEV_HOST` is set when developing against a physical mobile device later.
const host = process.env.TAURI_DEV_HOST;

export default defineConfig({
  plugins: [react()],
  resolve: {
    // fileURLToPath memberi path yang benar di Windows (C:\...). Memakai
    // `.pathname` menghasilkan "/C:/..." yang tidak bisa diurai Vite.
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  // Vite must not clear Tauri's own output in the terminal.
  clearScreen: false,
  server: {
    port: 5173,
    strictPort: true,
    host: host || false,
    // Izinkan preview di sandbox (domain *.e2b.app). Tidak berpengaruh ke build.
    allowedHosts: [".e2b.app"],
    hmr: host ? { protocol: "ws", host, port: 5174 } : undefined,
    watch: {
      // Rust recompiles on its own; watching it would trigger pointless reloads.
      ignored: ["**/src-tauri/**"],
    },
  },
  build: {
    // Windows ships WebView2 (Chromium), so we can target a modern baseline.
    target: "chrome105",
    sourcemap: true,
  },
});
