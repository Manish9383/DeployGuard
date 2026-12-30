const test = require("node:test");
const assert = require("node:assert/strict");
const { spawnSync } = require("node:child_process");
const { readSources, analyze } = require("../src/analyze");
const { sample } = require("../public/impact");
const scan = files => analyze(new Map(Object.entries(files)));

test("all seven parsed modules match the independent Day 1 graph", () => {
  assert.deepEqual(analyze(readSources("examples/checkout")), { graph:sample, warnings:[] });
});
test("ignore comments, strings and package names without executing code", () => {
  const result = scan({"a.js": [
    'throw Error("never run");', '// import "./fake";',
    'const text = "import ./fake";', 'import "react";'
  ].join("\n")});
  assert.deepEqual(result, {graph:{"a.js":[]}, warnings:[]});
});
test("resolve parent directory, index, side effects and duplicate type edges", () => {
  const result = scan({
    "ui/a.tsx": 'import "../lib"; import type {T} from "../lib/index.js";',
    "lib/index.ts":"export type T = number;"
  });
  assert.deepEqual(result.graph["ui/a.tsx"], ["lib/index.ts"]);
  assert.deepEqual(result.warnings, []);
});
test("missing relative re-export has file and line", () => {
  assert.deepEqual(scan({"a.js":'\nexport * from "./gone";'}).warnings,
    [{file:"a.js", line:2, reason:"Unresolved: ./gone"}]);
});
test("syntax errors signal partial analysis", () => {
  assert.equal(scan({"a.ts":"const a = ;"}).warnings[0].line, 1);
});
test("CLI handles isolated file and unknown input", () => {
  const run = name => spawnSync(process.execPath, ["src/cli.js","examples/checkout",name], {encoding:"utf8"});
  assert.match(run("profile.ts").stdout, /^0 affected/);
  assert.equal(run("missing.ts").status, 1);
});
test("literal CommonJS calls resolve without running modules or following computed paths",()=>{
  const r=scan({"lib.cjs":"throw Error()","a.js":'function load(){return require("./lib.cjs")} require(name); obj.require("./fake")'});
  assert.deepEqual(r.graph["a.js"],["lib.cjs"]);
  assert.deepEqual(r.warnings,[]);
});
test("explicit ESM and CommonJS runtime extensions map to TypeScript sources",()=>{
  const r=scan({"a.mjs":'import "./pay.mjs";require("./bill.cjs")',"pay.mts":"","bill.cts":""})
  assert.deepEqual(r.graph["a.mjs"],["pay.mts","bill.cts"])
  assert.deepEqual(r.warnings,[])
})
