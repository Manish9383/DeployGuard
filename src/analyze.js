const ts = require("typescript");

const path = require("node:path");
const extensions = [".ts", ".tsx", ".js", ".jsx", ".cjs", ".mjs", ".cts", ".mts"];

function isSource(file) { return extensions.includes(path.extname(file)); }

function readSources(root) {
  const fs = require("node:fs");
  const files = new Map();
  function visit(dir) {
    for (const entry of fs.readdirSync(dir, {withFileTypes:true})) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        if (![".git","node_modules","dist","build","coverage",".next"].includes(entry.name)) visit(full);
      } else if (entry.isFile() && isSource(full)) {
        const key = path.relative(root, full).split(path.sep).join("/");
        files.set(key, fs.readFileSync(full, "utf8"));
      }
    }
  }
  visit(root);
  return files;
}

function resolve(files, file, spec) {
  const base = path.posix.join(path.posix.dirname(file), spec);
  const candidates = [base];
  if (/\.[mc]js$/.test(base)) candidates.push(base.slice(0,-2)+"ts");
  if (/\.jsx?$/.test(base)) candidates.push(base.replace(/\.jsx?$/, ".ts"), base.replace(/\.jsx?$/, ".tsx"));
  for (const ext of extensions) candidates.push(base + ext);
  for (const ext of extensions) candidates.push(path.posix.join(base, "index" + ext));
  return candidates.find(name => files.has(name));
}

function analyze(files) {
  const graph = {};
  const warnings = [];
  for (const [file, text] of files) {
    const source = ts.createSourceFile(file, text, ts.ScriptTarget.Latest);
    const deps = new Set();
    const lineAt = pos => source.getLineAndCharacterOfPosition(pos).line + 1;
    for (const error of source.parseDiagnostics) {
      warnings.push({file, line:lineAt(error.start), reason:ts.flattenDiagnosticMessageText(error.messageText, " ")});
    }
    function visit(node) {
      let ref;
      if (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) ref=node.moduleSpecifier;
      if (ts.isCallExpression(node) && ts.isIdentifier(node.expression) &&
          node.expression.text==="require" && node.arguments.length===1) ref=node.arguments[0];
      if (ref && ts.isStringLiteral(ref) && /^\.{1,2}(\/|$)/.test(ref.text)) {
        const target=resolve(files,file,ref.text);
        if (target) deps.add(target);
        else warnings.push({file,line:lineAt(ref.getStart(source)),reason:"Unresolved: "+ref.text});
      }
      ts.forEachChild(node,visit);
    }
    visit(source);
    graph[file] = [...deps];
  }
  return {graph, warnings};
}
module.exports = {analyze, readSources, isSource};
