import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import { steleApiPlugin } from "./vite-plugin-stele.js";

export default defineConfig({
  plugins: [react(), tailwindcss(), steleApiPlugin()],
  server: {
    port: 5173,
  },
});
