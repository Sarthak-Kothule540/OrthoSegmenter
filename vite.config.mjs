import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// the OrthoSegmenter page opens on http://localhost:5178
// (Segmentation app 5173/5174 and OrthoCleaner 5175/5176 keep their own ports, so all can run together)
export default defineConfig({
  plugins: [react()],
  server: { port: 5178 },
});
