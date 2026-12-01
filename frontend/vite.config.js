import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  // Read VITE_FIREBASE_* from the repository root .env without moving or overwriting it.
  envDir: "..",
  server: {
    port: 5173,
  },
});
