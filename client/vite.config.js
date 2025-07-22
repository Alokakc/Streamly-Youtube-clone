import { defineConfig } from "vite";
import react from "@vitejs/plugin-react-swc";

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      "/api": {
        target: "http://localhost:5001", // Backend server URL
        changeOrigin: true, // Changes the origin of the host header to the target URL
        secure: false, // If using HTTPS with self-signed certificates
      },
    },
  },
});
