const {github}=require("../src/github");
const test=require("node:test");
const assert=require("node:assert/strict");
const link="https://github.com/demo/example/pull/9";
const sha="a".repeat(40);
function mock({truncated=false,moved=false,size=10}={}){
  let calls=0;
  return async url=>{
    const reply=value=>new Response(JSON.stringify(value));
    if(url.endsWith("/9"))return reply({head:{sha:moved && calls++ ? "b".repeat(40):sha},changed_files:2});
    if(url.includes("/files?"))return reply([{filename:"a.ts",status:"modified"},{filename:"old.ts",status:"removed"}]);
    if(url.includes("/trees/"))return reply({truncated,tree:[{path:"a.ts",sha,type:"blob",size}]});
    if(url.includes("/blobs/"))return reply({sha,encoding:"base64",content:Buffer.from('throw Error("never run")').toString("base64")});
    throw Error("Unexpected request");
  }
}
test("PR scan distinguishes removed files",async()=>{
  const result=await github(link,mock());
  assert.deepEqual(result.changed,["a.ts"]);
  assert.deepEqual(result.skipped,["removed · old.ts"]);
  assert.deepEqual(result.graph,{"a.ts":[]});
});
test("invalid hosts rejected before requests",()=>assert.rejects(github("https://other.example/demo/example/pull/9",mock()),/Enter a public/));
test("PR moved during scan",()=>assert.rejects(github(link,mock({moved:true})),/changed during/));
test("oversized source",()=>assert.rejects(github(link,mock({size:300000})),/smaller project/));
test("incomplete tree",()=>assert.rejects(github(link,mock({truncated:true})),/Incomplete/));
test("API denied",()=>assert.rejects(github(link,async()=>new Response("",{status:403})),/limit/));
