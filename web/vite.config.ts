import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// The browser only talks to Vite; /api (REST + SSE) is proxied to the API server.
// In Docker the API is reachable as http://server:4000 (set via API_URL).
export default defineConfig({
  plugins: [react()],
  server: {
    host: true,
    port: 5173,
    proxy: { "/api": { target: process.env.API_URL ?? "http://localhost:4000", changeOrigin: true } },
  },
});
