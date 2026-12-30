import React,{useRef,useState} from "react"
import {createRoot} from "react-dom/client"
import {ReactFlow,Background,Controls,Position,MarkerType} from "@xyflow/react"
import {ShieldCheck,FolderOpen,Network,FlaskConical,Files,GitBranch,ArrowRight,Download,RotateCcw,FileCode2} from "lucide-react"
import "@xyflow/react/dist/style.css"
import "./style.css"
import "../public/impact.js"
import sample from "./sample.json"

type Graph=Record<string,string[]>
type Scan={name:string,graph:Graph,warnings:{file:string,line:number,reason:string}[]}
declare global {interface Window {deployImpact:(g:Graph,f:string)=>string[][]}}
const end=(p:string[])=>p[p.length-1]
import {assess,isTest as test} from "./risk.mjs"
const kind=(p:string[])=>p.length===1?"changed":test(end(p))?"test":p.length===2?"direct":"indirect"
const colors={changed:"#5be3be",direct:"#81abff",indirect:"#f2b773",test:"#c29aff"}

function validate(s:Scan){
  const keys=Object.keys(s.graph)
  if(!keys.length||keys.length>500||typeof s.name!=="string"||Array.isArray(s.graph)||
    !keys.every(k=>k.length>0&&Array.isArray(s.graph[k])&&s.graph[k].every(x=>typeof x==="string"&&Object.hasOwn(s.graph,x)))||
    !Array.isArray(s.warnings)||!s.warnings.every(w=>typeof w.file==="string"&&Number.isInteger(w.line)&&typeof w.reason==="string"))
    throw Error("Invalid scan")
  return s
}

