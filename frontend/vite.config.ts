import { defineConfig } from "vite";
import vue from "@vitejs/plugin-vue";

export default defineConfig({
  base: '/EPIckem/',
  envDir: '..',
  plugins: [vue()],
  test: {
    environment: "node",
  },
});
