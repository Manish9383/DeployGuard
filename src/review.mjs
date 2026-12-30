import {execFileSync} from "node:child_process"
import {appendFileSync,writeFileSync} from "node:fs"
import {pathToFileURL} from "node:url"
import {analyze,isSource} from "./analyze.js"
import {compare} from "./compare.js"
import {impact} from "../public/impact.js"
import {assess,isTest} from "../web/risk.mjs"

function git(...args){
  return execFileSync("git",args,{encoding:"utf8",maxBuffer:16*1024*1024})
}
function snapshot(sha){
  const files=new Map()
  let bytes=0
  for(const record of git("ls-tree","-rlz",sha).split("\0")){
    const [info,...parts]=record.split("\t")
    const [mode,,id,size]=info.split(/\s+/)
    const path=parts.join("\t")
    if(!/^100/.test(mode)||!isSource(path)||/(^|\/)(node_modules|dist|build|coverage|\.next)\//.test(path))continue
    bytes+=Number(size)
    if(files.size>=500||Number(size)>500000||bytes>5000000)throw Error("Review limit exceeded: 500 sources, 500 KB each, 5 MB per revision.")
    files.set(path,git("cat-file","blob",id))
  }
  return files
}
export function review(before,after){
  const changed=[...after.keys()].filter(k=>after.get(k)!==before.get(k))
  const removed=[...before.keys()].filter(k=>!after.has(k))
  if(!changed.length&&!removed.length)return {changed,removed,risk:null,tests:[],former:[],warnings:[],comparison:null}
  const {graph,warnings}=analyze(after)
  const old=analyze(before).graph
  const former=removed.map(file=>({file,callers:impact(old,file).map(p=>p.at(-1))}))
  const risk=changed.length?assess(graph,changed,warnings.length,removed.length,impact):null
  const tests=[...new Set([...changed.filter(isTest),...(risk?.tests??[]),
    ...former.flatMap(x=>x.callers).filter(f=>after.has(f)&&isTest(f))])]
  return {changed,removed,risk,tests,former,warnings,comparison:compare(before,after)}
}
export function render(r){
  const lines=["# DeployGuard · Pull request review","", "Merge base `"+r.base+"` → head `"+r.head+"`",""]
  if(!r.comparison)return lines.concat("No supported source changes detected.","").join("\n")
  const {risk,comparison:c}=r
  lines.push(risk?"**"+risk.level+" · "+risk.score+"/100** · head review priority":"**Deletion-only review · no head score**",
    "", "Changed sources | Removed | New diagnostics | Suggested tests","---:|---:|---:|---:",
    [r.changed.length,r.removed.length,c.issues.length,r.tests.length].join(" | "),"",
    "Advisory only. Diagnostics are separate from the score. Review warnings and removed files manually.")
  function section(label,items){
    if(!items.length)return
    lines.push("","### "+label,"")
    for(const item of items.slice(0,20)){
      const clean=String(item).slice(0,400).replace(/[\x00-\x1f`]/g," ")
      lines.push("- `"+clean+"`")
    }
    if(items.length>20)lines.push("See the JSON artifact for remaining entries.")
  }
  section("New diagnostics",c.issues.map(i=>i.file+":"+i.line+" TS"+i.code+" "+i.message))
  section("Changes",r.changed)
  section("Removed files",r.removed)
  section("Former production callers",r.former.flatMap(f=>f.callers.filter(x=>!isTest(x)).map(x=>x+" → "+f.file)))
  section("Affected production callers",risk?.callers??[])
  section("Suggested tests",r.tests)
  section("Score breakdown",risk?.factors.map(f=>f.label+" +"+f.points+" · "+f.detail)??[])
  section("Review actions",risk?.actions??[])
  section("Scan warnings",r.warnings.map(w=>w.file+":"+w.line+" "+w.reason))
  section("Structural changes",c.rows.map(x=>x.kind+" "+x.item+" | "+x.from+" → "+x.to))
  return lines.join("\n")+"\n"
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const [, ,target="HEAD~1",ref="HEAD"]=process.argv
  const resolve=s=>git("rev-parse","--verify","--end-of-options",s+"^{commit}").trim()
  const head=resolve(ref),base=git("merge-base",resolve(target),head).trim()
  const report={base,head,...review(snapshot(base),snapshot(head))}
  const markdown=render(report)
  if(process.env.GITHUB_STEP_SUMMARY)appendFileSync(process.env.GITHUB_STEP_SUMMARY,markdown)
  else process.stdout.write(markdown)
  writeFileSync("deployguard-review.json",JSON.stringify(report,null,2))
}
