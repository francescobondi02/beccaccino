import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react-swc";
import path from "path";
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";

const version = randomUUID();
const backend = process.env.BACKEND_URL ?? "http://localhost:8000";

export default defineConfig({
  define: {
    "import.meta.env.VITE_APP_VERSION": JSON.stringify(version),
  },
  server: {
    host: "::",
    port: 8081,
    proxy: {
      "/api": { target: backend },
      "/socket.io": { target: backend, ws: true },
    },
  },
  plugins: [
    react(),
    {
      name: "app-version",
      generateBundle(_options, bundle) {
        this.emitFile({
          type: "asset",
          fileName: "version.json",
          source: JSON.stringify({ version }),
        });
        const assets = ["/offline.html", "/icons/pwa-192.png", "/icons/pwa-512.png",
          ...Object.keys(bundle).filter((file) => /\.(js|css)$/.test(file)).map((file) => `/${file}`)];
        this.emitFile({
          type: "asset",
          fileName: "sw.js",
          source: readFileSync(path.resolve(__dirname, "pwa/service-worker.js"), "utf8")
            .replace("__VERSION__", version)
            .replace('["/offline.html"]; // __PRECACHE__', `${JSON.stringify(assets)};`),
        });
      },
    },
  ],
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          vendor: ["react", "react-dom", "react-router-dom"],
          ui: ["@radix-ui/react-dialog"],
          socket: ["socket.io-client"],
        },
      },
    },
  },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
});
