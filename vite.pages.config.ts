import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

function pagesBase() {
  if (process.env.GITHUB_ACTIONS !== "true") return "/";
  const repository = process.env.GITHUB_REPOSITORY?.split("/")[1] ?? "bellwake-the-ashen-chime";
  return repository.endsWith(".github.io") ? "/" : `/${repository}/`;
}

export default defineConfig({
  base: pagesBase(),
  plugins: [react()],
  build: {
    outDir: "pages-dist",
    emptyOutDir: true,
    sourcemap: true,
  },
});
