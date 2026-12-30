const {github}=require("../src/github");
const test=require("node:test");
const assert=require("node:assert/strict");
const link="https://github.com/demo/example/pull/9";
const sha="a".repeat(40);
function mock({truncated=false,moved=false,size=10}={}){
  let calls=0;
  return async url=>{
    const reply=value=>new Response(JSON.stringify(value));
    if(url.endsWith("/9"))return reply({base:{sha},head:{sha:moved && calls++ ? "b".repeat(40):sha},changed_files:2});
    if(url.includes("/files?"))return reply([{filename:"a.ts",status:"modified"},{filename:"old.ts",status:"removed"}]);
    if(url.includes("/compare/"))return reply({merge_base_commit:{sha}});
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
test("API denied",()=>assert.rejects(github(link,async()=>new Response("",{status:403})),/denied access/));

test("quota denial shows reset time",()=>assert.rejects(github(link,async()=>new Response("",{status:403,headers:{"x-ratelimit-remaining":"0","x-ratelimit-reset":"1798616992"}})),/resets .*IST/));
test("unchanged blobs fetched once across snapshots",async()=>{
 const run=mock();let count=0;
 const report=await github(link,url=>{if(url.includes("/blobs/"))count++;return run(url)});
 assert.equal(count,1);
 assert.deepEqual(report.comparison.rows,[]);
});
test("GitHub snapshots include .mjs changes like local review",async()=>{
  const run=mock()
  const result=await github(link,async url=>{
    const response=await run(url)
    return new Response((await response.text()).replaceAll("a.ts","a.mjs"))
  })
  assert.deepEqual(result.changed,["a.mjs"])
  assert.deepEqual(result.graph,{"a.mjs":[]})
})
