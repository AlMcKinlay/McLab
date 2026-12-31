import { basename } from "node:path";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// npm runs each workspace script in the app's directory.
export default defineConfig({
	plugins: [react()],
	base: `/${basename(process.cwd())}/`,
	envPrefix: ["VITE_", "REACT_APP_"],
	server: { port: 8888 },
	build: { outDir: "build" },
	test: { environment: "jsdom" },
});
