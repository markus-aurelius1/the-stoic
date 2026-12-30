import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// The desktop build loads files without HTTP headers, so the policy also has to
// travel inside the page. Keep it in step with server.mjs. Build only: the dev
// server needs inline scripts for hot reload.
const policy =
  "default-src 'self'; script-src 'self' https://www.youtube.com https://s.ytimg.com; frame-src 'self' https://www.youtube.com; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; media-src 'self' blob: https:; object-src 'none'; base-uri 'none'";
export default defineConfig({
  plugins: [
    react(),
    {
      name: "content-security-policy",
      apply: "build",
      transformIndexHtml: () => [
        {
          tag: "meta",
          attrs: { "http-equiv": "Content-Security-Policy", content: policy },
          injectTo: "head-prepend",
        },
      ],
    },
  ],
  build: {
    rollupOptions: { input: ["index.html", "mini.html", "agenda.html"] },
  },
});
