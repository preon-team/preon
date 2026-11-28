import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";

export default defineConfig({
  build: {
    rollupOptions: {
      input: {
        main: fileURLToPath(new URL("./index.html", import.meta.url)),
        "review-desk": fileURLToPath(
          new URL("./review-desk.html", import.meta.url),
        ),
      },
    },
  },
});
