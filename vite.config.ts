import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig, type ProxyOptions } from "vite";

const projectRoot = path.dirname(fileURLToPath(import.meta.url));

function createExternalProxies() {
  return {
    "/__oj_proxy/atcoder": {
      target: "https://atcoder.jp",
      changeOrigin: true,
      rewrite: (requestPath: string) =>
        requestPath.replace(/^\/__oj_proxy\/atcoder/, ""),
    },
    "/__oj_proxy/kenkoooo": {
      target: "https://kenkoooo.com",
      changeOrigin: true,
      rewrite: (requestPath: string) =>
        requestPath.replace(/^\/__oj_proxy\/kenkoooo/, ""),
    },
    "/__oj_proxy/nowcoder": {
      target: "https://ac.nowcoder.com",
      changeOrigin: true,
      rewrite: (requestPath: string) =>
        requestPath.replace(/^\/__oj_proxy\/nowcoder/, ""),
      configure: (
        proxy: Parameters<NonNullable<ProxyOptions["configure"]>>[0],
      ) => {
        proxy.on("proxyReq", (proxyReq) => {
          proxyReq.removeHeader("origin");
          proxyReq.removeHeader("referer");
        });
      },
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      "@": path.resolve(projectRoot, "src"),
    },
  },
  server: {
    host: "127.0.0.1",
    port: 1420,
    strictPort: true,
    watch: {
      ignored: ["**/src-tauri/**"],
    },
    proxy: createExternalProxies(),
  },
  preview: {
    host: "127.0.0.1",
    port: 1421,
    strictPort: true,
    proxy: createExternalProxies(),
  },
  clearScreen: false,
});
