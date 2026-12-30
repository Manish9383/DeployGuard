const { analyze, readSources } = require("./analyze");
const { isTest } = require("../web/risk.mjs");
const { impact } = require("../public/impact");
const [root, changed] = process.argv.slice(2);
try {
  if (!root) throw new Error("Usage: npm run analyze -- <folder> [relative/file.ts]");
  const {graph, warnings} = analyze(readSources(root));
  if (!Object.keys(graph).length) throw new Error("No supported source files found");
  for (const w of warnings) console.error(w.file + ":" + w.line, w.reason);
  if (warnings.length) process.exitCode = 2;
  if (!changed) console.log(JSON.stringify(graph, null, 2));
  else {
    const paths = impact(graph, changed.replaceAll("\\", "/"));
    for (const chain of paths) console.log(chain.join(" -> "));
    console.log(paths.length, "affected files, including",
      paths.filter(p => isTest(p.at(-1))).length, "test files");
  }
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
