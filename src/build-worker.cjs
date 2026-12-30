const {buildSync}=require("esbuild")
const fs=require("node:fs")
buildSync({
  entryPoints:["web/worker.cjs"],bundle:true,platform:"browser",target:"es2022",
  minify:true,legalComments:"eof",alias:{"node:path":"path-browserify"},
  external:["node:fs"],outfile:"dist/scanner.js"
})
fs.copyFileSync("node_modules/typescript/LICENSE.txt","dist/typescript-license.txt")
fs.copyFileSync("node_modules/path-browserify/LICENSE","dist/path-license.txt")
