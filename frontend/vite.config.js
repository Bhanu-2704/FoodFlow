import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import tailwind from "@tailwindcss/vite";
const rules = {
  restaurant: {
    GET: /^\/restaurants(?:\/\d+(?:\/(menu|orders))?)?$/,
    POST: /^\/restaurants\/\d+\/menu$/,
    PATCH:
      /^\/(?:(restaurants|restaurant-orders)\/\d+\/status|menu-items\/\d+(?:\/availability)?)$/,
  },
  order: {
    GET: /^\/orders(?:\/(?:[a-f0-9-]+|customer\/[^/?#]+))?$/i,
    POST: /^\/orders(?:\/[a-f0-9-]+\/(pay|cancel))?$/i,
  },
  payment: { GET: /^\/payments\/(order\/)?[a-f0-9-]+$/i },
};
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  const proxy = {};
  Object.keys(rules).forEach((key, i) => {
    const prefix = "/api/" + key;
    proxy[prefix] = {
      target:
        env[key.toUpperCase() + "_URL"] || "http://127.0.0.1:" + (3001 + i),
      rewrite: (path) => path.slice(prefix.length),
      bypass(req) {
        const path = req.url.slice(prefix.length);
        if (req.method === "GET" && ["/health", "/ready"].includes(path))
          return;
        if (
          !rules[key][req.method]?.test(path) ||
          /\\|%2f|%5c|\/\.{1,2}$/i.test(path)
        )
          return false;
      },
    };
  });
  return {
    plugins: [react(), tailwind()],
    server: { host: "127.0.0.1", port: 5173, strictPort: true, proxy },
    preview: { proxy },
  };
});
