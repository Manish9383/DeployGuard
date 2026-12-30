const {analyze,readSources} = require("./analyze");
const fs = require("node:fs");
const path = require("node:path");
const root = process.argv[2] || "examples/checkout";
const result = analyze(readSources(root));
if (!Object.keys(result.graph).length) throw Error("No source files");
const out = process.argv[3] || "scan.json";
fs.writeFileSync(out, JSON.stringify({name:path.basename(path.resolve(root)),...result}),{flag:out==="web/sample.json"?"w":"wx"});
console.log("Created",out);
