const test=require("node:test")
const assert=require("node:assert/strict")
const {github}=require("../src/github")
const {folder}=require("../src/folder")
const file=(path,text,size=text.length)=>({name:path.split("/").pop(),webkitRelativePath:path,size,text:async()=>text})
test("local project keeps nested paths, excludes vendor files and returns no source",async()=>{
 const result=await folder([file("demo/lib/a.ts","export const marker=42"),file("demo/app.ts",'import "./lib/a"'),file("demo/node_modules/pkg/x.js",""),file("demo/.env","")])
 assert.deepEqual(result.graph,{"lib/a.ts":[],"app.ts":["lib/a.ts"]})
 assert.equal(result.name,"demo")
 assert.equal(JSON.stringify(result).includes("marker"),false)
})
test("folder rejects oversized sources and empty projects",async()=>{
 await assert.rejects(folder([file("demo/a.ts","",500001)]),/smaller/)
 await assert.rejects(folder([file("demo/a.md","")]),/No JavaScript/)
})
test("repo uses pinned default commit and one request per unique blob",async()=>{
 const sha="a".repeat(40),calls=[]
 const result=await github("https://github.com/example/app.git/",async url=>{
   calls.push(url)
   if(url.endsWith("/commits?per_page=1"))return Response.json([{sha}])
   if(url.endsWith("/git/trees/"+sha+"?recursive=1"))return Response.json({tree:["x.ts","y.ts"].map(path=>({type:"blob",sha,path,size:2}))})
   return Response.json({sha,encoding:"base64",content:"Ly8="})
 },"repository")
 assert.equal(result.name,"example/app")
 assert.equal(result.sha,sha)
 assert.equal(calls.length,3)
 assert.deepEqual(result.graph,{"x.ts":[],"y.ts":[]})
})
test("repository mode rejects PR URLs and unrelated hosts before fetching",async()=>{
 for(const url of ["https://github.com/demo/example/pull/2","https://example.org/demo/app"])
   await assert.rejects(github(url,()=>assert.fail(),"repository"),/repository URL/)
})
