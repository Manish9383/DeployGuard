const {analyze,readSources} = require("./analyze");
const fs = require("node:fs");
const path = require("node:path");
const root = process.argv[2] || "examples/checkout";
const result = analyze(readSources(root));
if (!Object.keys(result.graph).length) throw Error("No source files");
const out = process.argv[3] || "scan.json";
fs.writeFileSync(out, JSON.stringify({name:path.basename(path.resolve(root)),...result}),{flag:out==="web/sample.json"?"w":"wx"});
console.log("Created",out);
if(out==="web/sample.json"){
  const after=readSources(root);
  const before=new Map(after);
  before.set("payment.ts","export const pay = (amount: number, currency?: string) => amount; export function cancel(){}");
  before.set("profile.ts","import {cancel} from './payment'; cancel();");
  const demo=new Map(after);
  demo.set("payment.ts","export const pay = (amount: number, currency: string) => amount;");
  const comparison=require("./compare").compare(before,demo);
  fs.writeFileSync("web/demo.json",JSON.stringify({name:"Checkout comparison",...analyze(demo),comparison}));
}
