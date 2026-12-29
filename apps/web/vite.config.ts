import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwind from "@tailwindcss/vite";
import basicSsl from "@vitejs/plugin-basic-ssl";

export default defineConfig({
  plugins: [react(), tailwind(), basicSsl()],
  server: { port: 5173, proxy: { "/api": "http://localhost:3000" } }
});
