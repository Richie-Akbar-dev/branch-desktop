/**
 * Konfigurasi Vite KHUSUS pratinjau peramban — tidak dipakai aplikasi desktop.
 *
 * Bedanya dengan vite.config.ts utama:
 *   · "/" disajikan sebagai preview/index.html (aplikasi + backend SQLite tiruan),
 *     jadi pratinjau langsung menampilkan aplikasi yang berjalan penuh;
 *   · bebas dijalankan di port/host berapa pun tanpa mengganggu `tauri dev`.
 *
 * Jalankan: npm run preview:web
 */
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [
    react(),
    {
      name: "preview-root",
      configureServer(server) {
        server.middlewares.use((req, _res, next) => {
          if (req.url === "/" || req.url === "") req.url = "/preview/index.html";
          next();
        });
      },
    },
  ],
  resolve: {
    alias: { "@": new URL("../src", import.meta.url).pathname },
  },
  clearScreen: false,
  server: {
    port: 4173,
    strictPort: true,
    host: true,
    allowedHosts: true,
    watch: { ignored: ["**/src-tauri/**"] },
  },
  build: { target: "chrome105", sourcemap: true },
});
