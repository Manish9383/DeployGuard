import {scanProject,type Mode} from "./scan"
import React,{useRef,useState} from "react"
import {createRoot} from "react-dom/client"
import {ReactFlow,Background,Controls,Position,MarkerType} from "@xyflow/react"
import {ShieldCheck,GitPullRequest,Layers,Maximize2,Minimize2,ChevronDown,Activity,Sun,Moon,GitCompareArrows,FolderOpen,Network,FlaskConical,Files,GitBranch,ArrowRight,Download,RotateCcw,FileCode2} from "lucide-react"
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
function Meter({score}:{score:number}){
 return <svg className="meter" viewBox="0 0 200 118" aria-hidden="true">
 {Array.from({length:51},(_,i)=><path key={i} d="M 100 10 V 25" strokeWidth="3.5" strokeLinecap="round" transform={"rotate("+(i*3.6-90)+" 100 100)"} stroke={i<Math.round(score*51/100)?"var(--signal)":"var(--track)"}/>)}
 </svg>
}
function App(){
 const [day,setDay]=useState(()=>localStorage.getItem("dg-theme")==="day")
 const [wide,setWide]=useState(false)
 const [mobile,setMobile]=useState(()=>window.innerWidth<=640)
 React.useEffect(()=>{
   const resize=()=>setMobile(window.innerWidth<=640)
   const esc=(e:KeyboardEvent)=>{if(e.key==="Escape")setWide(false)}
   window.addEventListener("resize",resize)
   window.addEventListener("keydown",esc)
   return ()=>{window.removeEventListener("resize",resize);window.removeEventListener("keydown",esc)}
 },[])

 const [pr,setPr]=useState<Pull|null>(null)
 const [url,setUrl]=useState("https://github.com/sindresorhus/is/pull/217")
 const [busy,setBusy]=useState(false)
 const [mode,setMode]=useState<Mode>("pr")
 const [repo,setRepo]=useState("https://github.com/sindresorhus/is")
 const folderInput=useRef<HTMLInputElement>(null)
 const [snapshot,setSnapshot]=useState<{mode:"repository"|"local",sha?:string,cached?:boolean}|null>(null)
 const [filter,setFilter]=useState("")
 async function inspect(files?:File[]){
   if(busy)return
   setBusy(true);setError("")
   try{
     if(mode==="pr"){
       const result:Pull=await scanProject({mode,url:url.trim()})
       if(result.changed.length){
         load(validate(result))
         select(result.changed[0])
       }
       setSnapshot(null)
       setPr(result)
     }else{
       const result=await scanProject(mode==="local"?{mode,files:files??[]}:{mode,url:repo.trim()})
       load(validate(result))
       setSnapshot({mode,sha:result.sha,cached:result.cached})
       const incoming=new Map<string,number>()
       const production=new Map<string,number>()
       for(const [name,deps] of Object.entries(result.graph as Graph)){
         for(const dep of deps){
           incoming.set(dep,(incoming.get(dep)??0)+1)
           if(!test(name))production.set(dep,(production.get(dep)??0)+1)
         }
       }
       const ordered=Object.keys(result.graph).sort((a,b)=>
         Number(test(a))-Number(test(b))||(incoming.get(b)??0)-(incoming.get(a)??0)||(production.get(b)??0)-(production.get(a)??0)||a.localeCompare(b))
       select(ordered[0])
     }
   }catch(e){setError((e instanceof Error?e.message:"Analysis failed.")+" Previous scan retained.")}
   finally{setBusy(false)}
 }
 const [scan,setScan]=useState<Scan>(sample)
 const [file,select]=useState("payment.ts")
 const [error,setError]=useState("")
 const input=useRef<HTMLInputElement>(null)
 const keys=Object.keys(scan.graph)
 const incoming=React.useMemo(()=>{
   const index=new Map<string,string[]>()
   for(const name of keys)index.set(name,[])
   for(const [caller,deps] of Object.entries(scan.graph))for(const dep of deps)index.get(dep)?.push(caller)
   return index
 },[scan])
 const risk=React.useMemo(()=>assess(scan.graph,pr?.changed??[file],scan.warnings.length,pr?.skipped.length??0,window.deployImpact),[scan,pr,file])
 const only=pr&&pr.changed.length===0
 const comparison=pr?.comparison??(scan===demo?demo.comparison:undefined)
 const scope=pr?"Supported PR changes":snapshot?"Hypothetical file change":"Selected file"
 const paths=React.useMemo(()=>window.deployImpact(scan.graph,file),[scan,file])
 const tests=paths.filter(p=>test(end(p)))
 const callers=paths.filter(p=>!test(end(p)))
 const tree=[[file],...paths.slice(0,40)]
 const levels=tree.map(p=>tree.filter(q=>q.length===p.length))
 const vertical=mobile
 const nodes=tree.map((p,i)=>({
   id:end(p),position:vertical?{x:(levels[i].indexOf(p)-(levels[i].length-1)/2)*210,y:(p.length-1)*188}:{x:(p.length-1)*284,y:(levels[i].indexOf(p)-(levels[i].length-1)/2)*112},
   sourcePosition:vertical?Position.Bottom:Position.Right,targetPosition:vertical?Position.Top:Position.Left,
   className:kind(p),data:{label:<div title={end(p)}><small>{test(end(p))?<FlaskConical/>:<FileCode2/>}{kind(p)}</small><strong>{end(p)}</strong></div>}
 }))
 const edges=tree.slice(1).map(p=>({id:end(p),source:p[p.length-2],target:end(p),
   style:{stroke:colors[kind(p)],strokeWidth:2.1},markerEnd:{type:MarkerType.ArrowClosed,color:colors[kind(p)]}}))
 function load(s:Scan){
   setSnapshot(null);setFilter("");setPr(null);setScan(s);select(Object.hasOwn(s.graph,"payment.ts")?"payment.ts":Object.keys(s.graph)[0]);setError("")
 }
 async function open(f:File){
   try{
     if(f.size>2000000)throw Error()
     load(validate(JSON.parse(await f.text())))
   }catch{setError("Choose a DeployGuard JSON scan up to 2 MB and 500 files. The previous scan is still shown.")}
 }
 function download(){
   const link=document.createElement("a")
   link.href=URL.createObjectURL(new Blob([JSON.stringify(only?pr:{comparison,ancestor:pr?.ancestor,project:scan.name,risk:{...risk,scope},mode:pr?"pr":snapshot?.mode??"scan",graph:snapshot?scan.graph:undefined,commit:pr?.sha??snapshot?.sha,prChanges:pr?.changed,skipped:pr?.skipped,changed:!snapshot?file:undefined,focus:file,paths,tests:tests.map(end),warnings:scan.warnings},null,2)]))
   link.download="impact.json";link.click();setTimeout(()=>URL.revokeObjectURL(link.href),1000)
 }
 function list(label:string,rows:string[][]){
   return <section><h2>{rows===tests?<FlaskConical/>:<Layers/>}{label}<em>{rows.length}</em></h2>
   {rows.map(p=><button key={end(p)} title={p.join(" → ")} className={"row "+kind(p)} onClick={()=>select(end(p))}>
   {test(end(p))?<FlaskConical/>:<FileCode2/>}<span>{end(p)}</span><small>{kind(p)}</small><ArrowRight/></button>)}
   {!rows.length&&<p>None found in this scan.</p>}</section>
 }
 return <div className={day?"app day":"app"}>
 <header><nav><div className="brand"><ShieldCheck/>DeployGuard</div><div className="grow"/>
 <button className="ghost" disabled={busy} onClick={()=>load(sample)}><RotateCcw/>Sample</button>
 <button className="ghost" disabled={busy} onClick={()=>input.current?.click()}><FolderOpen/>Load scan</button>
 <button className="theme" aria-label={day?"Use dark theme":"Use light theme"} onClick={()=>{localStorage.setItem("dg-theme",day?"night":"day");setDay(!day)}}>{day?<Moon/>:<Sun/>}</button>
 <input hidden type="file" ref={input} accept=".json" onChange={e=>{const f=e.target.files?.[0];if(f)open(f);e.target.value=""}}/></nav></header>
 <main><div className="bar"><div><h1>Change impact</h1>
 <div className="crumb"><GitBranch/>{pr?.name??scan.name} · {Object.keys(pr?.graph??scan.graph).length} files
 {(scan===sample||scan===demo)&&!pr&&<span>Demo project</span>}</div></div>
 <button onClick={download}><Download/>Export report</button></div>
 <div className="modes" role="group" aria-label="Analysis mode">
 {(["repository","pr","local"] as const).map(m=><button key={m} disabled={busy} aria-pressed={mode===m}
 onClick={()=>{setMode(m);setError("")}}>
 {m==="repository"?<><GitBranch/>Repository</>:m==="pr"?<><GitPullRequest/>Pull request</>:<><FolderOpen/>Local project</>}
 </button>)}
 </div>
 {mode==="local"?<div className="picker">
 <div><strong>Choose a JavaScript or TypeScript folder</strong>
 <div>Source stays in this browser. Up to 500 files, 500 KB each and 5 MB total.</div></div>
 <input hidden type="file" multiple {...{webkitdirectory:""}} ref={folderInput} onChange={e=>{
    const files=Array.from(e.target.files??[]);e.target.value=""
    if(files.length)inspect(files)
 }}/>
 <button disabled={busy} className="primary" onClick={()=>folderInput.current?.click()}><FolderOpen/>{busy?"Reading…":"Choose folder"}</button>
 </div>:<form className="github" onSubmit={e=>{e.preventDefault();inspect()}}>
 {mode==="pr"?<label><GitPullRequest/><input id="pr" aria-label="Public GitHub pull request URL" value={url} required disabled={busy} onChange={e=>setUrl(e.target.value)}/></label>:
 <label><GitBranch/><input id="repository" aria-label="Public GitHub repository URL" value={repo} required disabled={busy} onChange={e=>setRepo(e.target.value)}/></label>}
 <button className="primary" disabled={busy}>{busy?"Scanning…":mode==="pr"?"Analyze PR":"Analyze repository"}<ArrowRight/></button>
 {mode==="pr"&&<button type="button" disabled={busy} onClick={()=>load(demo)}><GitCompareArrows/>Offline comparison</button>}
 </form>}
 {snapshot&&<section className="inventory">
 <div className="source" role="status">{snapshot.mode==="local"?"Local folder":"Default branch · "+snapshot.sha?.slice(0,10)+(snapshot.cached?" · cached":"")} · {keys.length} modules · {Object.values(scan.graph).flat().length} import links</div>
 <details><summary>Explore all modules</summary>
 <input type="search" aria-label="Filter modules" placeholder="Filter by path" value={filter} onChange={e=>setFilter(e.target.value)}/>
 <div className="scroll"><table><thead><tr><th>Focus file</th><th>Imports</th><th>Direct callers</th></tr></thead>
 <tbody>{keys.filter(k=>k.toLowerCase().includes(filter.toLowerCase())).map(k=><tr key={k}><td>
 <button aria-pressed={k===file} onClick={()=>select(k)}>{k}</button></td>
 <td>{scan.graph[k].join(", ")||"—"}</td><td>{incoming.get(k)?.join(", ")||"—"}</td></tr>)}</tbody></table></div>
 </details></section>}
 {pr&&<section className="changes"><div>{pr.cached?"Cached · ":""}{new Date(pr.scanned).toLocaleString()} · Merge base {pr.ancestor.slice(0,10)} → PR head · <code title={pr.sha}>{pr.sha.slice(0,10)}</code> · {pr.changed.length} supported changes · review one at a time</div>
 {pr.changed.map(f=><button key={f} aria-pressed={file===f} onClick={()=>select(f)}>{f}</button>)}
 {pr.skipped.length>0&&<details><summary>{pr.skipped.length} changes excluded</summary>{pr.skipped.map(s=><p key={s}>{s}</p>)}</details>}</section>}
 {error&&<p role="alert">{error}</p>}
 {comparison&&<Diff data={comparison}/>}
 {only?<p>No supported changed files remain at the head. Only the comparison is available.</p>:<>
 {!!scan.warnings.length&&<details open><summary>Partial results · {scan.warnings.length} warnings</summary>
 {scan.warnings.map((w,i)=><p key={i}>{w.file}:{w.line} {w.reason}</p>)}</details>}
 <div className="stats">
 <label><FileCode2/><span>{pr||snapshot?"Focus file":"Changed file"}<select value={file} onChange={e=>select(e.target.value)}>{keys.map(k=><option key={k}>{k}</option>)}</select></span><ChevronDown/></label>
 <div><Files/><span>Affected files<b>{paths.length}</b></span></div>
 <div><Network/><span>Production callers<b>{callers.length}</b></span></div>
 <div><FlaskConical/><span>Tests to run<b>{tests.length}</b></span></div>
 </div>
 <div className="grid">
 <section className={wide?"graph wide":"graph"}><h2><Network/>Impact graph
 <button aria-label={wide?"Close expanded graph":"Expand graph"} aria-expanded={wide} onClick={()=>setWide(!wide)}>{wide?<Minimize2/>:<Maximize2/>}</button></h2>
 <div className="map"><ReactFlow key={JSON.stringify(tree)+wide+mobile} nodes={nodes} edges={edges} fitView fitViewOptions={{padding:vertical?0.05:0.11,maxZoom:1.15}} nodesDraggable={false} nodesConnectable={false} minZoom={0.04} onNodeClick={(_,n)=>select(n.id)} colorMode="dark">
 <Background gap={20} color="#354355"/><Controls showInteractive={false} orientation="horizontal"/></ReactFlow></div>
 <footer>{Object.entries(colors).map(([k,c])=><span key={k}><i style={{background:c}}/>{k}</span>)}</footer>
 </section>
 <section className={"risk "+risk.level}>
 <h2><Activity/>Deployment risk</h2>
 <div className="rating" aria-live="polite"><Meter score={risk.score}/>
 <div><strong data-score>{risk.score}</strong><span> / 100</span></div>
 <mark>{risk.level}</mark></div>
 <div className="scope">{risk.partial?"Partial scan · ":""}{scope}</div>
 <div className="factors">{risk.factors.map((f,index)=><div key={f.label} title={String(f.detail)}>{f.label}<i><u style={{width:(Number(f.points)*100/[25,15,15,20,15,10][index])+"%"}}/></i><b>+{f.points}</b></div>)}</div>
 <details><summary>Scoring rules</summary>
 {risk.factors.map(f=><p key={f.label}>{f.label} · {f.detail}</p>)}
 <p>Low 0–24 · Moderate 25–49 · High 50–74 · Critical 75–100. Points indicate review priority, not failure probability.</p></details>
 </section></div>
 <section className="actions"><h2><ShieldCheck/>Recommended actions</h2>
 <ul>{risk.actions.map(a=><li key={a}>{a}</li>)}</ul></section>
 <aside>{list("Affected modules",callers)}{list("Recommended tests",tests)}</aside>
 <p>{paths.length>40?"Graph limited to the first 40 affected files. ":""}Select a node to trace its callers. Arrows show shortest import paths. Test suggestions do not confirm coverage.</p>
 <details><summary>How to load your own scan</summary><p>Run <code>npm run scan -- examples/checkout</code> from DeployGuard with your source folder in place of examples/checkout. Choose Load scan and select scan.json. The file stays in this browser.</p></details>
 </>} </main></div>
}
createRoot(document.getElementById("root")!).render(<App/>)
