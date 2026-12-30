import test from "node:test"
import assert from "node:assert/strict"
import {assess,band} from "../web/risk.mjs"
import engine from "../public/impact.js"
const score=(graph,roots,w=0,s=0)=>assess(graph,roots,w,s,engine.impact)
test("checkout breakdown and total",()=>{
 const r=score(engine.sample,["payment.ts"])
 assert.deepEqual(r.factors.map(f=>f.points),[15,10,0,0,15,0])
 assert.equal(r.score,40)
 assert.equal(r.tests.length,2)
})
test("isolated production change still requires test review",()=>{
 assert.equal(score(engine.sample,["profile.ts"]).score,10)
})
test("test-only changes have no production penalty",()=>{
 assert.equal(score({"test/test.ts":[]},["test/test.ts"]).score,0)
})
test("deduplicate shared callers and exclude changed modules",()=>{
 const r=score({a:[],b:["a"],c:["a","b"]},["a","b","a"])
 assert.deepEqual(r.callers,["c"])
 assert.equal(r.score,35)
})
test("maximum total and warning cap",()=>{
 const r=score({auth:[],b:[],c:[],d:[],e:["auth"],f:["e"],g:["f"],h:["g"],i:["h"]},["auth","b","c","d"],5,2)
 assert.equal(r.score,100)
 assert.equal(r.partial,true)
})
test("thresholds",()=>assert.deepEqual([24,25,49,50,74,75].map(band),["Low","Moderate","Moderate","High","High","Critical"]))
