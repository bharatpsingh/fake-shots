import {resolve} from "path"
import {defineConfig} from "vite"
import {dialkit} from "dialkit/vite"

export default defineConfig(({command}) => ({
    base: "./",
    // Save in the DialKit panel writes tuned values back to src/dev/tuning.ts while developing
    plugins: command === "serve" ? [dialkit()] : [],
    resolve: {alias: {"@": resolve(__dirname, "./src")}},
    build: {target: "esnext", sourcemap: true},
    esbuild: {target: "esnext"},
    clearScreen: false,
    server: {port: 8080, host: "localhost"}
}))