import demo from "./demo.json"
type Comparison=typeof demo.comparison
function Diff({data}:{data:Comparison}){
 return <section className="diff">
 <h2>Before vs after <em>{data.issues.length} new diagnostics</em></h2>
 <p>Scan warnings · {data.beforeWarnings} before / {data.afterWarnings} after. Review these findings separately from the risk score.</p>
 {data.issues.map((d,i)=><div key={i} className="finding"><code>{d.file}:{d.line} · TS{d.code}</code> {d.message}</div>)}
 <div className="scroll"><table><thead><tr><th>Change</th><th>Before</th><th>After</th></tr></thead>
 <tbody>{data.rows.map((r,i)=><tr key={i}><td>{r.kind}<code>{r.item}</code></td><td>{r.from}</td><td>{r.to}</td></tr>)}</tbody></table></div>
 {!data.rows.length&&<p>No tracked structural changes detected.</p>}
 </section>
}
type Pull = Scan & {ancestor:string,comparison:Comparison,scanned:string,cached?:boolean,sha:string,changed:string[],skipped:string[]}
function App(){
 const [pr,setPr]=useState<Pull|null>(null)
 const [url,setUrl]=useState("https://github.com/sindresorhus/is/pull/217")
 const [busy,setBusy]=useState(false)
 async function inspect(){
   setBusy(true);setError("")
   try{
     const response=await fetch("/api/pr?url="+encodeURIComponent(url.trim()),{headers:{"X-DeployGuard":"1"}})
     if(!response.headers.get("content-type")?.includes("application/json"))
       throw Error("GitHub analysis needs the DeployGuard server. Use Offline comparison or load a scan.")
     const result=await response.json()
     if(!response.ok)throw Error(result.error)
     if(result.changed.length){
       load(validate(result))
       select(result.changed[0])
     }
     setPr(result)
     setError("")
   }catch(e){setError((e instanceof Error?e.message:"GitHub unavailable.")+" Previous scan retained.")}
   finally{setBusy(false)}
 }
 const [scan,setScan]=useState<Scan>(sample)
 const [file,select]=useState("payment.ts")
 const [error,setError]=useState("")
 const input=useRef<HTMLInputElement>(null)
 const keys=Object.keys(scan.graph)
 const risk=React.useMemo(()=>assess(scan.graph,pr?.changed??[file],scan.warnings.length,pr?.skipped.length??0,window.deployImpact),[scan,pr,file])
 const only=pr&&pr.changed.length===0
 const comparison=pr?.comparison??(scan===demo?demo.comparison:undefined)
 const scope=pr?"Supported PR changes":"Selected file"
 const paths=React.useMemo(()=>window.deployImpact(scan.graph,file),[scan,file])
 const tests=paths.filter(p=>test(end(p)))
 const callers=paths.filter(p=>!test(end(p)))
 const tree=[[file],...paths.slice(0,40)]
 const levels=tree.map(p=>tree.filter(q=>q.length===p.length))
 const nodes=tree.map((p,i)=>({
   id:end(p),position:{x:(p.length-1)*265,y:(levels[i].indexOf(p)-(levels[i].length-1)/2)*108},
   sourcePosition:Position.Right,targetPosition:Position.Left,
   className:kind(p),data:{label:<div title={end(p)}><small>{kind(p)}</small><strong>{end(p)}</strong></div>}
 }))
 const edges=tree.slice(1).map(p=>({id:end(p),source:p[p.length-2],target:end(p),
   style:{stroke:colors[kind(p)],strokeWidth:1.8},markerEnd:{type:MarkerType.ArrowClosed,color:colors[kind(p)]}}))
 function load(s:Scan){
   setPr(null);setScan(s);select(Object.hasOwn(s.graph,"payment.ts")?"payment.ts":Object.keys(s.graph)[0]);setError("")
 }
 async function open(f:File){
   try{
     if(f.size>2000000)throw Error()
     load(validate(JSON.parse(await f.text())))
   }catch{setError("Choose a DeployGuard JSON scan up to 2 MB and 500 files. The previous scan is still shown.")}
 }
 function download(){
   const link=document.createElement("a")
   link.href=URL.createObjectURL(new Blob([JSON.stringify(only?pr:{comparison,ancestor:pr?.ancestor,project:scan.name,risk:{...risk,scope},commit:pr?.sha,prChanges:pr?.changed,skipped:pr?.skipped,changed:file,paths,tests:tests.map(end),warnings:scan.warnings},null,2)]))
   link.download="impact.json";link.click();setTimeout(()=>URL.revokeObjectURL(link.href),1000)
 }
 function list(label:string,rows:string[][]){
   return <section><h2>{label}<em>{rows.length}</em></h2>
   {rows.map(p=><button key={end(p)} title={p.join(" → ")} className={"row "+kind(p)} onClick={()=>select(end(p))}>
   {test(end(p))?<FlaskConical/>:<FileCode2/>}<span>{end(p)}</span><small>{kind(p)}</small><ArrowRight/></button>)}
   {!rows.length&&<p>None found in this scan.</p>}</section>
 }
 return <>
 <header><nav><ShieldCheck/>DeployGuard <i/> <span>Impact analysis</span><div className="grow"/>
 <button disabled={busy} onClick={()=>load(sample)}><RotateCcw/>Sample</button>
 <button disabled={busy} className="primary" onClick={()=>input.current?.click()}><FolderOpen/>Load scan</button>
 <input hidden type="file" ref={input} accept=".json" onChange={e=>{const f=e.target.files?.[0];if(f)open(f);e.target.value=""}}/></nav></header>
 <main><div className="bar"><div><div className="crumb"><GitBranch/>{pr?.name??scan.name} / {Object.keys(pr?.graph??scan.graph).length} files</div>
 <h1>Change impact</h1></div><button onClick={download}><Download/>Export report</button></div>
 <form className="github" onSubmit={e=>{e.preventDefault();inspect()}}>
 <label htmlFor="pr">Public GitHub PR</label>
 <input id="pr" value={url} required disabled={busy} onChange={e=>setUrl(e.target.value)}/>
 <button className="primary" disabled={busy}>{busy?"Scanning…":"Analyze PR"}</button>
 <button type="button" disabled={busy} onClick={()=>load(demo)}>Offline comparison</button>
 </form>
 {pr&&<section className="changes"><div>{pr.cached?"Cached · ":""}{new Date(pr.scanned).toLocaleString()} · Merge base {pr.ancestor.slice(0,10)} → PR head · <code title={pr.sha}>{pr.sha.slice(0,10)}</code> · {pr.changed.length} supported changes · review one at a time</div>
 {pr.changed.map(f=><button key={f} aria-pressed={file===f} onClick={()=>select(f)}>{f}</button>)}
 {pr.skipped.length>0&&<details><summary>{pr.skipped.length} changes excluded</summary>{pr.skipped.map(s=><p key={s}>{s}</p>)}</details>}</section>}
 {error&&<p role="alert">{error}</p>}
 {comparison&&<Diff data={comparison}/>}
 {only?<p>No supported changed files remain at the head. Only the comparison is available.</p>:<>
 {!!scan.warnings.length&&<details open><summary>Partial results · {scan.warnings.length} warnings</summary>
 {scan.warnings.map((w,i)=><p key={i}>{w.file}:{w.line} {w.reason}</p>)}</details>}
 <div className="stats"><label>{pr?"Focus file":"Changed file"}<select value={file} onChange={e=>select(e.target.value)}>{keys.map(k=><option key={k}>{k}</option>)}</select></label>
 <div><Files/>Affected files<b>{paths.length}</b></div><div><Network/>Production callers<b>{callers.length}</b></div><div><FlaskConical/>Tests to run<b>{tests.length}</b></div></div>
 <section className={"risk "+risk.level}>
 <div className="rating" aria-live="polite">
 <div>Deployment risk · {scope}</div>
 <div><strong data-score>{risk.score}</strong> / 100 <span>{risk.level}</span></div>
 <progress max="100" value={risk.score}/>
 <div>{risk.partial?"Partial scan · ":""}Review priority only · v1</div>
 </div>
 <div className="factors">{risk.factors.map(f=><div key={f.label}><div>{f.label} <b>+{f.points}</b></div><div>{f.detail}</div></div>)}</div>
 <details open><summary>Recommended actions</summary>
 <ul>{risk.actions.map(a=><li key={a}>{a}</li>)}</ul>
 <div>Low 0–24 · Moderate 25–49 · High 50–74 · Critical 75–100. Points are not a failure probability. Sensitive paths use filename keywords. Linked tests do not prove coverage.</div>
 </details>
 </section>
 {pr&&<h2>Focused file · {file}</h2>}
 <div className="grid"><section><h2>Impact graph</h2>
 <div className="map"><ReactFlow key={JSON.stringify(tree)} nodes={nodes} edges={edges} fitView fitViewOptions={{padding:0.14,maxZoom:1.1}} nodesDraggable={false} nodesConnectable={false} minZoom={0.04} onNodeClick={(_,n)=>select(n.id)} colorMode="dark">
 <Background gap={20} color="#364353"/><Controls showInteractive={false}/></ReactFlow></div>
 <footer>{Object.entries(colors).map(([k,c])=><span key={k} style={{color:c}}>● {k}</span>)}</footer>
 </section><aside>{list("Affected modules",callers)}{list("Recommended tests",tests)}</aside></div>
 <p>{paths.length>40?"Graph limited to the first 40 affected files. ":""}Select a node to trace its callers. Arrows show shortest import paths. Test suggestions do not confirm coverage.</p>
 <details><summary>How to load your own scan</summary><p>Run <code>npm run scan -- examples/checkout</code> from DeployGuard with your source folder in place of examples/checkout. Choose Load scan and select scan.json. The file stays in this browser.</p></details>
 </>} </main></>
}
createRoot(document.getElementById("root")!).render(<App/>)
