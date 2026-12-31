// Bundles the tests with esbuild (it comes with Vite) and runs them with Node's own test runner.
import {build} from "esbuild"
import {execFileSync} from "node:child_process"
import {mkdtempSync, readdirSync, rmSync} from "node:fs"
import {tmpdir} from "node:os"
import path from "node:path"
import {fileURLToPath} from "node:url"

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..")
const out = mkdtempSync(path.join(tmpdir(), "shotmesh-tests-"))
const tests = readdirSync(path.join(root, "tests")).filter(name => name.endsWith(".test.ts"))
try {
    await build({
        entryPoints: tests.map(name => path.join(root, "tests", name)),
        outdir: out, bundle: true, platform: "node", format: "esm", target: "node20", logLevel: "warning",
        alias: {
            "@": path.join(root, "src"),
            // only for working on the libraries themselves: OPENDAW_SRC points at their source folder
            ...(process.env.OPENDAW_SRC === undefined ? {} : Object.fromEntries(["std", "dom", "jsx", "runtime"]
                .map(name => [`@opendaw/lib-${name}`, path.join(process.env.OPENDAW_SRC, name, "src", "index.ts")])))
        },
        loader: {".frag": "text", ".vert": "text", ".woff2": "empty"}
    })
    execFileSync(process.execPath, ["--test", ...tests.map(name => path.join(out, name.replace(/\.ts$/, ".js")))], {stdio: "inherit"})
} finally {
    rmSync(out, {recursive: true, force: true})
}
